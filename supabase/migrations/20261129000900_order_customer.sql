alter table public.orders
  add column customer_name text check (length(customer_name) <= 120),
  add column customer_mobile text check (customer_mobile ~ '^[0-9]{10}$'),
  add column customer_notes text check (length(customer_notes) <= 500);

alter table public.invoices
  add column customer_name text,
  add column customer_mobile text,
  add column helper_name text;

create function private.snapshot_invoice_customer() returns trigger
language plpgsql set search_path = '' as $$
begin
  select o.customer_name, o.customer_mobile, o.helper_name
    into strict new.customer_name, new.customer_mobile, new.helper_name
    from public.orders o where o.id = new.order_id and o.store_id = new.store_id;
  return new;
end;
$$;
revoke all on function private.snapshot_invoice_customer() from public, anon, authenticated;
create trigger invoice_customer_snapshot before insert on public.invoices
for each row execute function private.snapshot_invoice_customer();

update public.invoices i set helper_name = o.helper_name
from public.orders o where i.order_id = o.id and i.store_id = o.store_id;

create or replace function public.save_order(
  p_operation_key uuid,
  p_order_id uuid,
  p_expected_version integer,
  p_items jsonb,
  p_submit boolean,
  p_customer jsonb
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
  if p_customer is not null and (
    jsonb_typeof(p_customer) <> 'object'
    or (p_customer - array['name','mobile','notes']) <> '{}'::jsonb
    or exists (select 1 from jsonb_each(p_customer) kv where jsonb_typeof(kv.value) not in ('string','null'))
  ) then raise exception using errcode = '22023', message = 'invalid_customer'; end if;
  v_result := private.begin_operation(v_staff.store_id, v_staff.id, p_operation_key, 'SAVE_ORDER',
    jsonb_build_object('order_id', p_order_id, 'expected_version', p_expected_version, 'items', p_items, 'submit', p_submit)
    || case when p_customer is null then '{}'::jsonb else jsonb_build_object('customer_digest',
       encode(sha256(convert_to(p_customer::text, 'UTF8')), 'hex')) end);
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
    customer_name = case when p_customer is null then customer_name else nullif(trim(p_customer->>'name'), '') end,
    customer_mobile = case when p_customer is null then customer_mobile else nullif(trim(p_customer->>'mobile'), '') end,
    customer_notes = case when p_customer is null then customer_notes else nullif(trim(p_customer->>'notes'), '') end,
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

revoke all on function public.save_order(uuid, uuid, integer, jsonb, boolean, jsonb) from public, anon;
grant execute on function public.save_order(uuid, uuid, integer, jsonb, boolean, jsonb) to authenticated;

-- Preserve the existing RPC and operation replay payload for older clients.
create or replace function public.save_order(p_operation_key uuid, p_order_id uuid,
  p_expected_version integer, p_items jsonb, p_submit boolean) returns jsonb
language sql security invoker set search_path = '' as $$
  select public.save_order(p_operation_key, p_order_id, p_expected_version, p_items, p_submit, null);
$$;
