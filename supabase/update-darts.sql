-- Sport-Turnier zum Mitverfolgen (Darts-WM). Einmal im SQL Editor ausführen.
-- Der Hausserver schreibt die Spiele, die App liest nur.
create table if not exists sport_turnier (
  id           text primary key,
  titel        text not null,
  von          date not null,
  bis          date not null,
  spiele       jsonb not null default '[]',
  aktualisiert timestamptz not null default now()
);
alter table sport_turnier enable row level security;
drop policy if exists "angemeldet: lesen" on sport_turnier;
create policy "angemeldet: lesen" on sport_turnier for select to authenticated using (true);
grant select on sport_turnier to authenticated;
grant all on sport_turnier to service_role;
alter publication supabase_realtime add table sport_turnier;
notify pgrst, 'reload schema';
