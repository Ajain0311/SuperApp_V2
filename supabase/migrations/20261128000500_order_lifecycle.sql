alter type public.order_status rename value 'FINALIZED' to 'COMPLETED';

alter table public.stores
  add column contact text,
  add column prices_include_tax boolean not null default true;

alter table public.orders
  add column claimed_by uuid,
  add column claimed_at timestamptz,
  add column cancelled_by uuid,
  add column cancelled_at timestamptz,
  add column cancellation_reason text,
  add column completed_by uuid,
  add column helper_name text,
  add column item_count integer not null default 0 check (item_count between 0 and 100),
  add column estimated_total numeric(32,2) not null default 0
    check (estimated_total >= 0 and estimated_total < 'Infinity'::numeric),
  add column submitted_prices_include_tax boolean,
  add foreign key (store_id, claimed_by) references public.profiles(store_id, id),
  add foreign key (store_id, cancelled_by) references public.profiles(store_id, id),
  add foreign key (store_id, completed_by) references public.profiles(store_id, id);

alter table public.order_items
  add column submitted_unit_price numeric(14,2),
  add column submitted_gst_rate numeric(5,2);

alter table public.invoices
  add column store_name text,
  add column store_contact text,
  add column biller_name text,
  add column prices_include_tax boolean not null default true,
  add column currency text not null default 'INR' check (currency = 'INR');

update public.invoices i
set store_name = s.name, store_contact = s.contact, biller_name = p.display_name
from public.stores s, public.profiles p
where s.id = i.store_id and p.store_id = i.store_id and p.id = i.finalized_by;

update public.orders o
set helper_name = p.display_name,
    submitted_prices_include_tax = case when o.submitted_at is not null then true end
from public.profiles p
where p.store_id = o.store_id and p.id = o.created_by;

update public.orders o
set item_count = lines.item_count, estimated_total = lines.estimated_total
from (
  select oi.store_id, oi.order_id, count(*)::integer as item_count,
    sum(round(oi.quantity * p.selling_price, 2)) as estimated_total
  from public.order_items oi
  join public.products p on p.store_id = oi.store_id and p.id = oi.product_id
  group by oi.store_id, oi.order_id
) lines
where o.store_id = lines.store_id and o.id = lines.order_id;

update public.orders o
set completed_by = i.finalized_by, estimated_total = i.total
from public.invoices i
where i.store_id = o.store_id and i.order_id = o.id;

alter table public.invoices
  alter column store_name set not null,
  alter column biller_name set not null;

alter table public.orders
  alter column helper_name set not null,
  drop constraint orders_check,
  add constraint orders_submission_state check (
    (status <> 'DRAFT' or submitted_at is null)
    and (status not in ('SUBMITTED', 'PROCESSING', 'COMPLETED') or submitted_at is not null)
    and ((submitted_at is null) = (submitted_prices_include_tax is null))
  ),
  add constraint orders_claim_state check (
    (claimed_by is null) = (claimed_at is null)
    and ((status = 'PROCESSING') = (claimed_by is not null))
  ),
  add constraint orders_cancellation_state check (
    (cancelled_by is null) = (cancelled_at is null)
    and (cancelled_by is null) = (cancellation_reason is null)
    and ((status = 'CANCELLED') = (cancelled_by is not null))
  ),
  add constraint orders_completion_actor check ((status = 'COMPLETED') = (completed_by is not null));

alter policy orders_read on public.orders using (
  store_id = (select private.staff_store_id()) and (
    created_by = (select auth.uid()) or (select private.staff_role()) = 'ADMIN'
    or ((select private.staff_role()) = 'BILLER' and submitted_at is not null)
  )
);

create function private.billing_line_amounts(p_quantity numeric, p_price numeric, p_gst_rate numeric, p_include_tax boolean)
returns table (line_subtotal numeric, line_tax numeric, line_total numeric)
language sql immutable strict set search_path = '' as $$
  select case when p_include_tax then amount - tax else amount end,
         tax,
         case when p_include_tax then amount else amount + tax end
  from (
    select amount, round(amount * p_gst_rate / (case when p_include_tax then 100 + p_gst_rate else 100 end), 2) as tax
    from (select round(p_quantity * p_price, 2) as amount) base
  ) calculated;
$$;

