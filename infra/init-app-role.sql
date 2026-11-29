-- Uygulama rolü: tablo sahibi değildir ve RLS'i atlayamaz. Migration'lar postgres (sahip) ile çalışır.
CREATE ROLE butik_app LOGIN PASSWORD 'butik_app' NOSUPERUSER NOBYPASSRLS;
