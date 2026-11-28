alter table public.stores
  add column address text,
  add column gstin text,
  add column invoice_header text,
  add column invoice_footer text,
  add column currency text not null default 'INR' check (currency = 'INR'),
  add column timezone text not null default 'Asia/Kolkata',
  add column default_print_format text not null default 'thermal' check (default_print_format in ('thermal', 'standard'));

alter table public.invoices
  add column store_address text,
  add column store_gstin text,
  add column invoice_header text,
  add column invoice_footer text,
  add column store_timezone text not null default 'Asia/Kolkata',
  add column default_print_format text not null default 'thermal' check (default_print_format in ('thermal', 'standard'));

create function private.snapshot_invoice_settings() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_store public.stores;
begin
  select * into strict v_store from public.stores where id = new.store_id for share;
  new.store_address := v_store.address;
  new.store_gstin := v_store.gstin;
  new.invoice_header := v_store.invoice_header;
  new.invoice_footer := v_store.invoice_footer;
  new.store_timezone := v_store.timezone;
  new.default_print_format := v_store.default_print_format;
  new.currency := v_store.currency;
  return new;
end;
$$;

create trigger invoice_snapshot_settings before insert on public.invoices
for each row execute function private.snapshot_invoice_settings();

create function public.update_store_settings(p_settings jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_admin public.profiles;
  v_store public.stores;
  v_name text := nullif(btrim(p_settings->>'name'), '');
  v_currency text := p_settings->>'currency';
  v_timezone text := p_settings->>'timezone';
  v_format text := p_settings->>'default_print_format';
  v_gstin text := nullif(upper(btrim(p_settings->>'gstin')), '');
begin
  v_admin := private.require_staff(array['ADMIN']::public.staff_role[]);
  if jsonb_typeof(p_settings) is distinct from 'object' then
    raise exception using errcode = '22023', message = 'invalid_store_settings';
  end if;
  if v_name is null or v_currency is distinct from 'INR'
    or v_format is null or v_format not in ('thermal', 'standard')
    or v_timezone is null or not exists (
      select 1 from pg_catalog.pg_timezone_names where name = v_timezone
    )
    or (v_gstin is not null and v_gstin !~ '^[0-9A-Z]{15}$')
    or exists (
      select 1 from jsonb_each(p_settings) as setting(key, value)
      left join (values ('name', 120), ('address', 500), ('contact', 80), ('gstin', 32),
        ('invoice_header', 500), ('invoice_footer', 500), ('currency', 3), ('timezone', 100),
        ('default_print_format', 8)) as fields(key, max_length) using (key)
      where fields.key is null or jsonb_typeof(setting.value) not in ('string', 'null')
        or char_length(setting.value #>> '{}') > fields.max_length
    ) then
    raise exception using errcode = '22023', message = 'invalid_store_settings';
  end if;

  update public.stores set
    name = v_name, address = nullif(btrim(p_settings->>'address'), ''),
    contact = nullif(btrim(p_settings->>'contact'), ''), gstin = v_gstin,
    invoice_header = nullif(btrim(p_settings->>'invoice_header'), ''),
    invoice_footer = nullif(btrim(p_settings->>'invoice_footer'), ''),
    currency = v_currency, timezone = v_timezone, default_print_format = v_format
  where id = v_admin.store_id
  returning * into strict v_store;

  insert into public.audit_logs (store_id, actor_id, action, entity_type, entity_id, details)
  values (v_store.id, v_admin.id, 'UPDATE_STORE_SETTINGS', 'STORE', v_store.id, '{}'::jsonb);

  return to_jsonb(v_store) - array['id', 'created_at', 'prices_include_tax'];
end;
$$;

create function public.owner_dashboard() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_admin public.profiles;
  v_timezone text;
  v_date date;
  v_start timestamptz;
  v_end timestamptz;
  v_sales numeric;
  v_invoice_count bigint;
  v_active_count bigint;
  v_low_stock_count bigint;
begin
  v_admin := private.require_staff(array['ADMIN']::public.staff_role[]);
  select timezone into strict v_timezone from public.stores where id = v_admin.store_id;
  v_date := (now() at time zone v_timezone)::date;
  v_start := v_date::timestamp at time zone v_timezone;
  v_end := (v_date + 1)::timestamp at time zone v_timezone;

  select coalesce(sum(total), 0), count(*) into v_sales, v_invoice_count
  from public.invoices
  where store_id = v_admin.store_id and created_at >= v_start and created_at < v_end;

  select count(*), count(*) filter (where i.quantity <= 5) into v_active_count, v_low_stock_count
  from public.products p
  left join public.inventory i on i.store_id = p.store_id and i.product_id = p.id
  where p.store_id = v_admin.store_id and p.active;

  return jsonb_build_object(
    'sales_total', round(v_sales, 2)::text,
    'invoice_count', v_invoice_count,
    'pending_count', (select count(*) from public.orders
      where store_id = v_admin.store_id and status in ('SUBMITTED', 'PROCESSING')),
    'active_count', v_active_count,
    'low_stock_count', v_low_stock_count
  );
end;
$$;

revoke all on function private.snapshot_invoice_settings() from public, anon, authenticated;
revoke all on function public.update_store_settings(jsonb), public.owner_dashboard() from public, anon, authenticated;
grant execute on function public.update_store_settings(jsonb), public.owner_dashboard() to authenticated;