create function private.billing_quote(p_order public.orders, p_include_tax boolean) returns jsonb
language sql stable set search_path = '' as $$
  with lines as (
    select oi.quantity, oi.submitted_unit_price, oi.submitted_gst_rate,
      p.id as product_id, p.sku_code, p.name, p.brand, p.variant, p.package_size, p.package_unit,
      p.selling_unit, p.selling_price, p.gst_rate, p.gst_code, p.active,
      i.quantity as stock_quantity, totals.line_subtotal, totals.line_tax, totals.line_total
    from public.order_items oi
    join public.products p on p.store_id = oi.store_id and p.id = oi.product_id
    left join public.inventory i on i.store_id = oi.store_id and i.product_id = oi.product_id
    cross join lateral private.billing_line_amounts(oi.quantity, p.selling_price, p.gst_rate, p_include_tax) totals
    where oi.store_id = p_order.store_id and oi.order_id = p_order.id
  )
  select jsonb_build_object(
    'order_id', p_order.id, 'version', p_order.version,
    'currency', 'INR', 'prices_include_tax', p_include_tax,
    'price_token', encode(sha256(convert_to(jsonb_build_array(
      p_order.id, p_order.version, p_include_tax,
      coalesce(jsonb_agg(jsonb_build_array(product_id, quantity, selling_price, gst_rate, gst_code,
        sku_code, name, brand, variant, package_size, package_unit, selling_unit, active) order by product_id), '[]'::jsonb)
    )::text, 'UTF8')), 'hex'),
    'price_changed', p_order.submitted_at is not null and (
      p_order.submitted_prices_include_tax is distinct from p_include_tax or coalesce(bool_or(
        submitted_unit_price is distinct from selling_price or submitted_gst_rate is distinct from gst_rate
      ), false)
    ),
    'subtotal', coalesce(sum(line_subtotal), 0)::numeric(32,2)::text,
    'tax_total', coalesce(sum(line_tax), 0)::numeric(32,2)::text,
    'total', coalesce(sum(line_total), 0)::numeric(32,2)::text,
    'items', coalesce(jsonb_agg(jsonb_build_object(
      'product_id', product_id, 'sku_code', sku_code, 'product_name', name, 'brand', brand, 'variant', variant,
      'package_size', package_size::text, 'package_unit', package_unit, 'selling_unit', selling_unit,
      'quantity', quantity::text, 'unit_price', selling_price::text, 'submitted_unit_price', submitted_unit_price::text,
      'gst_rate', gst_rate::text, 'gst_code', gst_code, 'line_subtotal', line_subtotal::text,
      'line_tax', line_tax::text, 'line_total', line_total::text, 'stock_quantity', coalesce(stock_quantity, 0)::text,
      'available', active and stock_quantity is not null and stock_quantity >= quantity
        and (selling_unit <> 'pc' or quantity = trunc(quantity))
    ) order by product_id), '[]'::jsonb)
  ) from lines;
$$;

