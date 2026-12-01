-- =============================================================================
-- OPERATOR APPLY (hosted Supabase SQL Editor)
-- Project: gtecmwdczbktpzmtyezr / app: https://martproductfortest.vercel.app/
--
-- Why: Helper "Bill" calls create_direct_bill. Without this SQL, Bill shows
-- "Bill result is unknown" because the RPC is missing on hosted Postgres.
--
-- Steps:
-- 1. Open Supabase Dashboard → SQL → New query
-- 2. Paste THIS ENTIRE file
-- 3. Run
-- 4. Confirm: select proname from pg_proc where proname = 'create_direct_bill';
-- 5. Helper pe naya bill try karo (same browser session)
--
-- Safe to re-run: uses IF NOT EXISTS / CREATE OR REPLACE where possible.
-- =============================================================================

-- Stock-free voice billing pivot: catalogue subcategory, pouch/packet units,
-- upsert_catalogue_product, create_direct_bill.

-- ---------------------------------------------------------------------------
-- 1. products.subcategory + unit CHECK widening + explicit normalized_* units
-- ---------------------------------------------------------------------------

alter table public.products
  add column if not exists subcategory text not null default '';

alter table public.products
  drop constraint if exists products_package_unit_check,
  drop constraint if exists products_selling_unit_check,
  drop constraint if exists products_check1,
  drop constraint if exists products_check2,
  drop constraint if exists products_store_id_normalized_name_normalized_brand_normaliz_key,
  drop constraint if exists products_identity_key;

alter table public.products
  drop column if exists normalized_package_size,
  drop column if exists normalized_package_unit;

alter table public.products
  add column normalized_package_size numeric generated always as (
    case when package_unit in ('kg', 'l') then package_size * 1000 else package_size end
  ) stored,
  add column normalized_package_unit text generated always as (
    case
      when package_unit in ('g', 'kg') then 'g'
      when package_unit in ('ml', 'l') then 'ml'
      when package_unit in ('pc', 'pouch', 'packet') then 'pc'
      else 'pc'
    end
  ) stored;

alter table public.products
  add constraint products_identity_key unique (
    store_id, normalized_name, normalized_brand, normalized_variant,
    normalized_package_size, normalized_package_unit, selling_unit
  );

alter table public.products
  add constraint products_package_unit_check
    check (package_unit in ('pc', 'g', 'kg', 'ml', 'l', 'pouch', 'packet')),
  add constraint products_selling_unit_check
    check (selling_unit in ('pc', 'kg', 'l', 'pouch', 'packet')),
  add constraint products_countable_package_size_check
    check (package_unit not in ('pc', 'pouch', 'packet') or package_size = trunc(package_size)),
  add constraint products_selling_package_family_check
    check (
      selling_unit in ('pc', 'pouch', 'packet')
      or (selling_unit = 'kg' and package_unit in ('g', 'kg'))
      or (selling_unit = 'l' and package_unit in ('ml', 'l'))
    );

grant select (subcategory) on public.products to authenticated;

create or replace function private.is_countable_unit(p_unit text) returns boolean
language sql immutable parallel safe set search_path = ''
as $$
  select p_unit in ('pc', 'pouch', 'packet');
$$;

revoke all on function private.is_countable_unit(text) from public, anon, authenticated;

-- Legacy stock path: pouch/packet quantities must be integers like pc.
create or replace function private.change_stock(
    p_store_id uuid, p_product_id uuid, p_actor_id uuid, p_type public.stock_movement_type,
    p_value numeric, p_reference_id uuid
) returns public.stock_movements
language plpgsql set search_path = ''
as $$
declare
    v_unit text;
    v_before numeric;
    v_after numeric;
    v_movement public.stock_movements;
