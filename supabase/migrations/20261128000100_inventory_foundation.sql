create schema if not exists private;
create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create type public.staff_role as enum ('ADMIN', 'BILLER', 'HELPER');
create type public.stock_movement_type as enum ('OPENING_STOCK', 'RESTOCK', 'SALE', 'ADJUSTMENT', 'REVERSAL');
create type public.voice_mode as enum ('REGISTER_PRODUCT', 'RESTOCK', 'RECONCILE_STOCK', 'UPDATE_PRICE', 'CREATE_ORDER');

create table public.stores (
    id uuid primary key default gen_random_uuid(),
    name text not null check (btrim(name) <> ''),
    created_at timestamptz not null default now()
);

create table public.profiles (
    id uuid primary key references auth.users(id),
    store_id uuid not null references public.stores(id),
    display_name text not null check (btrim(display_name) <> ''),
    role public.staff_role not null,
    active boolean not null default true,
    created_at timestamptz not null default now(),
    unique (store_id, id)
);

create function private.normalize_text(p_value text) returns text
language sql immutable strict set search_path = ''
as $$
    select pg_catalog.lower(pg_catalog.btrim(pg_catalog.regexp_replace(
        pg_catalog.normalize(p_value, 'NFKC'), '[[:space:]]+', ' ', 'g'
    )));
$$;

create table public.products (
    id uuid primary key default gen_random_uuid(),
    store_id uuid not null references public.stores(id),
    sku_code text not null check (private.normalize_text(sku_code) <> ''),
    name text not null check (private.normalize_text(name) <> ''),
    brand text not null default '',
    category text not null check (private.normalize_text(category) <> ''),
    variant text not null default '',
    package_size numeric(18,6) not null check (package_size > 0 and package_size <> 'NaN'::numeric),
    package_unit text not null check (package_unit in ('pc', 'g', 'kg', 'ml', 'l')),
    selling_unit text not null check (selling_unit in ('pc', 'kg', 'l')),
    barcode text check (barcode is null or private.normalize_text(barcode) <> ''),
    mrp numeric(14,2) not null check (mrp >= 0 and mrp <> 'NaN'::numeric),
    selling_price numeric(14,2) not null check (selling_price between 0 and mrp),
    purchase_price numeric(14,2) not null check (purchase_price >= 0 and purchase_price <> 'NaN'::numeric),
    gst_rate numeric(5,2) not null default 0 check (gst_rate between 0 and 100),
    gst_code text,
    active boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    normalized_name text generated always as (private.normalize_text(name)) stored,
    normalized_brand text generated always as (private.normalize_text(brand)) stored,
    normalized_variant text generated always as (private.normalize_text(variant)) stored,
    normalized_package_size numeric generated always as (
        case when package_unit in ('kg', 'l') then package_size * 1000 else package_size end
    ) stored,
    normalized_package_unit text generated always as (
        case when package_unit in ('g', 'kg') then 'g' when package_unit in ('ml', 'l') then 'ml' else 'pc' end
    ) stored,
    unique (store_id, id),
    unique (store_id, normalized_name, normalized_brand, normalized_variant,
            normalized_package_size, normalized_package_unit, selling_unit),
    check (package_unit <> 'pc' or package_size = trunc(package_size)),
    check (selling_unit = 'pc' or
           (selling_unit = 'kg' and package_unit in ('g', 'kg')) or
           (selling_unit = 'l' and package_unit in ('ml', 'l')))
);

create unique index products_store_sku_idx on public.products(store_id, private.normalize_text(sku_code));
create unique index products_store_barcode_idx on public.products(store_id, private.normalize_text(barcode))
    where barcode is not null;
create index products_name_trgm_idx on public.products using gin (normalized_name extensions.gin_trgm_ops)
    where active;

create table public.product_aliases (
    id uuid primary key default gen_random_uuid(),
    store_id uuid not null,
    product_id uuid not null,
    alias text not null check (private.normalize_text(alias) <> ''),
    language text not null check (language in ('hi', 'en', 'hinglish', 'local')),
    normalized_alias text generated always as (private.normalize_text(alias)) stored,
    created_at timestamptz not null default now(),
    foreign key (store_id, product_id) references public.products(store_id, id),
    unique (store_id, product_id, normalized_alias, language)
);

