-- Update für eine bestehende Datenbank: private Termine.
-- Einmal im SQL Editor ausführen. Für neue Projekte reicht schema.sql.
alter table termin_neu add column if not exists privat boolean not null default false;
alter table termine    add column if not exists privat boolean not null default false;
