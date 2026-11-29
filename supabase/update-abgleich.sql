-- Für den „Jetzt abgleichen“-Knopf. Einmal im SQL Editor ausführen.
create table if not exists abgleich (
  id         uuid primary key default gen_random_uuid(),
  erledigt   timestamptz,
  fehler     text,
  created_at timestamptz not null default now()
);
alter table abgleich enable row level security;
create policy "angemeldet: alles" on abgleich for all to authenticated using (true) with check (true);
grant select, insert, update, delete on abgleich to authenticated;
grant all on abgleich to service_role;