create index product_aliases_exact_idx on public.product_aliases(store_id, normalized_alias);
create index product_aliases_trgm_idx on public.product_aliases using gin (normalized_alias extensions.gin_trgm_ops);

create table public.inventory (
    id uuid primary key default gen_random_uuid(),
    store_id uuid not null,
    product_id uuid not null,
    quantity numeric(18,3) not null default 0 check (quantity >= 0 and quantity <> 'NaN'::numeric),
    updated_at timestamptz not null default now(),
    foreign key (store_id, product_id) references public.products(store_id, id),
    unique (store_id, product_id)
);

create table public.stock_movements (
    id uuid primary key default gen_random_uuid(),
    store_id uuid not null,
    product_id uuid not null,
    actor_id uuid not null,
    movement_type public.stock_movement_type not null,
    previous_quantity numeric(18,3) not null check (previous_quantity >= 0 and previous_quantity <> 'NaN'::numeric),
    quantity_delta numeric(18,3) not null check (quantity_delta <> 'NaN'::numeric),
    resulting_quantity numeric(18,3) not null check (resulting_quantity >= 0 and resulting_quantity <> 'NaN'::numeric),
    reference_id uuid not null,
    created_at timestamptz not null default now(),
    foreign key (store_id, product_id) references public.inventory(store_id, product_id),
    foreign key (store_id, actor_id) references public.profiles(store_id, id),
    unique (store_id, product_id, movement_type, reference_id),
    check (previous_quantity + quantity_delta = resulting_quantity),
    check (
        (movement_type = 'OPENING_STOCK' and previous_quantity = 0 and quantity_delta >= 0)
        or (movement_type in ('RESTOCK', 'REVERSAL') and quantity_delta > 0)
        or (movement_type = 'SALE' and quantity_delta < 0)
        or movement_type = 'ADJUSTMENT'
    )
);

create index stock_movements_history_idx on public.stock_movements(store_id, product_id, created_at desc);

create table public.voice_requests (
    id uuid primary key default gen_random_uuid(),
    store_id uuid not null,
    actor_id uuid not null,
    request_key uuid not null,
    mode public.voice_mode not null,
    status text not null default 'PENDING' check (status in ('PENDING', 'REVIEW', 'CONFIRMED', 'FAILED')),
    transcript text,
    extraction jsonb check (extraction is null or jsonb_typeof(extraction) = 'object'),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    foreign key (store_id, actor_id) references public.profiles(store_id, id),
    unique (store_id, actor_id, request_key)
);

create table public.audit_logs (
    id uuid primary key default gen_random_uuid(),
    store_id uuid not null,
    actor_id uuid not null,
    entity_id uuid not null,
    action text not null,
    entity_type text not null,
    details jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now(),
    foreign key (store_id, actor_id) references public.profiles(store_id, id)
);

create index audit_logs_history_idx on public.audit_logs(store_id, created_at desc);

create table private.operations (
    id uuid primary key default gen_random_uuid(),
    store_id uuid not null,
    actor_id uuid not null,
    operation_key uuid not null,
    operation text not null,
    payload jsonb not null,
    result jsonb,
    created_at timestamptz not null default now(),
    foreign key (store_id, actor_id) references public.profiles(store_id, id),
    unique (store_id, actor_id, operation_key)
);

create function private.staff_store_id() returns uuid
language sql stable security definer set search_path = ''
as $$
    select store_id from public.profiles where id = auth.uid() and active;
$$;

create function private.staff_role() returns public.staff_role
language sql stable security definer set search_path = ''
as $$
    select role from public.profiles where id = auth.uid() and active;
$$;

create function private.require_staff(p_roles public.staff_role[]) returns public.profiles
language plpgsql stable security definer set search_path = ''
as $$
declare
    v_staff public.profiles;