create or replace function public.save_order(
  p_operation_key uuid,
  p_order_id uuid,
  p_expected_version integer,
  p_items jsonb,
  p_submit boolean
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_staff public.profiles;
  v_order public.orders;
  v_item jsonb;
  v_result jsonb;
  v_count integer;
  v_size integer;
  v_include_tax boolean;
  v_estimated_total numeric(32,2);
begin
  v_staff := private.require_staff(array['ADMIN', 'BILLER', 'HELPER']::public.staff_role[]);
  v_result := private.begin_operation(v_staff.store_id, v_staff.id, p_operation_key, 'SAVE_ORDER',
    jsonb_build_object('order_id', p_order_id, 'expected_version', p_expected_version, 'items', p_items, 'submit', p_submit));
  if v_result is not null then return v_result; end if;

  if p_submit is null or p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception using errcode = '22023', message = 'invalid_order';
  end if;
  v_size := jsonb_array_length(p_items);
  if v_size > 100 or (p_submit and v_size = 0) then
    raise exception using errcode = '22023', message = 'invalid_order_item_count';
  end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    if jsonb_typeof(v_item) <> 'object'
       or coalesce(v_item->>'product_id', '') !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
       or coalesce(v_item->>'quantity', '') !~ '^[0-9]{1,15}(\.[0-9]{1,3})?$' then
      raise exception using errcode = '22023', message = 'invalid_order_item';
    end if;
    if (v_item->>'quantity')::numeric <= 0 then
      raise exception using errcode = '22023', message = 'invalid_order_quantity';
    end if;
  end loop;
  if (select count(distinct item.product_id) from jsonb_to_recordset(p_items) as item(product_id uuid)) <> v_size then
    raise exception using errcode = '22023', message = 'duplicate_order_product';
  end if;

  if p_order_id is not null then
    select * into v_order from public.orders
    where id = p_order_id and store_id = v_staff.store_id
      and (created_by = v_staff.id or (v_staff.role in ('BILLER', 'ADMIN') and submitted_at is not null))
    for update;
    if not found then
      raise exception using errcode = 'P0002', message = 'order_not_found';
    end if;
    if p_expected_version is distinct from v_order.version then
      raise exception using errcode = '40001', message = 'stale_order_version';
    end if;
    if v_order.status = 'PROCESSING' and not p_submit then
      if v_staff.role = 'HELPER' or v_order.claimed_by is distinct from v_staff.id then
        raise exception using errcode = '40001', message = 'order_claim_required';
      end if;
      if v_size = 0 then
        raise exception using errcode = '22023', message = 'invalid_order_item_count';
      end if;
    elsif v_order.status <> 'DRAFT' or v_order.created_by <> v_staff.id then
      raise exception using errcode = '40001', message = 'invalid_order_state';
    end if;
  elsif p_expected_version is not null then
    raise exception using errcode = '22023', message = 'unexpected_order_version';
  else
    insert into public.orders (store_id, created_by, helper_name)
    values (v_staff.store_id, v_staff.id, v_staff.display_name) returning * into v_order;
  end if;

  select prices_include_tax into strict v_include_tax from public.stores where id = v_staff.store_id for share;
  perform p.id
  from public.products p
  join jsonb_to_recordset(p_items) as item(product_id uuid, quantity numeric) on item.product_id = p.id
  where p.store_id = v_staff.store_id and p.active
    and (p.selling_unit <> 'pc' or item.quantity = trunc(item.quantity))
  order by p.id for share of p;
  get diagnostics v_count = row_count;
  if v_count <> v_size then
    raise exception using errcode = '22023', message = 'unavailable_product_or_invalid_unit';
  end if;

  delete from public.order_items oi
  where oi.store_id = v_staff.store_id and oi.order_id = v_order.id
    and not exists (select 1 from jsonb_to_recordset(p_items) as item(product_id uuid) where item.product_id = oi.product_id);

  insert into public.order_items as oi (store_id, order_id, product_id, quantity, submitted_unit_price, submitted_gst_rate)
  select v_staff.store_id, v_order.id, item.product_id, item.quantity,
    case when p_submit or v_order.status = 'PROCESSING' then p.selling_price end,
    case when p_submit or v_order.status = 'PROCESSING' then p.gst_rate end
  from jsonb_to_recordset(p_items) as item(product_id uuid, quantity numeric)
  join public.products p on p.store_id = v_staff.store_id and p.id = item.product_id
  on conflict (store_id, order_id, product_id) do update set
    quantity = excluded.quantity,
    submitted_unit_price = case when p_submit then excluded.submitted_unit_price else oi.submitted_unit_price end,
    submitted_gst_rate = case when p_submit then excluded.submitted_gst_rate else oi.submitted_gst_rate end;

  select coalesce(sum(amounts.line_total), 0) into v_estimated_total
  from public.order_items oi
  join public.products p on p.store_id = oi.store_id and p.id = oi.product_id
  cross join lateral private.billing_line_amounts(oi.quantity, p.selling_price, p.gst_rate, v_include_tax) amounts
  where oi.store_id = v_staff.store_id and oi.order_id = v_order.id;

  update public.orders set
    status = case when p_submit then 'SUBMITTED'::public.order_status else status end,
    submitted_at = case when p_submit then now() else submitted_at end,
    submitted_prices_include_tax = case when p_submit then v_include_tax else submitted_prices_include_tax end,
    updated_at = now(), version = version + case when p_order_id is not null then 1 else 0 end,
    item_count = v_size, estimated_total = v_estimated_total
  where id = v_order.id returning * into v_order;

  insert into public.audit_logs (store_id, actor_id, action, entity_type, entity_id, details)
  values (v_staff.store_id, v_staff.id, 'SAVE_ORDER', 'ORDER', v_order.id,
    jsonb_build_object('status', v_order.status, 'version', v_order.version));

  return private.finish_operation(v_staff.store_id, v_staff.id, p_operation_key,
    jsonb_build_object('order_id', v_order.id, 'status', v_order.status, 'version', v_order.version));
end;
$$;

create function public.transition_order(
  p_operation_key uuid,
  p_order_id uuid,
  p_expected_version integer,
  p_action text,
  p_reason text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_staff public.profiles;
  v_order public.orders;
  v_result jsonb;
  v_previous_status public.order_status;
  v_previous_claim uuid;
  v_reason text := nullif(btrim(p_reason), '');
begin
  v_staff := private.require_staff(array['ADMIN', 'BILLER', 'HELPER']::public.staff_role[]);
  if p_order_id is null or p_expected_version is null or p_expected_version < 1
     or p_action is null or p_action not in ('CLAIM', 'RELEASE', 'CANCEL')
     or (p_action = 'CANCEL' and (v_reason is null or char_length(v_reason) > 500))
     or (p_action <> 'CANCEL' and p_reason is not null) then
    raise exception using errcode = '22023', message = 'invalid_order_transition';
  end if;
  if p_action in ('CLAIM', 'RELEASE') and v_staff.role = 'HELPER' then
    raise exception using errcode = '42501', message = 'staff_role_required';
  end if;

  v_result := private.begin_operation(v_staff.store_id, v_staff.id, p_operation_key, 'TRANSITION_ORDER',
    jsonb_build_object('order_id', p_order_id, 'expected_version', p_expected_version, 'action', p_action, 'reason', v_reason));
  if v_result is not null then return v_result; end if;

  select * into v_order from public.orders
  where id = p_order_id and store_id = v_staff.store_id
    and (created_by = v_staff.id or v_staff.role = 'ADMIN'
      or (v_staff.role = 'BILLER' and submitted_at is not null))
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'order_not_found';
  end if;

  if p_action = 'CLAIM' and v_order.status = 'PROCESSING' then
    raise exception using errcode = '40001', message = 'order_already_claimed';
  end if;
  if p_expected_version is distinct from v_order.version then
    raise exception using errcode = '40001', message = 'stale_order_version';
  end if;
  v_previous_status := v_order.status;
  v_previous_claim := v_order.claimed_by;

  case p_action
    when 'CLAIM' then
      if v_order.status <> 'SUBMITTED' then
        raise exception using errcode = '40001', message = 'invalid_order_state';
      end if;
      v_order.status := 'PROCESSING';
      v_order.claimed_by := v_staff.id;
      v_order.claimed_at := now();
    when 'RELEASE' then
      if v_order.status <> 'PROCESSING' then
        raise exception using errcode = '40001', message = 'invalid_order_state';
      end if;
      if v_order.claimed_by <> v_staff.id and v_staff.role <> 'ADMIN' then
        raise exception using errcode = '40001', message = 'order_claim_required';
      end if;
      v_order.status := 'SUBMITTED';
      v_order.claimed_by := null;
      v_order.claimed_at := null;
    when 'CANCEL' then
      if v_order.status not in ('DRAFT', 'SUBMITTED', 'PROCESSING') then
        raise exception using errcode = '40001', message = 'invalid_order_state';
      end if;
      if (v_order.status = 'DRAFT' and v_order.created_by <> v_staff.id and v_staff.role <> 'ADMIN')
         or (v_order.status <> 'DRAFT' and v_staff.role = 'HELPER') then
        raise exception using errcode = '42501', message = 'order_cancellation_forbidden';
      end if;
      if v_order.status = 'PROCESSING' and v_order.claimed_by <> v_staff.id and v_staff.role <> 'ADMIN' then
        raise exception using errcode = '40001', message = 'order_claim_required';
      end if;
      v_order.status := 'CANCELLED';
      v_order.claimed_by := null;
      v_order.claimed_at := null;
      v_order.cancelled_by := v_staff.id;
      v_order.cancelled_at := now();
      v_order.cancellation_reason := v_reason;
  end case;

  update public.orders set status = v_order.status, updated_at = now(), version = version + 1,
    claimed_by = v_order.claimed_by, claimed_at = v_order.claimed_at,
    cancelled_by = v_order.cancelled_by, cancelled_at = v_order.cancelled_at,
    cancellation_reason = v_order.cancellation_reason
  where id = v_order.id returning * into v_order;

  insert into public.audit_logs (store_id, actor_id, action, entity_type, entity_id, details)
  values (v_staff.store_id, v_staff.id, p_action || '_ORDER', 'ORDER', v_order.id, jsonb_build_object(
    'previous_status', v_previous_status, 'status', v_order.status, 'previous_claimed_by', v_previous_claim,
    'claimed_by', v_order.claimed_by, 'reason', v_order.cancellation_reason, 'version', v_order.version));

  return private.finish_operation(v_staff.store_id, v_staff.id, p_operation_key,
    jsonb_build_object('order_id', v_order.id, 'status', v_order.status, 'version', v_order.version));
end;
$$;

create function public.review_order(p_order_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_staff public.profiles;
  v_order public.orders;
  v_include_tax boolean;
begin
  v_staff := private.require_staff(array['ADMIN', 'BILLER', 'HELPER']::public.staff_role[]);
  select * into v_order from public.orders
  where id = p_order_id and store_id = v_staff.store_id
    and (created_by = v_staff.id or v_staff.role = 'ADMIN'
      or (v_staff.role = 'BILLER' and submitted_at is not null))
  for share;
  if not found then
    raise exception using errcode = 'P0002', message = 'order_not_found';
  end if;
  select prices_include_tax into strict v_include_tax from public.stores where id = v_staff.store_id for share;
  return private.billing_quote(v_order, v_include_tax);
end;
$$;

create function public.finalize_invoice(
  p_operation_key uuid,
  p_order_id uuid,
  p_expected_version integer,
  p_price_token text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_staff public.profiles;
  v_order public.orders;
  v_store public.stores;
  v_invoice public.invoices;
  v_payload jsonb;
  v_result jsonb;
  v_quote jsonb;
  v_item record;
  v_shortfall record;
  v_count integer;
begin
  v_staff := private.require_staff(array['ADMIN', 'BILLER']::public.staff_role[]);
  if p_order_id is null or p_expected_version is null or p_expected_version < 1 then
    raise exception using errcode = '22023', message = 'invalid_invoice_request';
  end if;
  v_payload := jsonb_build_object('order_id', p_order_id, 'expected_version', p_expected_version);
  if p_price_token is not null then
    v_payload := v_payload || jsonb_build_object('price_token', p_price_token);
  end if;
  v_result := private.begin_operation(v_staff.store_id, v_staff.id, p_operation_key, 'FINALIZE_INVOICE', v_payload);
  if v_result is not null then return v_result; end if;

  select * into v_order from public.orders
  where id = p_order_id and store_id = v_staff.store_id and submitted_at is not null
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'order_not_found';
  end if;
  if v_order.status = 'COMPLETED' then
    select * into strict v_invoice from public.invoices where store_id = v_staff.store_id and order_id = p_order_id;
  else
    if v_order.status <> 'PROCESSING' then
      raise exception using errcode = '40001', message = 'invalid_order_state';
    end if;
    if v_order.claimed_by is distinct from v_staff.id then
      raise exception using errcode = '40001', message = 'order_claim_required';
    end if;
    if p_expected_version is distinct from v_order.version then
      raise exception using errcode = '40001', message = 'stale_order_version';
    end if;

    -- Hold the configuration and products steady while confirming the quote and billing.
    select * into strict v_store from public.stores where id = v_staff.store_id for share;
    perform p.id from public.products p
    join public.order_items oi on oi.store_id = p.store_id and oi.product_id = p.id
    where oi.store_id = v_staff.store_id and oi.order_id = p_order_id
      and p.active and (p.selling_unit <> 'pc' or oi.quantity = trunc(oi.quantity))
    order by p.id for share of p;
    get diagnostics v_count = row_count;
    if v_count = 0 or v_count <> v_order.item_count then
      raise exception using errcode = '22023', message = 'unavailable_product_or_invalid_unit';
    end if;

    v_quote := private.billing_quote(v_order, v_store.prices_include_tax);
    if p_price_token is distinct from v_quote->>'price_token' then
      raise exception using errcode = '40001', message = 'order_price_changed';
    end if;

    perform i.id from public.inventory i
    join public.order_items oi on oi.store_id = i.store_id and oi.product_id = i.product_id
    where oi.store_id = v_staff.store_id and oi.order_id = p_order_id
    order by i.product_id for update of i;
    select p.sku_code, oi.quantity as required, coalesce(i.quantity, 0) as available
    into v_shortfall
    from public.order_items oi
    join public.products p on p.store_id = oi.store_id and p.id = oi.product_id
    left join public.inventory i on i.store_id = oi.store_id and i.product_id = oi.product_id
    where oi.store_id = v_staff.store_id and oi.order_id = p_order_id
      and coalesce(i.quantity, 0) < oi.quantity
    order by oi.product_id limit 1;
    if found then
      raise exception using errcode = 'P0001', message = 'Insufficient stock',
        detail = format('%s requires %s but only %s is available.', v_shortfall.sku_code, v_shortfall.required, v_shortfall.available);
    end if;

    insert into public.invoices (
      store_id, order_id, finalized_by, subtotal, tax_total, total, store_name, store_contact, biller_name, prices_include_tax
    ) values (
      v_staff.store_id, p_order_id, v_staff.id, (v_quote->>'subtotal')::numeric, (v_quote->>'tax_total')::numeric,
      (v_quote->>'total')::numeric, v_store.name, v_store.contact, v_staff.display_name, v_store.prices_include_tax
    ) returning * into v_invoice;

    for v_item in
      select p.*, oi.quantity, amounts.line_subtotal, amounts.line_tax, amounts.line_total
      from public.order_items oi
      join public.products p on p.store_id = oi.store_id and p.id = oi.product_id
      cross join lateral private.billing_line_amounts(oi.quantity, p.selling_price, p.gst_rate, v_store.prices_include_tax) amounts
      where oi.store_id = v_staff.store_id and oi.order_id = p_order_id
      order by p.id
    loop
      insert into public.invoice_items (store_id, invoice_id, product_id, sku_code, product_name,
        brand, variant, package_size, package_unit, selling_unit, quantity, unit_price, gst_rate,
        gst_code, line_subtotal, line_tax, line_total)
      values (v_staff.store_id, v_invoice.id, v_item.id, v_item.sku_code, v_item.name,
        v_item.brand, v_item.variant, v_item.package_size, v_item.package_unit, v_item.selling_unit,
        v_item.quantity, v_item.selling_price, v_item.gst_rate, v_item.gst_code,
        v_item.line_subtotal, v_item.line_tax, v_item.line_total);
      perform private.change_stock(v_staff.store_id, v_item.id, v_staff.id, 'SALE', -v_item.quantity, v_invoice.id);
    end loop;

    update public.orders set status = 'COMPLETED', finalized_at = now(), completed_by = v_staff.id,
      claimed_by = null, claimed_at = null, updated_at = now(), version = version + 1, estimated_total = v_invoice.total
    where id = p_order_id;

    insert into public.audit_logs (store_id, actor_id, action, entity_type, entity_id, details)
    values (v_staff.store_id, v_staff.id, 'FINALIZE_INVOICE', 'INVOICE', v_invoice.id,
      jsonb_build_object('order_id', p_order_id, 'previous_status', 'PROCESSING', 'status', 'COMPLETED',
        'total', v_invoice.total::text));
  end if;

  return private.finish_operation(v_staff.store_id, v_staff.id, p_operation_key,
    jsonb_build_object('invoice_id', v_invoice.id, 'order_id', p_order_id,
      'subtotal', v_invoice.subtotal::text, 'tax_total', v_invoice.tax_total::text, 'total', v_invoice.total::text));
end;
$$;

-- Existing callers can still retrieve a completed invoice, but must present a quote to bill an order.
create or replace function public.finalize_invoice(
  p_operation_key uuid,
  p_order_id uuid,
  p_expected_version integer
) returns jsonb
language sql security invoker set search_path = '' as $$
  select public.finalize_invoice(p_operation_key, p_order_id, p_expected_version, null::text);
$$;

revoke all on function private.billing_line_amounts(numeric, numeric, numeric, boolean),
  private.billing_quote(public.orders, boolean) from public, anon, authenticated;
revoke all on function public.transition_order(uuid, uuid, integer, text, text), public.review_order(uuid),
  public.finalize_invoice(uuid, uuid, integer, text) from public, anon, authenticated;
grant execute on function public.transition_order(uuid, uuid, integer, text, text), public.review_order(uuid),
  public.finalize_invoice(uuid, uuid, integer, text) to authenticated;
