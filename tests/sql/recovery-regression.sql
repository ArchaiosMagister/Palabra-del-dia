\set ON_ERROR_STOP on
-- Snapshot all pre-existing rows and verify byte-for-byte JSON equality after recovery.
CREATE TEMP TABLE original_words AS SELECT * FROM public.words;
CREATE TEMP TABLE original_course_words AS SELECT * FROM public.course_words;
CREATE TEMP TABLE original_votes AS SELECT * FROM public.votes;
SET ROLE anon;
DO $$ BEGIN
  BEGIN
    PERFORM public.restore_teacher_dictionary_missing('00000000-0000-4000-8000-000000000001','[]'::jsonb,false);
    RAISE EXCEPTION 'Anonymous execution unexpectedly permitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',false);
DO $$ BEGIN
  BEGIN
    PERFORM public.restore_teacher_dictionary_missing('00000000-0000-4000-8000-000000000001','[]'::jsonb,true);
    RAISE EXCEPTION 'Student recovery unexpectedly permitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    PERFORM palabra_recovery_private.restore_missing('00000000-0000-4000-8000-000000000001','[]'::jsonb,true);
    RAISE EXCEPTION 'Student private recovery unexpectedly permitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000010',false);
DO $$
DECLARE
  course uuid:='00000000-0000-4000-8000-000000000001';
  other_course uuid:='00000000-0000-4000-8000-000000000002';
  missing jsonb:=recovery_test.row_json('00000000-0000-4000-8000-000000000204','00000000-0000-4000-8000-000000000104','Recuperada');
  shared jsonb:=recovery_test.row_json('00000000-0000-4000-8000-000000000205','00000000-0000-4000-8000-000000000103','Compartida',false);
  conflict jsonb:=recovery_test.row_json('00000000-0000-4000-8000-000000000206','00000000-0000-4000-8000-000000000106','Original');
  invalid jsonb;
  response jsonb;
  caught boolean;
BEGIN
  response:=public.restore_teacher_dictionary_missing(course,jsonb_build_array(missing,shared),false);
  IF response<> '{"committed":false,"count":2,"new_words":1,"published":1,"missing_created_at":0}'::jsonb THEN
    RAISE EXCEPTION 'Unexpected preview: %',response;
  END IF;
  IF EXISTS(SELECT 1 FROM public.course_words WHERE id='00000000-0000-4000-8000-000000000204') THEN RAISE EXCEPTION 'Preview wrote a row'; END IF;
  -- Every rejected attempt must be atomic, including when a later row fails.
  FOREACH invalid IN ARRAY ARRAY[
    jsonb_build_array(missing,conflict),
    jsonb_build_array(missing,missing),
    jsonb_build_array(missing,jsonb_set(shared,'{words,term}','"Conflicto compartido"')),
    jsonb_build_array(jsonb_set(missing,'{course_id}',to_jsonb(other_course))),
    jsonb_build_array(jsonb_set(missing,'{words,photo_data}','"data:image/jpeg;base64,/9j/AAAA"')),
    jsonb_build_array(jsonb_set(missing,'{words,definition}','42')),
    jsonb_build_array(jsonb_set(missing,'{explained_at}','"infinity"'))
  ] LOOP
    caught:=false;
    BEGIN
      PERFORM public.restore_teacher_dictionary_missing(course,invalid,true);
    EXCEPTION WHEN raise_exception THEN caught:=true;
    END;
    IF NOT caught THEN RAISE EXCEPTION 'Invalid recovery accepted: %',invalid; END IF;
    IF EXISTS(SELECT 1 FROM public.course_words WHERE id='00000000-0000-4000-8000-000000000204') OR
       EXISTS(SELECT 1 FROM public.words WHERE id='00000000-0000-4000-8000-000000000104') THEN
      RAISE EXCEPTION 'Rejected batch left partial rows';
    END IF;
  END LOOP;
  response:=public.restore_teacher_dictionary_missing(course,jsonb_build_array(missing,shared),true);
  IF response<> '{"committed":true,"count":2,"new_words":1,"published":1,"missing_created_at":0}'::jsonb THEN RAISE EXCEPTION 'Unexpected result: %',response; END IF;
  caught:=false;
  BEGIN
    PERFORM public.restore_teacher_dictionary_missing(course,jsonb_build_array(missing),true);
  EXCEPTION WHEN raise_exception THEN caught:=true;
  END;
  IF NOT caught THEN RAISE EXCEPTION 'Stale preview was accepted'; END IF;