begin
    select * into v_staff from public.profiles where id = auth.uid() and active;
    if not found or (v_staff.role = any(p_roles)) is distinct from true then
        raise exception using errcode = '42501', message = 'Staff role does not permit this operation';
    end if;
    return v_staff;
end;
$$;

alter table public.stores enable row level security;
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.product_aliases enable row level security;
alter table public.inventory enable row level security;
alter table public.stock_movements enable row level security;
alter table public.voice_requests enable row level security;
alter table public.audit_logs enable row level security;
alter table private.operations enable row level security;

create policy staff_store on public.stores for select to authenticated
    using (id = (select private.staff_store_id()));
create policy staff_profiles on public.profiles for select to authenticated
    using (store_id = (select private.staff_store_id())
       and (id = (select auth.uid()) or (select private.staff_role()) = 'ADMIN'));
create policy staff_products on public.products for select to authenticated
    using (store_id = (select private.staff_store_id())
       and (active or (select private.staff_role()) = 'ADMIN'));
create policy staff_aliases on public.product_aliases for select to authenticated
    using (store_id = (select private.staff_store_id()) and exists (
        select 1 from public.products where products.store_id = product_aliases.store_id
          and products.id = product_aliases.product_id
    ));
create policy staff_inventory on public.inventory for select to authenticated
    using (store_id = (select private.staff_store_id()) and exists (
        select 1 from public.products where products.store_id = inventory.store_id
          and products.id = inventory.product_id
    ));
create policy admin_stock_history on public.stock_movements for select to authenticated
    using (store_id = (select private.staff_store_id()) and (select private.staff_role()) = 'ADMIN');
create policy own_voice_requests on public.voice_requests for select to authenticated
    using (store_id = (select private.staff_store_id()) and actor_id = (select auth.uid()));
create policy admin_audit_history on public.audit_logs for select to authenticated
    using (store_id = (select private.staff_store_id()) and (select private.staff_role()) = 'ADMIN');

revoke all on public.stores, public.profiles, public.products, public.product_aliases,
    public.inventory, public.stock_movements, public.voice_requests, public.audit_logs
    from public, anon, authenticated;
grant select on public.stores, public.profiles, public.product_aliases, public.inventory,
    public.stock_movements, public.voice_requests, public.audit_logs to authenticated;
grant select (id, store_id, sku_code, name, brand, category, variant, package_size, package_unit,
    selling_unit, barcode, mrp, selling_price, gst_rate, gst_code, active, created_at, updated_at)
    on public.products to authenticated;

create function private.begin_operation(
    p_store_id uuid, p_actor_id uuid, p_key uuid, p_operation text, p_payload jsonb
) returns jsonb
language plpgsql set search_path = ''
as $$
declare
    v_existing private.operations;
begin
    if p_key is null then
        raise exception using errcode = '22023', message = 'An operation key is required';
    end if;

    insert into private.operations (store_id, actor_id, operation_key, operation, payload)
    values (p_store_id, p_actor_id, p_key, p_operation, p_payload)
    on conflict (store_id, actor_id, operation_key) do nothing;
    if found then
        return null;
    end if;

    select * into strict v_existing from private.operations
    where store_id = p_store_id and actor_id = p_actor_id and operation_key = p_key
    for update;

    if v_existing.operation is distinct from p_operation or v_existing.payload is distinct from p_payload then
        raise exception using errcode = '23505', message = 'Operation key was used for a different request';
    end if;
    if v_existing.result is null then
        raise exception using errcode = '55000', message = 'Operation result is unavailable';
    end if;
    return v_existing.result;
end;
$$;

create function private.finish_operation(p_store_id uuid, p_actor_id uuid, p_key uuid, p_result jsonb)
returns jsonb
language plpgsql set search_path = ''
as $$
begin
    update private.operations set result = p_result
    where store_id = p_store_id and actor_id = p_actor_id and operation_key = p_key and result is null;
    if not found then
        raise exception using errcode = '55000', message = 'Cannot complete missing or completed operation';
    end if;
    return p_result;
end;
$$;

