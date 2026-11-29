-- Für die Wochenansicht im Wetter. Einmal im SQL Editor ausführen.
alter table wetter add column if not exists tage jsonb not null default '[]';
