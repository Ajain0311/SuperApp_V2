create type public.order_status as enum ('DRAFT', 'SUBMITTED', 'FINALIZED');

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id),
  created_by uuid not null,
  status public.order_status not null default 'DRAFT',
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  finalized_at timestamptz,
  unique (store_id, id),
  foreign key (store_id, created_by) references public.profiles(store_id, id),
  check ((status = 'DRAFT') = (submitted_at is null)),
  check ((status = 'FINALIZED') = (finalized_at is not null))
);

create index orders_queue_idx on public.orders (store_id, status, submitted_at);
create index orders_creator_idx on public.orders (store_id, created_by, created_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  order_id uuid not null,
  product_id uuid not null,
  quantity numeric(18,3) not null check (quantity > 0 and quantity < 'Infinity'::numeric),
  created_at timestamptz not null default now(),
  unique (store_id, order_id, product_id),
  foreign key (store_id, order_id) references public.orders(store_id, id),
  foreign key (store_id, product_id) references public.products(store_id, id)
);
create index order_items_product_idx on public.order_items (store_id, product_id);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  order_id uuid not null,
  finalized_by uuid not null,
  subtotal numeric(32,2) not null check (subtotal >= 0 and subtotal < 'Infinity'::numeric),
  tax_total numeric(32,2) not null check (tax_total >= 0 and tax_total < 'Infinity'::numeric),
  total numeric(32,2) not null check (total = subtotal + tax_total),
  created_at timestamptz not null default now(),
  unique (store_id, id),
  unique (store_id, order_id),
  foreign key (store_id, order_id) references public.orders(store_id, id),
  foreign key (store_id, finalized_by) references public.profiles(store_id, id)
);
create index invoices_history_idx on public.invoices (store_id, created_at desc);

create table public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  invoice_id uuid not null,
  product_id uuid not null,
  sku_code text not null,
  product_name text not null,
  brand text not null,
  variant text not null,
  package_size numeric(18,6) not null,
  package_unit text not null,
  selling_unit text not null,
  quantity numeric(18,3) not null check (quantity > 0 and quantity < 'Infinity'::numeric),
  unit_price numeric(14,2) not null check (unit_price >= 0 and unit_price < 'Infinity'::numeric),
  gst_rate numeric(5,2),
  gst_code text,
  line_subtotal numeric(32,2) not null check (line_subtotal >= 0 and line_subtotal < 'Infinity'::numeric),
  line_tax numeric(32,2) not null check (line_tax >= 0 and line_tax < 'Infinity'::numeric),
  line_total numeric(32,2) not null check (line_total = line_subtotal + line_tax),
  created_at timestamptz not null default now(),
  unique (store_id, invoice_id, product_id),
  foreign key (store_id, invoice_id) references public.invoices(store_id, id),
  foreign key (store_id, product_id) references public.products(store_id, id)
);
create index invoice_items_product_idx on public.invoice_items (store_id, product_id);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
revoke all on public.orders, public.order_items, public.invoices, public.invoice_items from public, anon, authenticated;
grant select on public.orders, public.order_items, public.invoices, public.invoice_items to authenticated;

create policy orders_read on public.orders for select to authenticated using (
  store_id = (select private.staff_store_id()) and (
    created_by = (select auth.uid()) or (select private.staff_role()) = 'ADMIN'
    or ((select private.staff_role()) = 'BILLER' and status <> 'DRAFT')
  )
);
create policy order_items_read on public.order_items for select to authenticated using (
  exists (select 1 from public.orders o where o.store_id = order_items.store_id and o.id = order_items.order_id)
);
create policy invoices_read on public.invoices for select to authenticated using (
  exists (select 1 from public.orders o where o.store_id = invoices.store_id and o.id = invoices.order_id)
);
create policy invoice_items_read on public.invoice_items for select to authenticated using (
  exists (select 1 from public.invoices i where i.store_id = invoice_items.store_id and i.id = invoice_items.invoice_id)
);

do $$
begin
  if exists (select 1 from pg_catalog.pg_publication where pubname = 'supabase_realtime' and not puballtables) then
    alter publication supabase_realtime add table public.orders;
  end if;
end;
$$;

