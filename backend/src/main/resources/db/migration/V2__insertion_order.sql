-- Aynı işlem içinde eklenen kayıtların (ör. beden × renk matrisinden üretilen varyantlar) ekleme sırasını korumak için
-- now() (işlem başlangıcı) yerine clock_timestamp() kullanılır.
DO $$
DECLARE t text;
BEGIN
    FOR t IN SELECT table_name FROM information_schema.columns
             WHERE table_schema = 'public' AND column_name = 'created_at'
    LOOP
        EXECUTE format('ALTER TABLE %I ALTER COLUMN created_at SET DEFAULT clock_timestamp()', t);
    END LOOP;
END $$;
