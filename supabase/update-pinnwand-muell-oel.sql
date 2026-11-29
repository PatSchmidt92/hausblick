-- Neue Funktionen: Müllkalender, Pinnwand, Öltank, Wetterwarnungen, Nachtmodus.
-- Einmal komplett im SQL Editor ausführen.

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

alter table wetter        add column if not exists warnungen jsonb not null default '[]';
alter table einstellungen add column if not exists tank  jsonb not null default '{"liter": 4300, "cm": 150, "form": "rechteck", "reserve": 500}';
alter table einstellungen add column if not exists nacht jsonb not null default '{"dimmen": "20:00", "nacht": "22:30", "morgen": "06:00"}';

alter table muell   enable row level security;
alter table zettel  enable row level security;
alter table oeltank enable row level security;
drop policy if exists "angemeldet: alles" on muell;
drop policy if exists "angemeldet: alles" on zettel;
drop policy if exists "angemeldet: alles" on oeltank;
create policy "angemeldet: alles" on muell   for all to authenticated using (true) with check (true);
create policy "angemeldet: alles" on zettel  for all to authenticated using (true) with check (true);
create policy "angemeldet: alles" on oeltank for all to authenticated using (true) with check (true);

grant select, insert, update, delete on muell, zettel, oeltank to authenticated;
grant all on muell, zettel, oeltank to service_role;

alter publication supabase_realtime add table muell, zettel, oeltank;
notify pgrst, 'reload schema';
