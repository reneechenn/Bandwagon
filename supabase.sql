-- Run this once in your Supabase project: SQL Editor -> New query -> paste -> Run.
-- It makes one private table (accounts, logins, crews) and one private photo folder.
-- Only the server's secret key can read or change either of them.
create table if not exists public.bandwagon_data (
  kind text not null,
  id   text not null,
  data text not null,
  primary key (kind, id)
);
alter table public.bandwagon_data enable row level security;
revoke all on public.bandwagon_data from anon, authenticated;
grant select, insert, update, delete on public.bandwagon_data to service_role;

insert into storage.buckets (id, name, public)
values ('bandwagon-photos', 'bandwagon-photos', false)
on conflict (id) do nothing;
