create table if not exists public.class_shares (
  code text primary key check (code ~ '^[A-Z0-9]{7}$'),
  characters jsonb not null check (jsonb_typeof(characters) = 'array'),
  created_at timestamptz not null default now()
);

alter table public.class_shares enable row level security;
revoke all on table public.class_shares from public, anon, authenticated;
grant all on table public.class_shares to service_role;

create table if not exists public.class_share_rate_limits (
  ip_hash text primary key check (ip_hash ~ '^[a-f0-9]{64}$'),
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0)
);

alter table public.class_share_rate_limits enable row level security;
revoke all on table public.class_share_rate_limits from public, anon, authenticated;
grant all on table public.class_share_rate_limits to service_role;

create or replace function public.consume_class_share_rate_limit(p_ip_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window_start timestamptz := date_trunc('minute', now());
  v_request_count integer;
begin
  if p_ip_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'Invalid rate-limit key';
  end if;

  delete from public.class_share_rate_limits
  where window_started_at < now() - interval '1 day';

  insert into public.class_share_rate_limits as rate_limit (ip_hash, window_started_at, request_count)
  values (p_ip_hash, v_window_start, 1)
  on conflict (ip_hash) do update
  set request_count = case
        when rate_limit.window_started_at < v_window_start then 1
        else rate_limit.request_count + 1
      end,
      window_started_at = case
        when rate_limit.window_started_at < v_window_start then v_window_start
        else rate_limit.window_started_at
      end
  returning request_count into v_request_count;

  return v_request_count <= 20;
end;
$$;

revoke all on function public.consume_class_share_rate_limit(text) from public, anon, authenticated;
grant execute on function public.consume_class_share_rate_limit(text) to service_role;
