-- Commit the enum additions before the next migration uses the new values.
alter type public.order_status add value 'PROCESSING';
alter type public.order_status add value 'CANCELLED';
