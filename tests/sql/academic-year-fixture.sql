-- Run after recovery-regression.sql in disposable PostgreSQL only.
DO $$ BEGIN IF current_database()<>'recovery_test' THEN RAISE EXCEPTION 'Solo entorno de prueba'; END IF; END $$;
UPDATE public.courses SET name='2026-2027 · 1.º de Bachillerato' WHERE id='00000000-0000-4000-8000-000000000001';
UPDATE public.courses SET name='2026-2027 · 4.º ESO' WHERE id='00000000-0000-4000-8000-000000000002';