create function private.change_stock(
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
       or p_value <> trunc(p_value, 3) or (v_unit = 'pc' and p_value <> trunc(p_value))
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

create function private.adjust_inventory(
    p_key uuid, p_product_id uuid, p_quantity numeric, p_type public.stock_movement_type
) returns jsonb
language plpgsql set search_path = ''
as $$
declare
    v_staff public.profiles := private.require_staff(array['ADMIN']::public.staff_role[]);
    v_result jsonb;
    v_reference uuid;
begin
    v_result := private.begin_operation(v_staff.store_id, v_staff.id, p_key, p_type::text,
        jsonb_build_object('product_id', p_product_id, 'quantity', p_quantity));
    if v_result is not null then return v_result; end if;

    select id into strict v_reference from private.operations
    where store_id = v_staff.store_id and actor_id = v_staff.id and operation_key = p_key;
    v_result := to_jsonb(private.change_stock(v_staff.store_id, p_product_id, v_staff.id, p_type, p_quantity, v_reference));
    return private.finish_operation(v_staff.store_id, v_staff.id, p_key, v_result);
end;
$$;

create function public.restock(p_key uuid, p_product_id uuid, p_quantity numeric) returns jsonb
language sql security definer set search_path = ''
as $$
    select private.adjust_inventory(p_key, p_product_id, p_quantity, 'RESTOCK');
$$;

create function public.reconcile_stock(p_key uuid, p_product_id uuid, p_quantity numeric) returns jsonb
language sql security definer set search_path = ''
as $$
    select private.adjust_inventory(p_key, p_product_id, p_quantity, 'ADJUSTMENT');
$$;

create function private.parse_decimal(p_value jsonb, p_scale integer) returns numeric
language plpgsql immutable set search_path = ''
as $$
declare
    v_value numeric;
begin
    if p_value is null or jsonb_typeof(p_value) not in ('number', 'string')
       or length(p_value #>> '{}') > 24 or (p_value #>> '{}') !~ '^[0-9]+(\.[0-9]+)?$' then
        raise exception using errcode = '22023', message = 'Expected a nonnegative decimal';
    end if;
    v_value := (p_value #>> '{}')::numeric;
    if v_value <> trunc(v_value, p_scale) then
        raise exception using errcode = '22023', message = 'Decimal exceeds permitted precision';
    end if;
    return v_value;
end;
$$;

create function public.register_product(p_key uuid, p_product jsonb, p_opening_quantity numeric default 0)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
    v_staff public.profiles := private.require_staff(array['ADMIN']::public.staff_role[]);
    v_product public.products;
    v_result jsonb;
    v_created boolean;
    v_size numeric;
    v_package_unit text;
    v_quantity numeric;
begin
    if jsonb_typeof(p_product) is distinct from 'object' then
        raise exception using errcode = '22023', message = 'Product details are required';
    end if;
    v_result := private.begin_operation(v_staff.store_id, v_staff.id, p_key, 'REGISTER_PRODUCT',
        jsonb_build_object('product', p_product, 'opening_quantity', p_opening_quantity));
    if v_result is not null then return v_result; end if;

    v_size := private.parse_decimal(p_product->'package_size', 6);
    v_package_unit := private.normalize_text(p_product->>'package_unit');
    insert into public.products (store_id, sku_code, name, brand, category, variant, package_size, package_unit,
        selling_unit, barcode, mrp, selling_price, purchase_price, gst_rate, gst_code)
    values (v_staff.store_id, btrim(p_product->>'sku_code'), btrim(p_product->>'name'),
        coalesce(btrim(p_product->>'brand'), ''), btrim(p_product->>'category'), coalesce(btrim(p_product->>'variant'), ''),
        v_size, v_package_unit, private.normalize_text(p_product->>'selling_unit'),
        nullif(btrim(p_product->>'barcode'), ''), private.parse_decimal(p_product->'mrp', 2),
        private.parse_decimal(p_product->'selling_price', 2), private.parse_decimal(p_product->'purchase_price', 2),
        private.parse_decimal(coalesce(p_product->'gst_rate', '0'::jsonb), 2), nullif(btrim(p_product->>'gst_code'), ''))
    on conflict do nothing
    returning * into v_product;
    v_created := found;

    if v_created then
        insert into public.inventory (store_id, product_id) values (v_staff.store_id, v_product.id);
        perform private.change_stock(v_staff.store_id, v_product.id, v_staff.id,
            'OPENING_STOCK', p_opening_quantity, v_product.id);
        insert into public.audit_logs (store_id, actor_id, entity_id, action, entity_type)
        values (v_staff.store_id, v_staff.id, v_product.id, 'REGISTER_PRODUCT', 'PRODUCT');
    else
        select * into v_product from public.products
        where store_id = v_staff.store_id
          and normalized_name = private.normalize_text(p_product->>'name')
          and normalized_brand = coalesce(private.normalize_text(p_product->>'brand'), '')
          and normalized_variant = coalesce(private.normalize_text(p_product->>'variant'), '')
          and normalized_package_size = case when v_package_unit in ('kg', 'l') then v_size * 1000 else v_size end
          and normalized_package_unit = case when v_package_unit in ('g', 'kg') then 'g'
               when v_package_unit in ('ml', 'l') then 'ml' else 'pc' end
          and selling_unit = private.normalize_text(p_product->>'selling_unit');
        if not found then
            raise exception using errcode = '23505', message = 'SKU code or barcode belongs to another product';
        end if;
    end if;

    select quantity into strict v_quantity from public.inventory
    where store_id = v_staff.store_id and product_id = v_product.id;
    return private.finish_operation(v_staff.store_id, v_staff.id, p_key,
        jsonb_build_object('created', v_created, 'product', to_jsonb(v_product), 'quantity', v_quantity,
            'available_actions', case when v_created or not v_product.active then '[]'::jsonb
                else '["RESTOCK","RECONCILE_STOCK","UPDATE_PRICE"]'::jsonb end));
end;
$$;

create function public.update_product_prices(p_key uuid, p_product_id uuid, p_prices jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
    v_staff public.profiles := private.require_staff(array['ADMIN']::public.staff_role[]);
    v_before public.products;
    v_after public.products;
    v_result jsonb;
begin
    if jsonb_typeof(p_prices) is distinct from 'object' or p_prices = '{}'::jsonb
       or p_prices - array['mrp','selling_price','purchase_price','gst_rate','gst_code'] <> '{}'::jsonb then
        raise exception using errcode = '22023', message = 'At least one supported price field is required';
    end if;
    v_result := private.begin_operation(v_staff.store_id, v_staff.id, p_key, 'UPDATE_PRICE',
        jsonb_build_object('product_id', p_product_id, 'prices', p_prices));
    if v_result is not null then return v_result; end if;

    select * into v_before from public.products
    where store_id = v_staff.store_id and id = p_product_id for update;
    if not found then raise exception using errcode = 'P0002', message = 'Product not found'; end if;

    update public.products set
        mrp = case when p_prices ? 'mrp' then private.parse_decimal(p_prices->'mrp', 2) else mrp end,
        selling_price = case when p_prices ? 'selling_price' then private.parse_decimal(p_prices->'selling_price', 2) else selling_price end,
        purchase_price = case when p_prices ? 'purchase_price' then private.parse_decimal(p_prices->'purchase_price', 2) else purchase_price end,
        gst_rate = case when p_prices ? 'gst_rate' then private.parse_decimal(p_prices->'gst_rate', 2) else gst_rate end,
        gst_code = case when p_prices ? 'gst_code' then nullif(btrim(p_prices->>'gst_code'), '') else gst_code end,
        updated_at = now()
    where store_id = v_staff.store_id and id = p_product_id returning * into v_after;

    insert into public.audit_logs (store_id, actor_id, entity_id, action, entity_type, details)
    values (v_staff.store_id, v_staff.id, p_product_id, 'UPDATE_PRICE', 'PRODUCT',
        jsonb_build_object('previous', jsonb_build_object('mrp', v_before.mrp, 'selling_price', v_before.selling_price,
            'purchase_price', v_before.purchase_price, 'gst_rate', v_before.gst_rate, 'gst_code', v_before.gst_code),
            'updated', p_prices));
    return private.finish_operation(v_staff.store_id, v_staff.id, p_key, to_jsonb(v_after));
end;
$$;

create function public.put_product_alias(p_key uuid, p_product_id uuid, p_alias text, p_language text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
    v_staff public.profiles := private.require_staff(array['ADMIN']::public.staff_role[]);
    v_alias public.product_aliases;
    v_result jsonb;
begin
    v_result := private.begin_operation(v_staff.store_id, v_staff.id, p_key, 'PUT_PRODUCT_ALIAS',
        jsonb_build_object('product_id', p_product_id, 'alias', p_alias, 'language', p_language));
    if v_result is not null then return v_result; end if;

    insert into public.product_aliases (store_id, product_id, alias, language)
    values (v_staff.store_id, p_product_id, btrim(p_alias), p_language)
    on conflict (store_id, product_id, normalized_alias, language) do nothing
    returning * into v_alias;
    if not found then
        select * into strict v_alias from public.product_aliases where store_id = v_staff.store_id
          and product_id = p_product_id and normalized_alias = private.normalize_text(p_alias) and language = p_language;
    end if;
    return private.finish_operation(v_staff.store_id, v_staff.id, p_key, to_jsonb(v_alias));
end;
$$;

create function public.match_products(p_query text, p_limit integer default 10)
returns table (
    product_id uuid, sku_code text, name text, brand text, variant text,
    package_size numeric, package_unit text, selling_unit text, score real, exact_match boolean
)
language plpgsql stable security definer set search_path = ''
as $$
declare
    v_staff public.profiles := private.require_staff(array['ADMIN','BILLER','HELPER']::public.staff_role[]);
    v_query text := private.normalize_text(p_query);
begin
    if v_query is null or v_query = '' or length(v_query) > 200 then
        raise exception using errcode = '22023', message = 'Product search must contain 1 to 200 characters';
    end if;
    return query
    with matches as (
        select p.id, 1::real as similarity, true as is_exact from public.products p
        where p.store_id = v_staff.store_id and p.active and (
            p.normalized_name = v_query or private.normalize_text(p.sku_code) = v_query
            or (p.barcode is not null and private.normalize_text(p.barcode) = v_query))
        union all
        select a.product_id, 1::real, true from public.product_aliases a
        where a.store_id = v_staff.store_id and a.normalized_alias = v_query
        union all
        select p.id, extensions.similarity(p.normalized_name, v_query), false from public.products p
        where p.store_id = v_staff.store_id and p.active
          and p.normalized_name operator(extensions.%) v_query
        union all
        select a.product_id, extensions.similarity(a.normalized_alias, v_query), false from public.product_aliases a
        where a.store_id = v_staff.store_id and a.normalized_alias operator(extensions.%) v_query
    )
    select p.id, p.sku_code, p.name, p.brand, p.variant, p.package_size, p.package_unit,
        p.selling_unit, max(m.similarity), bool_or(m.is_exact)
    from matches m join public.products p on p.store_id = v_staff.store_id and p.id = m.id and p.active
    group by p.id
    order by bool_or(m.is_exact) desc, max(m.similarity) desc, p.id
    limit least(greatest(coalesce(p_limit, 10), 2), 25);
end;
$$;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.staff_store_id(), private.staff_role() to authenticated;
revoke execute on function public.register_product(uuid,jsonb,numeric), public.restock(uuid,uuid,numeric),
    public.reconcile_stock(uuid,uuid,numeric), public.update_product_prices(uuid,uuid,jsonb),
    public.put_product_alias(uuid,uuid,text,text), public.match_products(text,integer)
    from public, anon, authenticated;
grant execute on function public.register_product(uuid,jsonb,numeric), public.restock(uuid,uuid,numeric),
    public.reconcile_stock(uuid,uuid,numeric), public.update_product_prices(uuid,uuid,jsonb),
    public.put_product_alias(uuid,uuid,text,text), public.match_products(text,integer) to authenticated;
