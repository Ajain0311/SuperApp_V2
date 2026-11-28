create function public.admin_inventory_filtered(
    p_query text default '', p_category text default null, p_low_stock boolean default false,
    p_offset integer default 0, p_limit integer default 50, p_brand text default null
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
          and (p_brand is null or p.brand = p_brand)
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
        'brands', coalesce((select jsonb_agg(distinct p.brand order by p.brand) from public.products p where p.store_id = staff.store_id and p.brand <> ''), '[]'::jsonb),
        'categories', coalesce((select jsonb_agg(distinct p.category order by p.category)
            from public.products p where p.store_id = staff.store_id), '[]'::jsonb)
    ) into result;
    return result;
end;
$$;

revoke all on function public.admin_inventory_filtered(text, text, boolean, integer, integer, text) from public, anon, authenticated;
grant execute on function public.admin_inventory_filtered(text, text, boolean, integer, integer, text) to authenticated;