END $$;
-- Add metadata as a teacher; students cannot see pending endpoints.
INSERT INTO public.course_word_topics VALUES
 ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000201','Historia'),
 ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000202','Medicina');
INSERT INTO public.course_word_relations VALUES
 ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000201','00000000-0000-4000-8000-000000000202'),
 ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000201','00000000-0000-4000-8000-000000000204');
DO $$ BEGIN
  BEGIN
    INSERT INTO public.course_word_relations VALUES('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000201','00000000-0000-4000-8000-000000000203');
    RAISE EXCEPTION 'Cross-course relation unexpectedly permitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',false);
DO $$ BEGIN
 IF (SELECT count(*) FROM public.course_word_topics)<>1 OR (SELECT count(*) FROM public.course_word_relations)<>1 THEN RAISE EXCEPTION 'Student can see unpublished metadata'; END IF;
 IF EXISTS(SELECT 1 FROM public.course_words WHERE id='00000000-0000-4000-8000-000000000205') THEN RAISE EXCEPTION 'Student can see pending recovered course row'; END IF;
 BEGIN
   INSERT INTO public.course_word_topics VALUES('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000201','Literatura');
   RAISE EXCEPTION 'Student metadata mutation unexpectedly permitted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
SET ROLE anon;
DO $$ BEGIN
 IF (SELECT count(*) FROM public.course_word_topics)<>1 OR (SELECT count(*) FROM public.course_word_relations)<>1 THEN RAISE EXCEPTION 'Anonymous metadata disclosure'; END IF;
END $$;
RESET ROLE;
DO $$ BEGIN
 IF EXISTS(SELECT * FROM original_words EXCEPT SELECT * FROM public.words)
   OR EXISTS(SELECT * FROM original_course_words EXCEPT SELECT * FROM public.course_words)
   OR EXISTS(SELECT * FROM original_votes EXCEPT SELECT * FROM public.votes)
   OR EXISTS(SELECT * FROM public.votes EXCEPT SELECT * FROM original_votes) THEN
   RAISE EXCEPTION 'Original rows or votes changed';
 END IF;
 IF (SELECT count(*) FROM public.words)<>4 OR (SELECT count(*) FROM public.course_words)<>5 THEN RAISE EXCEPTION 'Unexpected row counts'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.course_words WHERE id='00000000-0000-4000-8000-000000000204' AND word_id='00000000-0000-4000-8000-000000000104' AND explained AND explained_at='2026-11-03T12:00:00.123456Z'::timestamptz) THEN RAISE EXCEPTION 'Identity or publication timestamp lost'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.words WHERE id='00000000-0000-4000-8000-000000000104' AND created_at='2026-09-03T10:00:00Z'::timestamptz) THEN RAISE EXCEPTION 'Creation timestamp lost'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.course_words WHERE id='00000000-0000-4000-8000-000000000205' AND word_id='00000000-0000-4000-8000-000000000103' AND NOT explained AND explained_at IS NULL) THEN RAISE EXCEPTION 'Shared word not restored correctly'; END IF;
 IF (SELECT revision FROM public.word_revisions WHERE course_id='00000000-0000-4000-8000-000000000001')<>8 THEN RAISE EXCEPTION 'Revision changed on unsuccessful operations'; END IF;
END $$;
SELECT 'Recovery, rollback, original rows and metadata RLS: OK' AS result;
