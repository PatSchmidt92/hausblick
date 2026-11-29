-- Hausblick – Datenbank-Schema für Supabase
-- Im Supabase-Dashboard unter "SQL Editor" einfügen und einmal ausführen.

-- ---------- Tabellen, die App und Handys bearbeiten ----------

create table einkauf (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  erledigt   boolean not null default false,
  created_at timestamptz not null default now()
);

create table vorraete (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  ort        text not null default 'Schrank',
  einheit    text not null default 'Stück',
  anzahl     integer not null default 0 check (anzahl >= 0),
  mindestens integer not null default 0 check (mindestens >= 0)
);

-- Neue Termine aus der App. Der Hausserver überträgt sie nach Infomaniak
-- und löscht sie danach hier wieder.
create table termin_neu (
  id         uuid primary key default gen_random_uuid(),
  titel      text not null,
  datum      date not null,
  zeit       text,            -- "16:00" oder null für ganztägig
  bis        text,            -- Endzeit "17:00" (bei ganztägig: null)
  bis_datum  date,            -- letzter Tag bei mehrtägigen ganztägigen Terminen
  person     text not null check (person in ('papa', 'mama', 'maus', 'familie')),
  wiederholung text not null default 'keine'
    check (wiederholung in ('keine', 'taeglich', 'woechentlich', 'zweiwoechentlich', 'monatlich', 'jaehrlich')),
  wiederholung_bis date,      -- letzter Termin der Serie, null = endlos
  privat     boolean not null default false,
  created_at timestamptz not null default now()
);

-- Einstellungen der App (genau eine Zeile), z. B. die Namen der Personen
create table einstellungen (
  id       integer primary key default 1 check (id = 1),
  personen jsonb not null default '{"papa": "Papa", "mama": "Mama", "maus": "Maus", "familie": "Familie"}',
  titel    text not null default 'Unsere Familie',  -- Überschrift oben links
  ort      text not null default ''                 -- „Wetter in …“
);
insert into einstellungen (id) values (1);

-- ---------- Tabellen, die nur der Hausserver schreibt ----------

-- Kopie der Infomaniak-Termine der nächsten Wochen
create table termine (
  uid    text primary key,     -- eindeutige ID aus dem Kalender + Datum
  titel  text not null,
  datum  date not null,
  zeit   text,                 -- "16:00" oder null für ganztägig
  bis    text,                 -- Endzeit "17:00" oder null
  person text not null,
  -- zum Bearbeiten:
  href   text,                 -- Adresse des Termins bei Infomaniak
  start_datum date,            -- erster Tag dieses Termins (bei mehrtägigen)
  bis_datum   date,            -- letzter Tag bei mehrtägigen ganztägigen Terminen
  serie_start date,            -- erster Termin der Serie
  wiederholung text,           -- wie in termin_neu, oder 'andere' (in der App nicht änderbar)
  wiederholung_bis date,
  privat boolean not null default false  -- Titel ist dann nur "Privat"
);

-- Änderungen an bestehenden Terminen. Der Hausserver führt sie bei
-- Infomaniak aus und löscht die Zeile danach.
create table termin_aenderung (
  id         uuid primary key default gen_random_uuid(),
  href       text not null,
  datum      date not null,   -- der angetippte Tag
  aktion     text not null check (aktion in ('aendern', 'loeschen', 'tag_loeschen')),
  daten      jsonb,           -- neue Werte wie in termin_neu (bei 'aendern')
  created_at timestamptz not null default now()
);

-- Genau eine Zeile mit dem aktuellen Wetter
create table wetter (
  id          integer primary key default 1 check (id = 1),
  max         real not null,
  min         real not null,
  text        text not null,
  symbol      text not null,
  stunden     jsonb not null,  -- [{ "zeit": "20:00", "temp": 6, "regen": 30, "symbol": "cloudy" }, …] (24 Stunden)
  tage        jsonb not null default '[]',  -- [{ "datum": "2026-11-28", "max": 7, "min": 2, "symbol": "rain", "regen": 80, "menge": 3.4 }, …] (7 Tage)
  aktualisiert timestamptz not null default now()
);

-- Heizlog: aktueller Status (genau eine Zeile, schreibt der Hausserver alle 15 s)
create table heizlog (
  id          integer primary key default 1 check (id = 1),
  status      jsonb not null,
  aktualisiert timestamptz not null default now()
);

-- Heizlog: Anfragen von unterwegs (Befehle, Verlauf). Der Hausserver führt sie
-- aus, schreibt die Antwort hinein, und die App löscht die Zeile danach.
create table heizlog_anfrage (
  id         uuid primary key default gen_random_uuid(),
  art        text not null check (art in ('befehl', 'verlauf')),
  daten      jsonb not null,
  antwort    jsonb,
  created_at timestamptz not null default now()
);

-- „Jetzt abgleichen“-Knopf: Die App legt eine Zeile an, der Hausserver
-- gleicht sofort ab und trägt erledigt (und ggf. einen Fehler) ein.
create table abgleich (
  id         uuid primary key default gen_random_uuid(),
  erledigt   timestamptz,
  fehler     text,
  created_at timestamptz not null default now()
);

-- Lebenszeichen des Raspi
create table status (
  id         integer primary key default 1 check (id = 1),
  zuletzt    timestamptz not null default now()
);

-- ---------- Sicherheit: nur angemeldete Nutzer ----------
-- Ihr legt unter Authentication zwei Konten an und schaltet danach
-- neue Registrierungen ab. Der Hausserver nutzt den Secret Key
-- und ist von diesen Regeln ausgenommen.

