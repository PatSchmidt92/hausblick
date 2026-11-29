-- Überschrift und Ort kommen jetzt aus den Einstellungen statt aus dem Code.
-- Einmal im SQL Editor ausführen und die eigenen Werte eintragen.
alter table einstellungen add column if not exists titel text not null default 'Unsere Familie';
alter table einstellungen add column if not exists ort   text not null default '';
-- Optional gleich setzen (sonst später in der App unter ⚙ Einstellungen):
-- update einstellungen set titel = 'Familie …', ort = '…' where id = 1;
