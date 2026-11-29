-- Update für eine bestehende Datenbank (28.11.2026):
-- Termine bearbeiten, Einstellungen mit Namen.
-- Einmal im SQL Editor ausführen. Für neue Projekte reicht schema.sql.

-- Termine: Felder zum Bearbeiten
alter table termine
  add column if not exists href text,
  add column if not exists start_datum date,
  add column if not exists bis_datum date,
  add column if not exists serie_start date,
  add column if not exists wiederholung text,
  add column if not exists wiederholung_bis date;

-- Änderungen an bestehenden Terminen (führt der Hausserver aus)
create table if not exists termin_aenderung (
  id         uuid primary key default gen_random_uuid(),
  href       text not null,
  datum      date not null,
  aktion     text not null check (aktion in ('aendern', 'loeschen', 'tag_loeschen')),
  daten      jsonb,
  created_at timestamptz not null default now()
);
alter table termin_aenderung enable row level security;
create policy "angemeldet: alles" on termin_aenderung for all to authenticated using (true) with check (true);
grant select, insert, update, delete on termin_aenderung to authenticated;
grant all on termin_aenderung to service_role;
alter publication supabase_realtime add table termin_aenderung;

-- Einstellungen (Namen der Personen)
create table if not exists einstellungen (
  id       integer primary key default 1 check (id = 1),
  personen jsonb not null default '{"papa": "Papa", "mama": "Mama", "maus": "Maus", "familie": "Familie"}'
);
insert into einstellungen (id) values (1) on conflict do nothing;
alter table einstellungen enable row level security;
create policy "angemeldet: alles" on einstellungen for all to authenticated using (true) with check (true);
grant select, insert, update, delete on einstellungen to authenticated;
grant all on einstellungen to service_role;
alter publication supabase_realtime add table einstellungen;