begin
    select selling_unit into v_unit from public.products
    where store_id = p_store_id and id = p_product_id and active for share;
    if not found then
        raise exception using errcode = 'P0002', message = 'Active product not found';
    end if;
    if p_value is null or p_value in ('NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric)
       or p_value <> trunc(p_value, 3)
       or (private.is_countable_unit(v_unit) and p_value <> trunc(p_value))
       or (p_type in ('RESTOCK', 'REVERSAL') and p_value <= 0)
       or (p_type = 'SALE' and p_value >= 0)
       or (p_type in ('OPENING_STOCK', 'ADJUSTMENT') and p_value < 0) then
        raise exception using errcode = '22023', message = 'Quantity is invalid for movement and selling unit';
    end if;

    select quantity into v_before from public.inventory
    where store_id = p_store_id and product_id = p_product_id for update;
    if not found then
        raise exception using errcode = 'P0002', message = 'Inventory not found';
    end if;

    v_after := case when p_type in ('ADJUSTMENT', 'OPENING_STOCK') then p_value else v_before + p_value end;
    if v_after < 0 then
        raise exception using errcode = 'P0001', message = 'Insufficient stock';
    end if;

    update public.inventory set quantity = v_after, updated_at = now()
    where store_id = p_store_id and product_id = p_product_id;
    insert into public.stock_movements
        (store_id, product_id, actor_id, movement_type, previous_quantity, quantity_delta, resulting_quantity, reference_id)
    values (p_store_id, p_product_id, p_actor_id, p_type, v_before, v_after - v_before, v_after, p_reference_id)
    returning * into v_movement;
    return v_movement;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. upsert_catalogue_product (ADMIN) — no meaningful stock required
-- ---------------------------------------------------------------------------

create or replace function public.upsert_catalogue_product(
  p_operation_key uuid,
  p_product jsonb,
  p_product_id uuid default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_staff public.profiles := private.require_staff(array['ADMIN']::public.staff_role[]);
  v_result jsonb;
  v_product public.products;
  v_created boolean := false;
  v_name text;
  v_brand text;
  v_category text;
  v_subcategory text;
  v_variant text;
  v_selling_unit text;
  v_package_unit text;
  v_package_size numeric;
  v_selling_price numeric;
  v_mrp numeric;
  v_purchase_price numeric;
  v_gst_rate numeric;
  v_gst_code text;
  v_sku text;
  v_barcode text;
  v_active boolean;
  v_alias jsonb;
  v_alias_text text;
  v_alias_lang text;
begin
  if jsonb_typeof(p_product) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'Product details are required';
  end if;

  v_result := private.begin_operation(
    v_staff.store_id, v_staff.id, p_operation_key, 'UPSERT_CATALOGUE_PRODUCT',
    jsonb_build_object('product', p_product, 'product_id', p_product_id)
  );
  if v_result is not null then
    return v_result;
  end if;

  v_name := nullif(btrim(p_product->>'name'), '');
  v_brand := coalesce(btrim(p_product->>'brand'), '');
  v_category := nullif(btrim(p_product->>'category'), '');
  v_subcategory := coalesce(btrim(p_product->>'subcategory'), '');
  v_variant := coalesce(btrim(p_product->>'variant'), '');
  v_selling_unit := private.normalize_text(p_product->>'selling_unit');
  v_package_unit := private.normalize_text(coalesce(
    nullif(p_product->>'package_unit', ''),
    p_product->>'selling_unit'
  ));
  v_package_size := private.parse_decimal(coalesce(p_product->'package_size', '1'::jsonb), 6);
  v_selling_price := private.parse_decimal(p_product->'selling_price', 2);
  if p_product ? 'mrp' and p_product->'mrp' is not null and p_product->>'mrp' <> '' then
    v_mrp := private.parse_decimal(p_product->'mrp', 2);
  else
    v_mrp := v_selling_price;
  end if;
  if p_product ? 'purchase_price' and p_product->'purchase_price' is not null and p_product->>'purchase_price' <> '' then
    v_purchase_price := private.parse_decimal(p_product->'purchase_price', 2);
  else
    v_purchase_price := 0;
  end if;
  v_gst_rate := private.parse_decimal(coalesce(p_product->'gst_rate', '0'::jsonb), 2);
  v_gst_code := nullif(btrim(p_product->>'gst_code'), '');
  v_barcode := nullif(btrim(p_product->>'barcode'), '');
  v_active := coalesce((p_product->>'active')::boolean, true);
  v_sku := nullif(btrim(p_product->>'sku_code'), '');

  if v_name is null or v_category is null or v_selling_unit is null or v_package_unit is null then
    raise exception using errcode = '22023', message = 'invalid_catalogue_product';
  end if;
  if v_selling_unit not in ('pc', 'kg', 'l', 'pouch', 'packet')
     or v_package_unit not in ('pc', 'g', 'kg', 'ml', 'l', 'pouch', 'packet') then
    raise exception using errcode = '22023', message = 'invalid_catalogue_unit';
  end if;
  if v_mrp < v_selling_price then
    raise exception using errcode = '22023', message = 'invalid_catalogue_price';
  end if;

  if p_product_id is not null then
    select * into v_product
    from public.products
    where store_id = v_staff.store_id and id = p_product_id
    for update;
    if not found then
      raise exception using errcode = 'P0002', message = 'product_not_found';
    end if;

    update public.products set
      name = v_name,
      brand = v_brand,
      category = v_category,
      subcategory = v_subcategory,
      variant = v_variant,
      package_size = v_package_size,
      package_unit = v_package_unit,
      selling_unit = v_selling_unit,
      barcode = coalesce(v_barcode, barcode),
      mrp = v_mrp,
      selling_price = v_selling_price,
      purchase_price = v_purchase_price,
      gst_rate = v_gst_rate,
      gst_code = coalesce(v_gst_code, gst_code),
      active = v_active,
      updated_at = now()
    where store_id = v_staff.store_id and id = p_product_id
    returning * into strict v_product;
  else
    if v_sku is null then
      v_sku := 'SKU-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 24));
    end if;

    insert into public.products (
      store_id, sku_code, name, brand, category, subcategory, variant,
      package_size, package_unit, selling_unit, barcode,
      mrp, selling_price, purchase_price, gst_rate, gst_code, active
    ) values (
      v_staff.store_id, v_sku, v_name, v_brand, v_category, v_subcategory, v_variant,
      v_package_size, v_package_unit, v_selling_unit, v_barcode,
      v_mrp, v_selling_price, v_purchase_price, v_gst_rate, v_gst_code, v_active
    )
    on conflict do nothing
    returning * into v_product;

    if found then
      v_created := true;
      insert into public.inventory (store_id, product_id, quantity)
      values (v_staff.store_id, v_product.id, 0);
    else
      select * into v_product
      from public.products
      where store_id = v_staff.store_id
        and normalized_name = private.normalize_text(v_name)
        and normalized_brand = private.normalize_text(v_brand)
        and normalized_variant = private.normalize_text(v_variant)
        and normalized_package_size = case when v_package_unit in ('kg', 'l') then v_package_size * 1000 else v_package_size end
        and normalized_package_unit = case
          when v_package_unit in ('g', 'kg') then 'g'
          when v_package_unit in ('ml', 'l') then 'ml'
          else 'pc'
        end
        and selling_unit = v_selling_unit;
      if not found then
        raise exception using errcode = '23505', message = 'SKU code or barcode belongs to another product';
      end if;

      update public.products set
        subcategory = v_subcategory,
        mrp = v_mrp,
        selling_price = v_selling_price,
        purchase_price = v_purchase_price,
        gst_rate = v_gst_rate,
        gst_code = coalesce(v_gst_code, gst_code),
        active = v_active,
        updated_at = now()
      where store_id = v_staff.store_id and id = v_product.id
      returning * into strict v_product;
    end if;
  end if;

  if p_product ? 'aliases' and jsonb_typeof(p_product->'aliases') = 'array' then
    for v_alias in select value from jsonb_array_elements(p_product->'aliases')
    loop
      if jsonb_typeof(v_alias) is distinct from 'object' then
        raise exception using errcode = '22023', message = 'invalid_catalogue_alias';
      end if;
      v_alias_text := nullif(btrim(v_alias->>'alias'), '');
      v_alias_lang := private.normalize_text(v_alias->>'language');
      if v_alias_text is null or v_alias_lang is null
         or v_alias_lang not in ('hi', 'en', 'hinglish', 'local') then
        raise exception using errcode = '22023', message = 'invalid_catalogue_alias';
      end if;
      insert into public.product_aliases (store_id, product_id, alias, language)
      values (v_staff.store_id, v_product.id, v_alias_text, v_alias_lang)
      on conflict do nothing;
    end loop;
  end if;

  insert into public.audit_logs (store_id, actor_id, entity_id, action, entity_type, details)
  values (
    v_staff.store_id, v_staff.id, v_product.id, 'UPSERT_CATALOGUE_PRODUCT', 'PRODUCT',
    jsonb_build_object('created', v_created, 'subcategory', v_product.subcategory)
  );

  return private.finish_operation(
    v_staff.store_id, v_staff.id, p_operation_key,
    jsonb_build_object(
      'created', v_created,
      'product', to_jsonb(v_product) - 'purchase_price'
        || jsonb_build_object('purchase_price', v_product.purchase_price)
    )
  );
end;
$$;

revoke all on function public.upsert_catalogue_product(uuid, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.upsert_catalogue_product(uuid, jsonb, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. create_direct_bill — COMPLETED order + invoice, no stock checks/deduction
-- ---------------------------------------------------------------------------

create or replace function public.create_direct_bill(
  p_operation_key uuid,
  p_items jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_staff public.profiles;
  v_store public.stores;
  v_order public.orders;
  v_invoice public.invoices;
  v_result jsonb;
  v_item jsonb;
  v_size integer;
  v_count integer;
  v_subtotal numeric(32,2) := 0;
  v_tax_total numeric(32,2) := 0;
  v_total numeric(32,2) := 0;
  v_line record;
begin
  v_staff := private.require_staff(array['HELPER', 'BILLER', 'ADMIN']::public.staff_role[]);
  v_result := private.begin_operation(
    v_staff.store_id, v_staff.id, p_operation_key, 'CREATE_DIRECT_BILL',
    jsonb_build_object('items', p_items)
  );
  if v_result is not null then
    return v_result;
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception using errcode = '22023', message = 'invalid_order';
  end if;
  v_size := jsonb_array_length(p_items);
  if v_size < 1 or v_size > 100 then
    raise exception using errcode = '22023', message = 'invalid_order_item_count';
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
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

  select * into strict v_store from public.stores where id = v_staff.store_id for share;

  perform p.id
  from public.products p
  join jsonb_to_recordset(p_items) as item(product_id uuid, quantity numeric)
    on item.product_id = p.id
  where p.store_id = v_staff.store_id
    and p.active
    and (
      not private.is_countable_unit(p.selling_unit)
      or item.quantity = trunc(item.quantity)
    )
  order by p.id
  for share of p;
  get diagnostics v_count = row_count;
  if v_count <> v_size then
    raise exception using errcode = '22023', message = 'unavailable_product_or_invalid_unit';
  end if;

  select
    coalesce(sum(amounts.line_subtotal), 0)::numeric(32,2),
    coalesce(sum(amounts.line_tax), 0)::numeric(32,2),
    coalesce(sum(amounts.line_total), 0)::numeric(32,2)
  into v_subtotal, v_tax_total, v_total
  from jsonb_to_recordset(p_items) as item(product_id uuid, quantity numeric)
  join public.products p on p.store_id = v_staff.store_id and p.id = item.product_id
  cross join lateral private.billing_line_amounts(
    item.quantity, p.selling_price, p.gst_rate, v_store.prices_include_tax
  ) amounts;

  insert into public.orders (
    store_id, created_by, helper_name, status,
    submitted_at, finalized_at, completed_by,
    submitted_prices_include_tax, item_count, estimated_total, version
  ) values (
    v_staff.store_id, v_staff.id, v_staff.display_name, 'COMPLETED',
    now(), now(), v_staff.id,
    v_store.prices_include_tax, v_size, v_total, 1
  ) returning * into v_order;

  insert into public.order_items (
    store_id, order_id, product_id, quantity, submitted_unit_price, submitted_gst_rate
  )
  select
    v_staff.store_id, v_order.id, item.product_id, item.quantity, p.selling_price, p.gst_rate
  from jsonb_to_recordset(p_items) as item(product_id uuid, quantity numeric)
  join public.products p on p.store_id = v_staff.store_id and p.id = item.product_id
  order by p.id;

  insert into public.invoices (
    store_id, order_id, finalized_by, subtotal, tax_total, total,
    store_name, store_contact, biller_name, prices_include_tax
  ) values (
    v_staff.store_id, v_order.id, v_staff.id, v_subtotal, v_tax_total, v_total,
    v_store.name, v_store.contact, v_staff.display_name, v_store.prices_include_tax
  ) returning * into v_invoice;

  for v_line in
    select
      p.id, p.sku_code, p.name, p.brand, p.variant, p.package_size, p.package_unit,
      p.selling_unit, p.selling_price, p.gst_rate, p.gst_code, item.quantity,
      amounts.line_subtotal, amounts.line_tax, amounts.line_total
    from jsonb_to_recordset(p_items) as item(product_id uuid, quantity numeric)
    join public.products p on p.store_id = v_staff.store_id and p.id = item.product_id
    cross join lateral private.billing_line_amounts(
      item.quantity, p.selling_price, p.gst_rate, v_store.prices_include_tax
    ) amounts
    order by p.id
  loop
    insert into public.invoice_items (
      store_id, invoice_id, product_id, sku_code, product_name,
      brand, variant, package_size, package_unit, selling_unit,
      quantity, unit_price, gst_rate, gst_code,
      line_subtotal, line_tax, line_total
    ) values (
      v_staff.store_id, v_invoice.id, v_line.id, v_line.sku_code, v_line.name,
      v_line.brand, v_line.variant, v_line.package_size, v_line.package_unit, v_line.selling_unit,
      v_line.quantity, v_line.selling_price, v_line.gst_rate, v_line.gst_code,
      v_line.line_subtotal, v_line.line_tax, v_line.line_total
    );
  end loop;

  insert into public.audit_logs (store_id, actor_id, action, entity_type, entity_id, details)
  values (
    v_staff.store_id, v_staff.id, 'CREATE_DIRECT_BILL', 'INVOICE', v_invoice.id,
    jsonb_build_object(
      'order_id', v_order.id,
      'status', 'COMPLETED',
      'total', v_invoice.total::text,
      'item_count', v_size
    )
  );

  return private.finish_operation(
    v_staff.store_id, v_staff.id, p_operation_key,
    jsonb_build_object(
      'invoice_id', v_invoice.id,
      'order_id', v_order.id,
      'subtotal', v_invoice.subtotal::text,
      'tax_total', v_invoice.tax_total::text,
      'total', v_invoice.total::text
    )
  );
end;
$$;

revoke all on function public.create_direct_bill(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.create_direct_bill(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. admin_catalogue_filtered — catalogue list; stock fields are legacy
-- ---------------------------------------------------------------------------

create or replace function public.admin_catalogue_filtered(
  p_query text default '',
  p_category text default null,
  p_subcategory text default null,
  p_offset integer default 0,
  p_limit integer default 50,
  p_brand text default null,
  p_active_only boolean default null
) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  staff public.profiles := private.require_staff(array['ADMIN']::public.staff_role[]);
  needle text := coalesce(private.normalize_text(p_query), '');
  result jsonb;
begin
  if length(needle) > 200 then
    raise exception using errcode = '22023', message = 'Search is too long';
  end if;

  with filtered as (
    select
      p.id, p.sku_code, p.name, p.brand, p.category, p.subcategory, p.variant, p.barcode,
      p.package_size, p.package_unit, p.selling_unit, p.mrp, p.selling_price,
      p.purchase_price, p.gst_rate, p.gst_code, p.active,
      i.quantity,
      i.quantity <= 5 as low_stock
    from public.products p
    join public.inventory i on i.store_id = p.store_id and i.product_id = p.id
    where p.store_id = staff.store_id
      and (p_category is null or p.category = p_category)
      and (p_subcategory is null or p.subcategory = p_subcategory)
      and (p_brand is null or p.brand = p_brand)
      and (p_active_only is distinct from true or p.active)
      and (
        needle = ''
        or strpos(p.normalized_name, needle) > 0
        or strpos(p.normalized_brand, needle) > 0
        or strpos(p.normalized_variant, needle) > 0
        or strpos(private.normalize_text(p.sku_code), needle) > 0
        or private.normalize_text(p.barcode) = needle
        or exists (
          select from public.product_aliases a
          where a.store_id = p.store_id and a.product_id = p.id
            and strpos(a.normalized_alias, needle) > 0
        )
      )
  ), page as (
    select * from filtered
    order by name, sku_code, id
    offset greatest(coalesce(p_offset, 0), 0)
    limit least(greatest(coalesce(p_limit, 50), 1), 100)
  )
  select jsonb_build_object(
    'items', coalesce(
      (select jsonb_agg(to_jsonb(page) order by name, sku_code, id) from page),
      '[]'::jsonb
    ),
    'total', (select count(*) from filtered),
    'brands', coalesce(
      (select jsonb_agg(distinct p.brand order by p.brand)
       from public.products p
       where p.store_id = staff.store_id and p.brand <> ''),
      '[]'::jsonb
    ),
    'categories', coalesce(
      (select jsonb_agg(distinct p.category order by p.category)
       from public.products p
       where p.store_id = staff.store_id),
      '[]'::jsonb
    ),
    'subcategories', coalesce(
      (select jsonb_agg(distinct p.subcategory order by p.subcategory)
       from public.products p
       where p.store_id = staff.store_id and p.subcategory <> ''),
      '[]'::jsonb
    )
  ) into result;

  return result;
end;
$$;

revoke all on function public.admin_catalogue_filtered(text, text, text, integer, integer, text, boolean)
  from public, anon, authenticated;
grant execute on function public.admin_catalogue_filtered(text, text, text, integer, integer, text, boolean)
  to authenticated;

-- Allow pouch/packet in inventory match package filters (legacy match helper).
create or replace function public.match_inventory_products(
    p_query text, p_brand text default null, p_variant text default null,
    p_package_size numeric default null, p_package_unit text default null, p_limit integer default 12
) returns table (
    product_id uuid, sku_code text, name text, brand text, variant text,
    package_size numeric, package_unit text, selling_unit text, score real, exact_match boolean
)
language plpgsql stable security definer set search_path = ''
as $$
declare
    staff public.profiles := private.require_staff(array['ADMIN','BILLER','HELPER']::public.staff_role[]);
    needle text := private.normalize_text(p_query);
    brand_filter text := nullif(private.normalize_text(p_brand),'');
    variant_filter text := nullif(private.normalize_text(p_variant),'');
    unit_filter text := case p_package_unit
      when 'kg' then 'g'
      when 'l' then 'ml'
      when 'pouch' then 'pc'
      when 'packet' then 'pc'
      else p_package_unit
    end;
    size_filter numeric := case when p_package_unit in ('kg','l') then p_package_size * 1000 else p_package_size end;
begin
    if needle is null or length(needle) not between 1 and 200 or
        ((p_package_size is null) <> (p_package_unit is null)) or
        (p_package_unit is not null and p_package_unit not in ('g','kg','ml','l','pc','pouch','packet')) or
        (p_package_size is not null and (p_package_size <= 0 or p_package_size >= 'Infinity'::numeric)) then
        raise exception using errcode = '22023', message = 'Invalid product match criteria';
    end if;
    return query
    with scores as (
       select p.id, 3 as rank, 1::real as similarity
       from public.products p where p.store_id = staff.store_id and p.active and
          (private.normalize_text(p.sku_code) = needle or private.normalize_text(p.barcode) = needle)
       union all
       select p.id, 2, 1::real from public.products p where p.store_id = staff.store_id and p.active and p.normalized_name = needle
       union all
       select a.product_id, 2, 1::real from public.product_aliases a
          where a.store_id = staff.store_id and a.normalized_alias = needle
       union all
       select p.id, 1, extensions.similarity(p.normalized_name,needle)
          from public.products p where p.store_id = staff.store_id and p.active
            and (p.normalized_name operator(extensions.%) needle or strpos(p.normalized_name,needle) > 0)
       union all
       select a.product_id, 1, extensions.similarity(a.normalized_alias,needle)
          from public.product_aliases a where a.store_id = staff.store_id
            and a.normalized_alias operator(extensions.%) needle
    ), ranked as (
        select p.id, max(s.rank) as rank, max(s.similarity) as similarity
        from scores s join public.products p on p.store_id = staff.store_id and p.id = s.id and p.active
        where (brand_filter is null or p.normalized_brand = brand_filter)
          and (variant_filter is null or p.normalized_variant = variant_filter)
          and (unit_filter is null or (p.normalized_package_unit = unit_filter and p.normalized_package_size = size_filter))
        group by p.id
    )
    select p.id,p.sku_code,p.name,p.brand,p.variant,p.package_size,p.package_unit,p.selling_unit,r.similarity,
        r.rank = (select max(best.rank) from ranked best) and r.rank > 1
    from ranked r join public.products p on p.store_id = staff.store_id and p.id = r.id
    order by r.rank desc,r.similarity desc,p.id
    limit least(greatest(coalesce(p_limit,12),2),25);
end;
$$;
