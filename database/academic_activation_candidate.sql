-- CANDIDATA: no aplicar sin cliente multianual y pruebas completas.
BEGIN;
-- Every mutation of an academic record takes a shared row lock on the year.
-- Activation serializes with these writes and either commits in full or fails.
CREATE FUNCTION academic_year_private.assert_course_writable(p_course uuid,p_current_only boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE st text;
BEGIN
  SELECT y.status INTO st FROM public.academic_year_courses m JOIN public.academic_years y USING(academic_year)
    WHERE m.course_id=p_course FOR SHARE OF y;
  IF NOT FOUND OR st='archived' OR (p_current_only AND st<>'current') THEN
    RAISE EXCEPTION 'Curso no vigente o archivado: operación no permitida' USING ERRCODE='42501';
  END IF;
END
$fn$;
REVOKE ALL ON FUNCTION academic_year_private.assert_course_writable(uuid,boolean) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION academic_year_private.guard_course_record()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE current_only boolean:=TG_TABLE_NAME IN ('students','word_proposals','site_visit_counters');
BEGIN
  IF TG_OP<>'INSERT' THEN
    PERFORM academic_year_private.assert_course_writable(OLD.course_id,current_only);
  END IF;
  IF TG_OP<>'DELETE' THEN
    PERFORM academic_year_private.assert_course_writable(NEW.course_id,current_only);
    IF TG_OP='UPDATE' AND NEW.course_id IS DISTINCT FROM OLD.course_id THEN
      RAISE EXCEPTION 'No se permite trasladar registros entre cursos' USING ERRCODE='42501';
    END IF;
    IF TG_TABLE_NAME='course_words' THEN
      IF NEW.explained IS TRUE THEN PERFORM academic_year_private.assert_course_writable(NEW.course_id,true); END IF;
    END IF;
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION academic_year_private.guard_course_record() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER academic_guard_cards BEFORE INSERT OR UPDATE OR DELETE ON public.course_words FOR EACH ROW EXECUTE FUNCTION academic_year_private.guard_course_record();
CREATE TRIGGER academic_guard_topics BEFORE INSERT OR UPDATE OR DELETE ON public.course_word_topics FOR EACH ROW EXECUTE FUNCTION academic_year_private.guard_course_record();
CREATE TRIGGER academic_guard_relations BEFORE INSERT OR UPDATE OR DELETE ON public.course_word_relations FOR EACH ROW EXECUTE FUNCTION academic_year_private.guard_course_record();
CREATE TRIGGER academic_guard_students BEFORE INSERT OR UPDATE OR DELETE ON public.students FOR EACH ROW EXECUTE FUNCTION academic_year_private.guard_course_record();
CREATE TRIGGER academic_guard_proposals BEFORE INSERT OR UPDATE OR DELETE ON public.word_proposals FOR EACH ROW EXECUTE FUNCTION academic_year_private.guard_course_record();
CREATE TRIGGER academic_guard_visits BEFORE INSERT OR UPDATE OR DELETE ON public.site_visit_counters FOR EACH ROW EXECUTE FUNCTION academic_year_private.guard_course_record();

CREATE FUNCTION academic_year_private.guard_word()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE cid uuid;
BEGIN
  FOR cid IN SELECT course_id FROM public.course_words WHERE word_id=OLD.id ORDER BY course_id LOOP
    PERFORM academic_year_private.assert_course_writable(cid,false);
  END LOOP;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  IF NEW.id IS DISTINCT FROM OLD.id THEN RAISE EXCEPTION 'Identificador inmutable' USING ERRCODE='42501'; END IF;
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION academic_year_private.guard_word() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER academic_guard_words BEFORE UPDATE OR DELETE ON public.words FOR EACH ROW EXECUTE FUNCTION academic_year_private.guard_word();

CREATE FUNCTION academic_year_private.guard_vote()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE card uuid; sid uuid; cid uuid; student_course uuid; student_group_name text; published boolean;
BEGIN
  IF TG_OP<>'INSERT' THEN
    SELECT course_id INTO STRICT cid FROM public.course_words WHERE id=OLD.course_word_id;
    PERFORM academic_year_private.assert_course_writable(cid,true);
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  IF TG_OP='UPDATE' AND (NEW.course_word_id IS DISTINCT FROM OLD.course_word_id OR NEW.student_id IS DISTINCT FROM OLD.student_id OR NEW.id IS DISTINCT FROM OLD.id) THEN
    RAISE EXCEPTION 'Identidad del voto inmutable' USING ERRCODE='42501';
  END IF;
  SELECT course_id,explained INTO STRICT cid,published FROM public.course_words WHERE id=NEW.course_word_id;
  PERFORM academic_year_private.assert_course_writable(cid,true);
  SELECT course_id,student_group INTO STRICT student_course,student_group_name FROM public.students WHERE id=NEW.student_id;
  IF NOT published OR NOT (
     (student_group_name='course' AND student_course=cid) OR
     (student_group_name='bachillerato_2' AND EXISTS(
       SELECT 1 FROM public.academic_year_courses a JOIN public.academic_year_courses b USING(academic_year)
       WHERE a.course_id=student_course AND b.course_id=cid))
  ) THEN RAISE EXCEPTION 'Voto no permitido en este curso' USING ERRCODE='42501'; END IF;
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION academic_year_private.guard_vote() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER academic_guard_votes BEFORE INSERT OR UPDATE OR DELETE ON public.votes FOR EACH ROW EXECUTE FUNCTION academic_year_private.guard_vote();

CREATE FUNCTION academic_year_private.guard_calendar()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE st text; yr text;
BEGIN
  IF TG_OP='UPDATE' AND NEW.academic_year IS DISTINCT FROM OLD.academic_year THEN RAISE EXCEPTION 'Año de calendario inmutable' USING ERRCODE='42501'; END IF;
  yr:=CASE WHEN TG_OP='DELETE' THEN OLD.academic_year ELSE NEW.academic_year END;
  SELECT status INTO st FROM public.academic_years WHERE academic_year=yr FOR SHARE;
  IF st IS DISTINCT FROM 'current' THEN RAISE EXCEPTION 'Calendario no vigente' USING ERRCODE='42501'; END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END
$fn$;
REVOKE ALL ON FUNCTION academic_year_private.guard_calendar() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER academic_guard_calendars BEFORE INSERT OR UPDATE OR DELETE ON public.teacher_lective_calendars FOR EACH ROW EXECUTE FUNCTION academic_year_private.guard_calendar();

-- Replace the legacy UUID-specific policies. Existing restrictive explained
-- policies stay in place, and the trigger enforces the same rule for all writers.
DROP POLICY IF EXISTS "Students can insert votes for their course" ON public.votes;
DROP POLICY IF EXISTS "Students can update their own votes" ON public.votes;
DROP POLICY IF EXISTS "Teachers can read votes" ON public.votes;
CREATE POLICY "Students can insert votes for their course" ON public.votes FOR INSERT TO authenticated WITH CHECK (
  EXISTS(SELECT 1 FROM public.students s JOIN public.course_words cw ON cw.id=votes.course_word_id
    JOIN public.academic_year_courses m ON m.course_id=cw.course_id
    JOIN public.academic_years y ON y.academic_year=m.academic_year
    JOIN public.academic_year_courses own ON own.course_id=s.course_id
    WHERE s.id=votes.student_id AND s.auth_user_id=(SELECT auth.uid()) AND cw.explained AND y.status='current'
    AND ((s.student_group='course' AND s.course_id=cw.course_id) OR (s.student_group='bachillerato_2' AND own.academic_year=m.academic_year)))
);
CREATE POLICY "Students can update their own votes" ON public.votes FOR UPDATE TO authenticated
USING (EXISTS(SELECT 1 FROM public.students s WHERE s.id=votes.student_id AND s.auth_user_id=(SELECT auth.uid())))
WITH CHECK (
  EXISTS(SELECT 1 FROM public.students s JOIN public.course_words cw ON cw.id=votes.course_word_id
    JOIN public.academic_year_courses m ON m.course_id=cw.course_id
    JOIN public.academic_years y ON y.academic_year=m.academic_year
    JOIN public.academic_year_courses own ON own.course_id=s.course_id
    WHERE s.id=votes.student_id AND s.auth_user_id=(SELECT auth.uid()) AND cw.explained AND y.status='current'
    AND ((s.student_group='course' AND s.course_id=cw.course_id) OR (s.student_group='bachillerato_2' AND own.academic_year=m.academic_year)))
);
CREATE POLICY "Teachers can read votes" ON public.votes FOR SELECT TO authenticated
USING (EXISTS(SELECT 1 FROM public.teacher_admins ta WHERE ta.auth_user_id=(SELECT auth.uid())));

-- Compare content independent of the regenerated UUIDs and publication state.
-- Metadata is compared by the content of both endpoints (including multiplicity).
CREATE FUNCTION academic_year_private.content_signature(p_year text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fn$
WITH cards AS (
 SELECT m.subject,cw.id,md5(jsonb_build_array(w.term,w.origin,w.definition,w.story,w.photo_data,w.created_at)::text) AS sig
 FROM public.academic_year_courses m JOIN public.course_words cw ON cw.course_id=m.course_id
 JOIN public.words w ON w.id=cw.word_id WHERE m.academic_year=p_year
), items AS (
 SELECT jsonb_build_array('card',subject,sig) AS item FROM cards
 UNION ALL SELECT jsonb_build_array('topic',c.subject,c.sig,t.topic) FROM cards c JOIN public.course_word_topics t ON t.course_word_id=c.id
 UNION ALL SELECT jsonb_build_array('relation',l.subject,least(l.sig,r.sig),greatest(l.sig,r.sig))
 FROM public.course_word_relations rel JOIN cards l ON l.id=rel.left_id JOIN cards r ON r.id=rel.right_id
)
SELECT md5(coalesce(string_agg(item::text,',' ORDER BY item::text),'') ) FROM items;
$fn$;
REVOKE ALL ON FUNCTION academic_year_private.content_signature(text) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION academic_year_private.activate_year(p_year text,p_expected text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET lock_timeout='3s' AS $fn$
DECLARE source_year text; fingerprint text; report jsonb; source_sig text; next_sig text;
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT EXISTS(SELECT 1 FROM public.teacher_admins WHERE auth_user_id=(SELECT auth.uid())) THEN
    RAISE EXCEPTION 'Acceso reservado al profesor' USING ERRCODE='42501';
  END IF;
  PERFORM pg_advisory_xact_lock(724835092);
  SELECT academic_year INTO STRICT source_year FROM public.academic_years WHERE status='current';
  IF NOT EXISTS(SELECT 1 FROM public.academic_years WHERE academic_year=p_year AND status='prepared') THEN
    RAISE EXCEPTION 'No existe ese curso preparado';
  END IF;
  IF p_expected IS NOT NULL THEN
    LOCK TABLE public.courses,public.words,public.course_words,public.course_word_topics,public.course_word_relations,
      public.students,public.votes,public.word_proposals,public.teacher_lective_calendars,public.site_visit_counters IN SHARE ROW EXCLUSIVE MODE;
  END IF;
  IF (SELECT count(*) FROM public.academic_year_courses WHERE academic_year=p_year)<>2 THEN RAISE EXCEPTION 'Faltan asignaturas'; END IF;
  IF EXISTS(SELECT 1 FROM public.course_words cw JOIN public.academic_year_courses m ON m.course_id=cw.course_id WHERE m.academic_year=p_year AND (cw.explained OR cw.explained_at IS NOT NULL)) THEN RAISE EXCEPTION 'El curso preparado contiene publicaciones'; END IF;
  source_sig:=academic_year_private.content_signature(source_year);
  next_sig:=academic_year_private.content_signature(p_year);
  fingerprint:=md5(jsonb_build_array(source_year,p_year,source_sig,next_sig)::text);
  SELECT jsonb_agg(jsonb_build_object('subject',m.subject,'words',(SELECT count(*) FROM public.course_words cw WHERE cw.course_id=m.course_id)) ORDER BY m.subject)
    INTO report FROM public.academic_year_courses m WHERE m.academic_year=p_year;
  IF p_expected IS NULL THEN
    RETURN jsonb_build_object('activated',false,'source_year',source_year,'academic_year',p_year,'fingerprint',fingerprint,'content_matches',source_sig=next_sig,'courses',report);
  END IF;
  IF p_expected IS DISTINCT FROM fingerprint THEN RAISE EXCEPTION 'Los diccionarios han cambiado; repite la vista previa'; END IF;
  IF source_sig IS DISTINCT FROM next_sig THEN RAISE EXCEPTION 'El diccionario preparado no coincide con el vigente; actualiza la preparación'; END IF;
  UPDATE public.academic_years SET status='archived' WHERE academic_year=source_year;
  UPDATE public.academic_years SET status='current' WHERE academic_year=p_year;
  INSERT INTO public.site_visit_counters(course_id,total_visits)
    SELECT course_id,0 FROM public.academic_year_courses WHERE academic_year=p_year ON CONFLICT(course_id) DO NOTHING;
  RETURN jsonb_build_object('activated',true,'source_year',source_year,'academic_year',p_year,'courses',report);
END
$fn$;
REVOKE ALL ON FUNCTION academic_year_private.activate_year(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION academic_year_private.activate_year(text,text) TO authenticated;
CREATE FUNCTION public.activate_academic_year(p_year text,p_expected text DEFAULT NULL)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$
 SELECT academic_year_private.activate_year(p_year,p_expected);
$fn$;
REVOKE ALL ON FUNCTION public.activate_academic_year(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.activate_academic_year(text,text) TO authenticated;

-- Retain the existing public RPC signature and rolling-window cap.
-- Old cached clients may request a visit for an archived year: ignore it.
CREATE OR REPLACE FUNCTION public.record_site_visit(p_course_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE recent timestamptz[]; existing timestamptz[]; tnow timestamptz; st text;
BEGIN
  SELECT y.status INTO st FROM public.academic_year_courses m JOIN public.academic_years y USING(academic_year)
    WHERE m.course_id=p_course_id FOR SHARE OF y;
  IF st IS DISTINCT FROM 'current' THEN RETURN; END IF;
  INSERT INTO app_private.site_visit_rate_limits(course_id) VALUES(p_course_id) ON CONFLICT(course_id) DO NOTHING;
  SELECT accepted_at INTO existing FROM app_private.site_visit_rate_limits WHERE course_id=p_course_id FOR UPDATE;
  tnow:=clock_timestamp();
  SELECT coalesce(array_agg(t.accepted_time ORDER BY t.accepted_time),'{}'::timestamptz[]) INTO recent
    FROM unnest(existing) AS t(accepted_time) WHERE t.accepted_time>tnow-interval '10 minutes';
  IF cardinality(recent)>=60 THEN RETURN; END IF;
  UPDATE app_private.site_visit_rate_limits SET accepted_at=array_append(recent,tnow) WHERE course_id=p_course_id;
  UPDATE public.site_visit_counters SET total_visits=total_visits+1 WHERE course_id=p_course_id;
END
$fn$;
REVOKE ALL ON FUNCTION public.record_site_visit(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_site_visit(uuid) TO anon,authenticated,service_role;
COMMIT;
