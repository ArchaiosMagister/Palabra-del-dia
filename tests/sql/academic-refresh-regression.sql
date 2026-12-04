\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'recovery_test' THEN RAISE EXCEPTION 'Solo entorno de prueba'; END IF; END $$;
-- Previous activation test has advanced the fixture to 2027-2028.
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000010',false);
SET ROLE authenticated;
DO $$ DECLARE p jsonb; BEGIN
 p:=public.prepare_academic_year('2028-2029');
 PERFORM public.prepare_academic_year('2028-2029',p->>'fingerprint');
END $$;
RESET ROLE;
CREATE TEMP TABLE pre_refresh_original AS SELECT cw.id,to_jsonb(cw) AS card,to_jsonb(w) AS word FROM public.course_words cw JOIN public.words w ON w.id=cw.word_id JOIN public.academic_year_courses m ON m.course_id=cw.course_id WHERE m.academic_year<>'2028-2029';
DO $$ DECLARE cid uuid; wid uuid:=gen_random_uuid(); BEGIN
 SELECT course_id INTO cid FROM public.academic_year_courses WHERE academic_year='2027-2028' AND subject='lat1';
 INSERT INTO public.words(id,term,origin,definition) VALUES(wid,'Añadida después','origen','definición');
 INSERT INTO public.course_words(course_id,word_id) VALUES(cid,wid);
END $$;
SET ROLE authenticated;
DO $$ DECLARE p jsonb; a jsonb; BEGIN
 p:=public.refresh_prepared_academic_year('2028-2029');
 IF p->>'refresh_allowed'<>'true' OR p->>'refreshed'<>'false' THEN RAISE EXCEPTION 'Refresh preview wrong'; END IF;
 BEGIN PERFORM public.refresh_prepared_academic_year('2028-2029','stale'); RAISE EXCEPTION 'Stale refresh accepted' USING ERRCODE='XX000';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'La preparación ha cambiado; repite la vista previa' THEN RAISE; END IF; END;
 a:=public.refresh_prepared_academic_year('2028-2029',p->>'fingerprint');
 IF a->>'refreshed'<>'true' THEN RAISE EXCEPTION 'Refresh failed'; END IF;
 p:=public.activate_academic_year('2028-2029');
 IF p->>'content_matches'<>'true' THEN RAISE EXCEPTION 'Refreshed content differs'; END IF;
END $$;
RESET ROLE;
DO $$ BEGIN
 IF EXISTS(SELECT * FROM pre_refresh_original EXCEPT SELECT cw.id,to_jsonb(cw),to_jsonb(w) FROM public.course_words cw JOIN public.words w ON w.id=cw.word_id) THEN RAISE EXCEPTION 'Original changed'; END IF;
END $$;
-- Artificial independent edit to the prepared copy: refresh must refuse it.
UPDATE public.words SET story='Cambio propio' WHERE id=(SELECT cw.word_id FROM public.course_words cw JOIN public.academic_year_courses m ON m.course_id=cw.course_id WHERE m.academic_year='2028-2029' LIMIT 1);
SET ROLE authenticated;
DO $$ DECLARE p jsonb; BEGIN
 p:=public.refresh_prepared_academic_year('2028-2029');
 IF p->>'refresh_allowed'<>'false' THEN RAISE EXCEPTION 'Changed preparation not protected'; END IF;
 BEGIN PERFORM public.refresh_prepared_academic_year('2028-2029',p->>'fingerprint'); RAISE EXCEPTION 'Overwrite allowed' USING ERRCODE='XX000';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'La preparación contiene información propia; no se sobrescribirá' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
SELECT 'Prepared refresh and preservation of independent data: OK' AS result;
