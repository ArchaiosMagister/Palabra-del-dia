\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'recovery_test' THEN RAISE EXCEPTION 'Solo entorno de prueba'; END IF; END $$;
CREATE TEMP TABLE archived_cards AS SELECT cw.* FROM public.course_words cw JOIN public.academic_year_courses m ON m.course_id=cw.course_id WHERE m.academic_year='2026-2027';
CREATE TEMP TABLE archived_words AS SELECT w.* FROM public.words w WHERE w.id IN(SELECT word_id FROM archived_cards);
CREATE TEMP TABLE archived_students AS SELECT * FROM public.students;
CREATE TEMP TABLE archived_votes AS SELECT * FROM public.votes;
CREATE TEMP TABLE archived_calendar AS SELECT * FROM public.teacher_lective_calendars;
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',false);
DO $$ BEGIN
 BEGIN PERFORM public.activate_academic_year('2027-2028'); RAISE EXCEPTION 'Student activated'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
-- Preparation remains invisible and cannot be published; new source content
-- added before activation must not silently disappear.
DO $$ DECLARE cid uuid; BEGIN
 SELECT course_id INTO cid FROM public.academic_year_courses WHERE academic_year='2027-2028' AND subject='lat1';
 BEGIN UPDATE public.course_words SET explained=true WHERE course_id=cid; RAISE EXCEPTION 'Prepared published'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
UPDATE public.words SET story='Añadido después de preparar' WHERE id='00000000-0000-4000-8000-000000000101';
SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000010',false);
DO $$ DECLARE p jsonb; BEGIN
 p:=public.activate_academic_year('2027-2028');
 IF p->>'content_matches'<>'false' THEN RAISE EXCEPTION 'Source drift missed'; END IF;
 BEGIN PERFORM public.activate_academic_year('2027-2028',p->>'fingerprint'); RAISE EXCEPTION 'Drift accepted' USING ERRCODE='XX000';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'El diccionario preparado no coincide con el vigente; actualiza la preparación' THEN RAISE; END IF; END;
END $$;
RESET ROLE;
UPDATE public.words SET story=(SELECT story FROM archived_words WHERE id=words.id) WHERE id='00000000-0000-4000-8000-000000000101';
SET ROLE authenticated;
DO $$ DECLARE p jsonb; a jsonb; BEGIN
 p:=public.activate_academic_year('2027-2028');
 IF p->>'content_matches'<>'true' OR p->>'activated'<>'false' THEN RAISE EXCEPTION 'Bad activation preview'; END IF;
 BEGIN PERFORM public.activate_academic_year('2027-2028','stale'); RAISE EXCEPTION 'Stale activated' USING ERRCODE='XX000';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Los diccionarios han cambiado; repite la vista previa' THEN RAISE; END IF; END;
 a:=public.activate_academic_year('2027-2028',p->>'fingerprint');
 IF a->>'activated'<>'true' THEN RAISE EXCEPTION 'Not activated'; END IF;
END $$;
RESET ROLE;
DO $$ DECLARE old_c uuid:='00000000-0000-4000-8000-000000000001'; new_c uuid; new_b uuid; new_w uuid; new_card uuid; sid uuid:=gen_random_uuid(); b2 uuid:=gen_random_uuid(); BEGIN
 IF (SELECT status FROM public.academic_years WHERE academic_year='2026-2027')<>'archived' OR (SELECT status FROM public.academic_years WHERE academic_year='2027-2028')<>'current' THEN RAISE EXCEPTION 'Wrong activation state'; END IF;
 IF EXISTS(SELECT * FROM archived_words EXCEPT SELECT * FROM public.words) OR EXISTS(SELECT * FROM archived_cards EXCEPT SELECT * FROM public.course_words) OR EXISTS(SELECT * FROM archived_students EXCEPT SELECT * FROM public.students) OR EXISTS(SELECT * FROM archived_votes EXCEPT SELECT * FROM public.votes) OR EXISTS(SELECT * FROM archived_calendar EXCEPT SELECT * FROM public.teacher_lective_calendars) THEN RAISE EXCEPTION 'Archive changed'; END IF;
 BEGIN UPDATE public.words SET term='bad' WHERE id='00000000-0000-4000-8000-000000000101'; RAISE EXCEPTION 'Archive word changed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN UPDATE public.course_words SET explained=false WHERE course_id=old_c; RAISE EXCEPTION 'Archive card changed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN UPDATE public.students SET auth_user_id=NULL WHERE course_id=old_c; RAISE EXCEPTION 'Archive student changed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN UPDATE public.votes SET rating=1; RAISE EXCEPTION 'Archive vote changed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN UPDATE public.teacher_lective_calendars SET end_date='2027-07-01' WHERE academic_year='2026-2027'; RAISE EXCEPTION 'Archive calendar changed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN INSERT INTO public.course_word_topics VALUES(old_c,'00000000-0000-4000-8000-000000000201','Arte y arquitectura'); RAISE EXCEPTION 'Archive topic changed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN INSERT INTO public.word_proposals(course_id,term) VALUES(old_c,'bad'); RAISE EXCEPTION 'Archive proposal added'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 SELECT course_id INTO new_c FROM public.academic_year_courses WHERE academic_year='2027-2028' AND subject='lat1';
 SELECT course_id INTO new_b FROM public.academic_year_courses WHERE academic_year='2027-2028' AND subject='lat4';
 INSERT INTO public.students(id,course_id,student_group,auth_user_id) VALUES(sid,new_c,'course',sid),(b2,new_b,'bachillerato_2',b2);
 SELECT id,word_id INTO new_card,new_w FROM public.course_words WHERE course_id=new_c LIMIT 1;
 UPDATE public.course_words SET explained=true,explained_at=now() WHERE id=new_card;
 UPDATE public.words SET term='Nueva edición' WHERE id=new_w;
 INSERT INTO public.votes(student_id,course_word_id,rating) VALUES(sid,new_card,4),(b2,new_card,5);
 BEGIN INSERT INTO public.votes(student_id,course_word_id,rating) VALUES('00000000-0000-4000-8000-000000000011',new_card,5); RAISE EXCEPTION 'Old student voted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 PERFORM public.record_site_visit(old_c); PERFORM public.record_site_visit(new_c);
 IF (SELECT total_visits FROM public.site_visit_counters WHERE course_id=old_c)<>17 OR (SELECT total_visits FROM public.site_visit_counters WHERE course_id=new_c)<>1 THEN RAISE EXCEPTION 'Visit counters mixed'; END IF;
 IF EXISTS(SELECT * FROM archived_words EXCEPT SELECT * FROM public.words) THEN RAISE EXCEPTION 'Edit affected archive'; END IF;
END $$;
SELECT 'Activation, archived data protection, annual isolation and visits: OK' AS result;
