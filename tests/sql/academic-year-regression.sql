-- Database regression: no production data, no production connection.
\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'recovery_test' THEN RAISE EXCEPTION 'Solo entorno de prueba'; END IF; END $$;
CREATE TEMP TABLE before_words AS SELECT * FROM public.words;
CREATE TEMP TABLE before_cards AS SELECT * FROM public.course_words;
CREATE TEMP TABLE before_votes AS SELECT * FROM public.votes;
CREATE TEMP TABLE before_students AS SELECT * FROM public.students;
CREATE TEMP TABLE before_courses AS SELECT * FROM public.courses;
CREATE TEMP TABLE before_topics AS SELECT * FROM public.course_word_topics;
CREATE TEMP TABLE before_relations AS SELECT * FROM public.course_word_relations;
SET ROLE anon;
DO $$ BEGIN
  IF (SELECT count(*) FROM public.academic_years)<>1 THEN RAISE EXCEPTION 'No current year'; END IF;
  BEGIN PERFORM public.prepare_academic_year('2027-2028'); RAISE EXCEPTION 'Anonymous allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',false);
DO $$ BEGIN
  BEGIN PERFORM public.prepare_academic_year('2027-2028'); RAISE EXCEPTION 'Student allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000010',false);
DO $$ DECLARE preview jsonb; result jsonb; BEGIN
  preview:=public.prepare_academic_year('2027-2028');
  IF preview->>'prepared'<>'false' OR (SELECT count(*) FROM public.academic_years)<>1 THEN RAISE EXCEPTION 'Preview wrote data'; END IF;
  BEGIN
    PERFORM public.prepare_academic_year('2027-2028','stale');
    RAISE EXCEPTION 'Stale preview accepted' USING ERRCODE='XX000';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'El diccionario ha cambiado; repite la vista previa' THEN RAISE; END IF; END;
  result:=public.prepare_academic_year('2027-2028',preview->>'fingerprint');
  IF result->>'prepared'<>'true' THEN RAISE EXCEPTION 'Preparation failed'; END IF;
  BEGIN
    PERFORM public.prepare_academic_year('2027-2028',preview->>'fingerprint');
    RAISE EXCEPTION 'Duplicate accepted' USING ERRCODE='XX000';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Ya existe un curso preparado; no se duplicará' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
DO $$ BEGIN
  IF (SELECT count(*) FROM public.academic_years WHERE status='current' AND academic_year='2026-2027')<>1 OR
     (SELECT count(*) FROM public.academic_year_courses WHERE academic_year='2027-2028')<>2 THEN RAISE EXCEPTION 'Year state wrong'; END IF;
  IF EXISTS(SELECT * FROM before_words EXCEPT SELECT * FROM public.words) OR
     EXISTS(SELECT * FROM before_cards EXCEPT SELECT * FROM public.course_words) OR
     EXISTS(SELECT * FROM before_votes EXCEPT SELECT * FROM public.votes) OR
     EXISTS(SELECT * FROM before_students EXCEPT SELECT * FROM public.students) OR
     EXISTS(SELECT * FROM before_courses EXCEPT SELECT * FROM public.courses) OR
     EXISTS(SELECT * FROM before_topics EXCEPT SELECT * FROM public.course_word_topics) OR
     EXISTS(SELECT * FROM before_relations EXCEPT SELECT * FROM public.course_word_relations) THEN RAISE EXCEPTION 'Original rows changed'; END IF;
  IF (SELECT count(*) FROM public.votes)<>(SELECT count(*) FROM before_votes) OR
     (SELECT count(*) FROM public.students)<>(SELECT count(*) FROM before_students) THEN RAISE EXCEPTION 'Votes/students copied'; END IF;
  IF (SELECT count(*) FROM public.course_words)<>2*(SELECT count(*) FROM before_cards) OR
     (SELECT count(*) FROM public.words)<>(SELECT count(*) FROM before_words)+(SELECT count(*) FROM before_cards) THEN RAISE EXCEPTION 'Clone count mismatch'; END IF;
  IF EXISTS(SELECT 1 FROM public.course_words cw JOIN public.academic_year_courses m ON m.course_id=cw.course_id WHERE m.academic_year='2027-2028' AND (cw.explained OR cw.explained_at IS NOT NULL OR cw.word_id IN(SELECT id FROM before_words))) THEN RAISE EXCEPTION 'Clone not independent and pending'; END IF;
  IF (SELECT count(*) FROM public.course_word_topics)<>2*(SELECT count(*) FROM before_topics) OR
     (SELECT count(*) FROM public.course_word_relations)<>2*(SELECT count(*) FROM before_relations) THEN RAISE EXCEPTION 'Metadata not copied'; END IF;
  IF EXISTS(
    SELECT m.subject,w.term,w.origin,w.definition,w.story,w.photo_data,w.created_at
    FROM before_cards cw JOIN before_words w ON w.id=cw.word_id JOIN public.academic_year_courses m ON m.course_id=cw.course_id
    EXCEPT ALL
    SELECT m.subject,w.term,w.origin,w.definition,w.story,w.photo_data,w.created_at
    FROM public.course_words cw JOIN public.words w ON w.id=cw.word_id JOIN public.academic_year_courses m ON m.course_id=cw.course_id WHERE m.academic_year='2027-2028'
  ) THEN RAISE EXCEPTION 'Content missing in clone'; END IF;
END $$;
SET ROLE anon;
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM public.academic_years WHERE academic_year='2027-2028') OR EXISTS(SELECT 1 FROM public.academic_year_courses WHERE academic_year='2027-2028') THEN RAISE EXCEPTION 'Prepared year visible'; END IF;
END $$;
RESET ROLE;
SELECT 'Academic year preparation, original rows and RLS: OK' AS result;
