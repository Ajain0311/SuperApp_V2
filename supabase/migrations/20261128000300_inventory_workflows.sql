create function public.admin_inventory(
    p_query text default '', p_category text default null, p_low_stock boolean default false,
    p_offset integer default 0, p_limit integer default 50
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
        select p.id, p.sku_code, p.name, p.brand, p.category, p.variant, p.barcode,
            p.package_size, p.package_unit, p.selling_unit, p.mrp, p.selling_price,
            p.purchase_price, p.gst_rate, p.gst_code, p.active, i.quantity,
            i.quantity <= 5 as low_stock
        from public.products p
        join public.inventory i on i.store_id = p.store_id and i.product_id = p.id
        where p.store_id = staff.store_id
          and (p_category is null or p.category = p_category)
          and (not coalesce(p_low_stock,false) or (p.active and i.quantity <= 5))
          and (needle = '' or strpos(p.normalized_name,needle) > 0
              or strpos(p.normalized_brand,needle) > 0 or strpos(p.normalized_variant,needle) > 0
              or strpos(private.normalize_text(p.sku_code),needle) > 0
              or private.normalize_text(p.barcode) = needle
              or exists (select from public.product_aliases a
                  where a.store_id = p.store_id and a.product_id = p.id
                    and strpos(a.normalized_alias,needle) > 0))
    ), page as (
        select * from filtered order by name, sku_code, id
        offset greatest(coalesce(p_offset,0),0)
        limit least(greatest(coalesce(p_limit,50),1),100)
    )
    select jsonb_build_object(
        'items', coalesce((select jsonb_agg(to_jsonb(page) order by name, sku_code, id) from page), '[]'::jsonb),
        'total', (select count(*) from filtered),
        'categories', coalesce((select jsonb_agg(distinct p.category order by p.category)
            from public.products p where p.store_id = staff.store_id), '[]'::jsonb)
    ) into result;
    return result;
end;
$$;

create function public.match_inventory_products(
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
    unit_filter text := case p_package_unit when 'kg' then 'g' when 'l' then 'ml' else p_package_unit end;
    size_filter numeric := case when p_package_unit in ('kg','l') then p_package_size * 1000 else p_package_size end;
begin
    if needle is null or length(needle) not between 1 and 200 or
        ((p_package_size is null) <> (p_package_unit is null)) or
        (p_package_unit is not null and p_package_unit not in ('g','kg','ml','l','pc')) or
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

create function public.register_products_bulk(p_key uuid,p_items jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
    staff public.profiles := private.require_staff(array['ADMIN']::public.staff_role[]);
    item jsonb;
    items jsonb := '[]'::jsonb;
    prior jsonb;
begin
    if jsonb_typeof(p_items) is distinct from 'array' then
        raise exception using errcode = '22023', message = 'Expected an array of products';
    end if;
    if jsonb_array_length(p_items) not between 1 and 100 then
        raise exception using errcode = '22023', message = 'Bulk registration accepts 1 to 100 items';
    end if;
    perform pg_advisory_xact_lock(hashtextextended('bulk:' || staff.store_id::text,0));
    prior := private.begin_operation(staff.store_id,staff.id,p_key,'REGISTER_PRODUCTS_BULK',p_items);
    if prior is not null then return prior; end if;
    for item in select value from jsonb_array_elements(p_items) loop
        if jsonb_typeof(item) is distinct from 'object' or not (item ?& array['product','openingQuantity'])
            or item - array['product','openingQuantity'] <> '{}'::jsonb then
            raise exception using errcode = '22023', message = 'Invalid bulk product item';
        end if;
        items := items || jsonb_build_array(public.register_product(gen_random_uuid(), item->'product',
            private.parse_decimal(item->'openingQuantity',3)));
    end loop;
    return private.finish_operation(staff.store_id,staff.id,p_key,jsonb_build_object('items',items));
end;
$$;

create function public.update_product_identity(p_key uuid,p_product_id uuid,p_identity jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
    staff public.profiles := private.require_staff(array['ADMIN']::public.staff_role[]);
    prior jsonb;
    before_product public.products;
    after_product public.products;
begin
    if jsonb_typeof(p_identity) is distinct from 'object' or p_identity = '{}'::jsonb
        or p_identity - array['name','brand','category','variant','barcode'] <> '{}'::jsonb then
        raise exception using errcode = '22023', message = 'Invalid product identity fields';
    end if;
    if exists (select from jsonb_each(p_identity) as field where
        (jsonb_typeof(value) <> 'string' and not (field.key = 'barcode' and value = 'null'::jsonb))
        or length(value #>> '{}') > 200) then
        raise exception using errcode = '22023', message = 'Invalid product identity value';
    end if;
    prior := private.begin_operation(staff.store_id,staff.id,p_key,'UPDATE_PRODUCT_IDENTITY',
        jsonb_build_object('product_id',p_product_id,'identity',p_identity));
    if prior is not null then return prior; end if;

    select * into before_product from public.products where store_id = staff.store_id and id = p_product_id for update;
    if not found then raise exception using errcode = 'P0002', message = 'Product not found'; end if;
    update public.products set
        name = coalesce(btrim(p_identity->>'name'),name),
        brand = coalesce(btrim(p_identity->>'brand'),brand),
        category = coalesce(btrim(p_identity->>'category'),category),
        variant = coalesce(btrim(p_identity->>'variant'),variant),
        barcode = case when p_identity ? 'barcode' then nullif(btrim(p_identity->>'barcode'),'') else barcode end,
        updated_at = now()
    where store_id = staff.store_id and id = p_product_id returning * into after_product;
    insert into public.audit_logs(store_id,actor_id,entity_id,action,entity_type,details)
    values (staff.store_id,staff.id,p_product_id,'UPDATE_PRODUCT_IDENTITY','PRODUCT',
        jsonb_build_object('before',jsonb_build_object('name',before_product.name,'brand',before_product.brand,
            'category',before_product.category,'variant',before_product.variant,'barcode',before_product.barcode),
            'updated',p_identity));
    return private.finish_operation(staff.store_id,staff.id,p_key,to_jsonb(after_product));
end;
$$;

revoke execute on function public.admin_inventory(text,text,boolean,integer,integer),
    public.match_inventory_products(text,text,text,numeric,text,integer),
    public.register_products_bulk(uuid,jsonb), public.update_product_identity(uuid,uuid,jsonb)
from public, anon, authenticated;
grant execute on function public.admin_inventory(text,text,boolean,integer,integer),
    public.match_inventory_products(text,text,text,numeric,text,integer),
    public.register_products_bulk(uuid,jsonb), public.update_product_identity(uuid,uuid,jsonb)
to authenticated;
