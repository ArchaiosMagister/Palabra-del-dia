-- CANDIDATA: actualizar exclusivamente una preparación intacta.
BEGIN;
CREATE TABLE academic_year_private.preparation_baseline (
  academic_year text PRIMARY KEY REFERENCES public.academic_years(academic_year) ON DELETE CASCADE,
  fingerprint text NOT NULL
);
REVOKE ALL ON academic_year_private.preparation_baseline FROM PUBLIC,anon,authenticated;
CREATE FUNCTION academic_year_private.prepared_snapshot(p_year text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fn$
WITH cards AS (
 SELECT cw.*,to_jsonb(w) AS word FROM public.academic_year_courses m JOIN public.course_words cw ON cw.course_id=m.course_id
 JOIN public.words w ON w.id=cw.word_id WHERE m.academic_year=p_year
), items AS (
 SELECT jsonb_build_array('card',to_jsonb(c)) AS item FROM cards c
 UNION ALL SELECT jsonb_build_array('topic',to_jsonb(t)) FROM public.course_word_topics t JOIN public.academic_year_courses m ON m.course_id=t.course_id WHERE m.academic_year=p_year
 UNION ALL SELECT jsonb_build_array('relation',to_jsonb(r)) FROM public.course_word_relations r JOIN public.academic_year_courses m ON m.course_id=r.course_id WHERE m.academic_year=p_year
 UNION ALL SELECT jsonb_build_array('course',to_jsonb(c),m.subject) FROM public.courses c JOIN public.academic_year_courses m ON m.course_id=c.id WHERE m.academic_year=p_year
)
SELECT md5(coalesce(string_agg(item::text,',' ORDER BY item::text),'') ) FROM items;
$fn$;
REVOKE ALL ON FUNCTION academic_year_private.prepared_snapshot(text) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION academic_year_private.prepare_tracked(p_year text,p_expected text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET lock_timeout='3s' AS $fn$
DECLARE result jsonb;
BEGIN
 result:=academic_year_private.prepare_year(p_year,p_expected);
 IF p_expected IS NOT NULL AND result->>'prepared'='true' THEN
   INSERT INTO academic_year_private.preparation_baseline(academic_year,fingerprint) VALUES(p_year,academic_year_private.prepared_snapshot(p_year));
 END IF;
 RETURN result;
END
$fn$;
REVOKE ALL ON FUNCTION academic_year_private.prepare_tracked(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION academic_year_private.prepare_tracked(text,text) TO authenticated;
REVOKE EXECUTE ON FUNCTION academic_year_private.prepare_year(text,text) FROM authenticated;
CREATE OR REPLACE FUNCTION public.prepare_academic_year(p_year text,p_expected text DEFAULT NULL)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$
 SELECT academic_year_private.prepare_tracked(p_year,p_expected);
$fn$;

CREATE FUNCTION academic_year_private.refresh_prepared(p_year text,p_expected text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET lock_timeout='3s' AS $fn$
DECLARE source_year text; source_signature text; target_signature text; baseline text; fingerprint text; allowed boolean;
 report jsonb; target_ids uuid[]; target_words uuid[]; src record; old record; dst uuid; new_word uuid; new_card uuid; mapping jsonb;
BEGIN
 IF (SELECT auth.uid()) IS NULL OR NOT EXISTS(SELECT 1 FROM public.teacher_admins WHERE auth_user_id=(SELECT auth.uid())) THEN
   RAISE EXCEPTION 'Acceso reservado al profesor' USING ERRCODE='42501';
 END IF;
 PERFORM pg_advisory_xact_lock(724835092);
 SELECT academic_year INTO STRICT source_year FROM public.academic_years WHERE status='current';
 IF NOT EXISTS(SELECT 1 FROM public.academic_years WHERE academic_year=p_year AND status='prepared') THEN RAISE EXCEPTION 'No existe ese curso preparado'; END IF;
 IF p_expected IS NOT NULL THEN
   LOCK TABLE public.courses,public.words,public.course_words,public.course_word_topics,public.course_word_relations,
     public.students,public.votes,public.word_proposals,public.teacher_lective_calendars,public.site_visit_counters IN SHARE ROW EXCLUSIVE MODE;
 END IF;
 SELECT array_agg(course_id ORDER BY subject) INTO target_ids FROM public.academic_year_courses WHERE academic_year=p_year;
 IF coalesce(cardinality(target_ids),0)<>2 THEN RAISE EXCEPTION 'Faltan asignaturas'; END IF;
 SELECT array_agg(word_id) INTO target_words FROM public.course_words WHERE course_id=ANY(target_ids);
 SELECT b.fingerprint INTO baseline FROM academic_year_private.preparation_baseline b WHERE b.academic_year=p_year;
 target_signature:=academic_year_private.prepared_snapshot(p_year);
 source_signature:=academic_year_private.content_signature(source_year);
 allowed:=baseline IS NOT NULL AND baseline=target_signature
   AND NOT EXISTS(SELECT 1 FROM public.course_words WHERE course_id=ANY(target_ids) AND (explained OR explained_at IS NOT NULL))
   AND NOT EXISTS(SELECT 1 FROM public.course_words WHERE word_id=ANY(target_words) AND NOT(course_id=ANY(target_ids)))
   AND NOT EXISTS(SELECT 1 FROM public.students WHERE course_id=ANY(target_ids))
   AND NOT EXISTS(SELECT 1 FROM public.votes v JOIN public.course_words cw ON cw.id=v.course_word_id WHERE cw.course_id=ANY(target_ids))
   AND NOT EXISTS(SELECT 1 FROM public.word_proposals WHERE course_id=ANY(target_ids))
   AND NOT EXISTS(SELECT 1 FROM public.teacher_lective_calendars WHERE academic_year=p_year)
   AND NOT EXISTS(SELECT 1 FROM public.site_visit_counters WHERE course_id=ANY(target_ids))
   AND NOT EXISTS(SELECT 1 FROM public.word_revisions WHERE course_id=ANY(target_ids));
 fingerprint:=md5(jsonb_build_array(source_year,p_year,source_signature,target_signature,baseline,allowed)::text);
 SELECT jsonb_agg(jsonb_build_object('subject',m.subject,'words',(SELECT count(*) FROM public.course_words cw WHERE cw.course_id=m.course_id),
 'topics',(SELECT count(*) FROM public.course_word_topics t WHERE t.course_id=m.course_id),'relations',(SELECT count(*) FROM public.course_word_relations r WHERE r.course_id=m.course_id)) ORDER BY m.subject)
 INTO report FROM public.academic_year_courses m WHERE m.academic_year=source_year;
 IF p_expected IS NULL THEN
   RETURN jsonb_build_object('refreshed',false,'refresh_allowed',allowed,'source_year',source_year,'academic_year',p_year,'fingerprint',fingerprint,'courses',report);
 END IF;
 IF p_expected IS DISTINCT FROM fingerprint THEN RAISE EXCEPTION 'La preparación ha cambiado; repite la vista previa'; END IF;
 IF NOT allowed THEN RAISE EXCEPTION 'La preparación contiene información propia; no se sobrescribirá'; END IF;
 -- No DELETE can target the current or archived year. A prepared copy is
 -- replaceable only when its exact recorded fingerprint is still intact.
 DELETE FROM public.course_word_relations WHERE course_id=ANY(target_ids);
 DELETE FROM public.course_word_topics WHERE course_id=ANY(target_ids);
 DELETE FROM public.course_words WHERE course_id=ANY(target_ids);
 DELETE FROM public.words WHERE id=ANY(target_words);
 FOR src IN SELECT subject,course_id FROM public.academic_year_courses WHERE academic_year=source_year ORDER BY subject LOOP
   SELECT course_id INTO STRICT dst FROM public.academic_year_courses WHERE academic_year=p_year AND subject=src.subject;
   mapping:='{}'::jsonb;
   FOR old IN SELECT cw.id AS card_id,w.term,w.origin,w.definition,w.story,w.photo_data,w.created_at
     FROM public.course_words cw JOIN public.words w ON w.id=cw.word_id WHERE cw.course_id=src.course_id ORDER BY cw.id LOOP
     new_word:=gen_random_uuid();new_card:=gen_random_uuid();
     INSERT INTO public.words(id,term,origin,definition,story,photo_data,created_at)
       VALUES(new_word,old.term,old.origin,old.definition,old.story,old.photo_data,old.created_at);
     INSERT INTO public.course_words(id,course_id,word_id,explained,explained_at) VALUES(new_card,dst,new_word,false,NULL);
     mapping:=mapping||jsonb_build_object(old.card_id::text,new_card);
   END LOOP;
   INSERT INTO public.course_word_topics(course_id,course_word_id,topic)
     SELECT dst,(mapping->>t.course_word_id::text)::uuid,t.topic FROM public.course_word_topics t WHERE t.course_id=src.course_id;
   INSERT INTO public.course_word_relations(course_id,left_id,right_id)
     SELECT dst,least((mapping->>r.left_id::text)::uuid,(mapping->>r.right_id::text)::uuid),
       greatest((mapping->>r.left_id::text)::uuid,(mapping->>r.right_id::text)::uuid)
     FROM public.course_word_relations r WHERE r.course_id=src.course_id;
 END LOOP;
 IF academic_year_private.content_signature(p_year) IS DISTINCT FROM source_signature THEN RAISE EXCEPTION 'Copia no coincide; operación revertida'; END IF;
 UPDATE academic_year_private.preparation_baseline SET fingerprint=academic_year_private.prepared_snapshot(p_year) WHERE academic_year=p_year;
 RETURN jsonb_build_object('refreshed',true,'academic_year',p_year,'source_year',source_year,'courses',report);
END
$fn$;
REVOKE ALL ON FUNCTION academic_year_private.refresh_prepared(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION academic_year_private.refresh_prepared(text,text) TO authenticated;
CREATE FUNCTION public.refresh_prepared_academic_year(p_year text,p_expected text DEFAULT NULL)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$
 SELECT academic_year_private.refresh_prepared(p_year,p_expected);
$fn$;
REVOKE ALL ON FUNCTION public.refresh_prepared_academic_year(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_prepared_academic_year(text,text) TO authenticated;
COMMIT;