alter table einkauf    enable row level security;
alter table vorraete   enable row level security;
alter table termin_neu enable row level security;
alter table einstellungen enable row level security;
alter table termine    enable row level security;
alter table termin_aenderung enable row level security;
alter table wetter     enable row level security;
alter table status     enable row level security;
alter table heizlog    enable row level security;
alter table heizlog_anfrage enable row level security;
alter table abgleich   enable row level security;

create policy "angemeldet: alles" on einkauf    for all to authenticated using (true) with check (true);
create policy "angemeldet: alles" on vorraete   for all to authenticated using (true) with check (true);
create policy "angemeldet: alles" on termin_neu for all to authenticated using (true) with check (true);
create policy "angemeldet: alles" on einstellungen for all to authenticated using (true) with check (true);
create policy "angemeldet: lesen" on termine    for select to authenticated using (true);
create policy "angemeldet: alles" on termin_aenderung for all to authenticated using (true) with check (true);
create policy "angemeldet: lesen" on wetter     for select to authenticated using (true);
create policy "angemeldet: lesen" on status     for select to authenticated using (true);
create policy "angemeldet: lesen" on heizlog    for select to authenticated using (true);
create policy "angemeldet: alles" on heizlog_anfrage for all to authenticated using (true) with check (true);
create policy "angemeldet: alles" on abgleich   for all to authenticated using (true) with check (true);

-- ---------- Zugriffsrechte ----------
-- Neuere Supabase-Projekte geben neue Tabellen nicht mehr automatisch frei.
-- Die Regeln oben (RLS) entscheiden, welche Zeilen; diese Rechte, welche Tabellen.
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on einkauf, vorraete, termin_neu, termin_aenderung, einstellungen, heizlog_anfrage, abgleich to authenticated;
grant select on termine, wetter, heizlog, status to authenticated;
grant all on all tables in schema public to service_role;

-- ---------- Live-Updates ----------
alter publication supabase_realtime add table einkauf, vorraete, termin_neu, termin_aenderung, einstellungen, termine, wetter, status;

-- ---------- Startwerte für die Vorräte (anpassen!) ----------
insert into vorraete (name, ort, einheit, anzahl, mindestens) values
  ('Nudeln',       'Schrank',      'Packungen', 4, 2),
  ('Reis',         'Schrank',      'Packungen', 1, 2),
  ('Mehl',         'Schrank',      'Packungen', 2, 1),
  ('Dosentomaten', 'Schrank',      'Dosen',     6, 3),
  ('Wasser',       'Keller',       'Kisten',    2, 1),
  ('Klopapier',    'Keller',       'Rollen',    8, 6),
  ('Windeln',      'Keller',       'Packungen', 1, 2),
  ('Erbsen',       'Gefriertruhe', 'Beutel',    2, 1),
  ('Pizza',        'Gefriertruhe', 'Stück',     1, 2);

-- ---------- Müllkalender, Pinnwand, Öltank, Warnungen, Nachtmodus ----------
-- (für bestehende Projekte: supabase/update-pinnwand-muell-oel.sql)

create table if not exists muell (
  id           uuid primary key default gen_random_uuid(),
  datum        date not null,
  art          text not null,               -- rest, papier, bio, gelb, garten, sonst
  name         text not null,
  rausgestellt boolean not null default false,
  unique (datum, art)
);

create table if not exists zettel (
  id         uuid primary key default gen_random_uuid(),
  text       text not null,
  person     text not null default 'familie' check (person in ('papa', 'mama', 'maus', 'familie')),
  bis        date,                            -- leer = bleibt hängen, bis jemand ihn abhängt
  created_at timestamptz not null default now()
);

create table if not exists oeltank (
  id         uuid primary key default gen_random_uuid(),
  datum      date not null default current_date,
  cm         numeric not null check (cm >= 0),
  created_at timestamptz not null default now()
);

-- Außentemperaturen (Tagesmittel) und Klima-Normalwerte für die Öl-Prognose
create table if not exists aussentemp (
  datum  date primary key,
  mittel numeric not null,
  quelle text not null default 'gemessen'   -- gemessen oder vorhersage
);
create table if not exists klima (
  tag    text primary key,                  -- "MM-DD"
  mittel numeric not null
);

alter table wetter        add column if not exists warnungen jsonb not null default '[]';
alter table wetter        add column if not exists sonne     jsonb not null default '[]';
alter table einstellungen add column if not exists tank  jsonb not null default '{"liter": 4300, "cm": 150, "form": "rechteck", "reserve": 500}';
alter table einstellungen add column if not exists nacht jsonb not null default '{"modus": "sonne", "versatz": 30, "dimmen": "20:00", "nacht": "22:30", "morgen": "06:00"}';

alter table muell   enable row level security;
alter table zettel  enable row level security;
alter table oeltank enable row level security;
alter table aussentemp enable row level security;
alter table klima   enable row level security;
drop policy if exists "angemeldet: alles" on muell;
drop policy if exists "angemeldet: alles" on zettel;
drop policy if exists "angemeldet: alles" on oeltank;
drop policy if exists "angemeldet: lesen" on aussentemp;
drop policy if exists "angemeldet: lesen" on klima;
create policy "angemeldet: alles" on muell   for all to authenticated using (true) with check (true);
create policy "angemeldet: alles" on zettel  for all to authenticated using (true) with check (true);
create policy "angemeldet: alles" on oeltank for all to authenticated using (true) with check (true);
create policy "angemeldet: lesen" on aussentemp for select to authenticated using (true);
create policy "angemeldet: lesen" on klima   for select to authenticated using (true);

grant select, insert, update, delete on muell, zettel, oeltank to authenticated;
grant select on aussentemp, klima to authenticated;
grant all on muell, zettel, oeltank, aussentemp, klima to service_role;

alter publication supabase_realtime add table muell, zettel, oeltank;
notify pgrst, 'reload schema';