create function public.save_order(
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
begin
  v_staff := private.require_staff(array['ADMIN','BILLER','HELPER']::public.staff_role[]);
  v_result := private.begin_operation(v_staff.store_id, v_staff.id, p_operation_key, 'SAVE_ORDER',
    jsonb_build_object('order_id', p_order_id, 'expected_version', p_expected_version, 'items', p_items, 'submit', p_submit));
  if v_result is not null then return v_result; end if;

  if p_submit is null or p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception using errcode = '22023', message = 'invalid_order';
  end if;
  if jsonb_array_length(p_items) not between 1 and 100 then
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

  if p_order_id is not null then
    select * into v_order from public.orders
    where id = p_order_id and store_id = v_staff.store_id
      and (created_by = v_staff.id or (v_staff.role in ('BILLER', 'ADMIN') and status <> 'DRAFT'))
    for update;
    if not found then
      raise exception using errcode = 'P0002', message = 'order_not_found';
    end if;
    if p_expected_version is distinct from v_order.version then
      raise exception using errcode = '40001', message = 'stale_order_version';
    end if;
    if v_order.status = 'FINALIZED' or (v_order.status = 'SUBMITTED' and v_staff.role = 'HELPER') then
      raise exception using errcode = '42501', message = 'order_not_editable';
    end if;
  elsif p_expected_version is not null then
    raise exception using errcode = '22023', message = 'unexpected_order_version';
  end if;

  perform p.id
  from public.products p
  join jsonb_to_recordset(p_items) as item(product_id uuid, quantity numeric) on item.product_id = p.id
  where p.store_id = v_staff.store_id and p.active
    and (p.selling_unit <> 'pc' or item.quantity = trunc(item.quantity))
  order by p.id
  for share of p;
  get diagnostics v_count = row_count;
  if v_count <> jsonb_array_length(p_items) then
    raise exception using errcode = '22023', message = 'unavailable_product_or_invalid_unit';
  end if;
  if (select count(distinct item.product_id) from jsonb_to_recordset(p_items) as item(product_id uuid)) <> v_count then
    raise exception using errcode = '22023', message = 'duplicate_order_product';
  end if;

  if p_order_id is null then
    insert into public.orders (store_id, created_by, status, submitted_at)
    values (v_staff.store_id, v_staff.id, case when p_submit then 'SUBMITTED' else 'DRAFT' end::public.order_status,
      case when p_submit then now() end)
    returning * into v_order;
  else
    update public.orders set
      status = case when p_submit then 'SUBMITTED'::public.order_status else status end,
      submitted_at = case when p_submit then coalesce(submitted_at, now()) else submitted_at end,
      updated_at = now(), version = version + 1
    where id = p_order_id
    returning * into v_order;
    delete from public.order_items where store_id = v_staff.store_id and order_id = p_order_id;
  end if;

  insert into public.order_items(store_id, order_id, product_id, quantity)
  select v_staff.store_id, v_order.id, item.product_id, item.quantity
  from jsonb_to_recordset(p_items) as item(product_id uuid, quantity numeric);

  insert into public.audit_logs (store_id, actor_id, action, entity_type, entity_id, details)
  values (v_staff.store_id, v_staff.id, 'SAVE_ORDER', 'ORDER', v_order.id,
    jsonb_build_object('status', v_order.status, 'version', v_order.version));

  return private.finish_operation(v_staff.store_id, v_staff.id, p_operation_key,
    jsonb_build_object('order_id', v_order.id, 'status', v_order.status, 'version', v_order.version));
end;
$$;

create function public.finalize_invoice(
  p_operation_key uuid,
  p_order_id uuid,
  p_expected_version integer
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_staff public.profiles;
  v_order public.orders;
  v_invoice public.invoices;
  v_result jsonb;
  v_item record;
  v_count integer;
  v_subtotal numeric(32,2);
  v_tax numeric(32,2);
  v_total numeric(32,2);
begin
  v_staff := private.require_staff(array['ADMIN','BILLER']::public.staff_role[]);
  if p_order_id is null or p_expected_version is null or p_expected_version < 1 then
    raise exception using errcode = '22023', message = 'invalid_invoice_request';
  end if;
  v_result := private.begin_operation(v_staff.store_id, v_staff.id, p_operation_key, 'FINALIZE_INVOICE',
    jsonb_build_object('order_id', p_order_id, 'expected_version', p_expected_version));
  if v_result is not null then return v_result; end if;

  select * into v_order from public.orders
  where id = p_order_id and store_id = v_staff.store_id and status <> 'DRAFT'
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'order_not_found';
  end if;

  if v_order.status = 'FINALIZED' then
    select * into strict v_invoice from public.invoices where store_id = v_staff.store_id and order_id = p_order_id;
  else
    if p_expected_version is distinct from v_order.version then
      raise exception using errcode = '40001', message = 'stale_order_version';
    end if;

    -- Hold product prices and eligibility steady before acquiring any inventory locks.
    perform p.id from public.products p
    join public.order_items oi on oi.store_id = p.store_id and oi.product_id = p.id
    where oi.store_id = v_staff.store_id and oi.order_id = p_order_id
      and p.active and (p.selling_unit <> 'pc' or oi.quantity = trunc(oi.quantity))
    order by p.id for share of p;
    get diagnostics v_count = row_count;
    if v_count = 0 or v_count <> (select count(*) from public.order_items where store_id = v_staff.store_id and order_id = p_order_id) then
      raise exception using errcode = '22023', message = 'unavailable_product_or_invalid_unit';
    end if;

    insert into public.invoices (store_id, order_id, finalized_by, subtotal, tax_total, total)
    values (v_staff.store_id, p_order_id, v_staff.id, 0, 0, 0)
    returning * into v_invoice;

    for v_item in
      select p.*, oi.quantity,
        round(oi.quantity * p.selling_price, 2) as line_total,
        round(round(oi.quantity * p.selling_price, 2) * coalesce(p.gst_rate, 0) / (100 + coalesce(p.gst_rate, 0)), 2) as line_tax
      from public.order_items oi
      join public.products p on p.store_id = oi.store_id and p.id = oi.product_id
      where oi.store_id = v_staff.store_id and oi.order_id = p_order_id
      order by p.id
    loop
      perform private.change_stock(v_staff.store_id, v_item.id, v_staff.id, 'SALE', -v_item.quantity, v_invoice.id);
      insert into public.invoice_items (store_id, invoice_id, product_id, sku_code, product_name,
        brand, variant, package_size, package_unit, selling_unit, quantity, unit_price, gst_rate,
        gst_code, line_subtotal, line_tax, line_total)
      values (v_staff.store_id, v_invoice.id, v_item.id, v_item.sku_code, v_item.name,
        v_item.brand, v_item.variant, v_item.package_size, v_item.package_unit, v_item.selling_unit,
        v_item.quantity, v_item.selling_price, v_item.gst_rate, v_item.gst_code,
        v_item.line_total - v_item.line_tax, v_item.line_tax, v_item.line_total);
    end loop;

    select sum(line_subtotal), sum(line_tax), sum(line_total) into v_subtotal, v_tax, v_total
    from public.invoice_items where store_id = v_staff.store_id and invoice_id = v_invoice.id;

    update public.invoices set subtotal = v_subtotal, tax_total = v_tax, total = v_total
    where id = v_invoice.id returning * into v_invoice;
    update public.orders set status = 'FINALIZED', finalized_at = now(), updated_at = now(), version = version + 1
    where id = p_order_id;

    insert into public.audit_logs (store_id, actor_id, action, entity_type, entity_id, details)
    values (v_staff.store_id, v_staff.id, 'FINALIZE_INVOICE', 'INVOICE', v_invoice.id,
      jsonb_build_object('order_id', p_order_id, 'total', v_invoice.total::text));
  end if;

  return private.finish_operation(v_staff.store_id, v_staff.id, p_operation_key,
    jsonb_build_object('invoice_id', v_invoice.id, 'order_id', p_order_id,
      'subtotal', v_invoice.subtotal::text, 'tax_total', v_invoice.tax_total::text, 'total', v_invoice.total::text));
end;
$$;

revoke all on function public.save_order(uuid, uuid, integer, jsonb, boolean) from public, anon, authenticated;
revoke all on function public.finalize_invoice(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.save_order(uuid, uuid, integer, jsonb, boolean) to authenticated;
grant execute on function public.finalize_invoice(uuid, uuid, integer) to authenticated;
