-- CANDIDATA. Primera fase: registro académico y preparación no destructiva.
-- No activar ni desplegar sin las protecciones de archivo y cliente multianual.
BEGIN;
CREATE TABLE public.academic_years (
  academic_year text PRIMARY KEY CHECK (academic_year ~ '^[0-9]{4}-[0-9]{4}$' AND right(academic_year,4)::int=left(academic_year,4)::int+1),
  status text NOT NULL CHECK(status IN ('current','prepared','archived')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX one_current_academic_year ON public.academic_years(status) WHERE status='current';
CREATE UNIQUE INDEX one_prepared_academic_year ON public.academic_years(status) WHERE status='prepared';
CREATE TABLE public.academic_year_courses (
  academic_year text NOT NULL REFERENCES public.academic_years(academic_year),
  subject text NOT NULL CHECK(subject IN ('lat1','lat4')),
  course_id uuid NOT NULL UNIQUE REFERENCES public.courses(id),
  PRIMARY KEY(academic_year,subject)
);
ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_year_courses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.academic_years,public.academic_year_courses FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.academic_years,public.academic_year_courses TO anon,authenticated;
CREATE POLICY academic_years_public ON public.academic_years FOR SELECT TO anon,authenticated USING(status IN ('current','archived'));
CREATE POLICY academic_years_teacher ON public.academic_years FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.teacher_admins WHERE auth_user_id=(SELECT auth.uid())));
CREATE POLICY academic_courses_visible ON public.academic_year_courses FOR SELECT TO anon,authenticated USING(EXISTS(SELECT 1 FROM public.academic_years y WHERE y.academic_year=academic_year_courses.academic_year));
-- Deliberately do not repurpose courses.is_active or mutate legacy rows.
INSERT INTO public.academic_years(academic_year,status) VALUES('2026-2027','current');
INSERT INTO public.academic_year_courses(academic_year,subject,course_id)
SELECT '2026-2027', CASE name WHEN '2026-2027 · 1.º de Bachillerato' THEN 'lat1' ELSE 'lat4' END,id
FROM public.courses WHERE name IN ('2026-2027 · 1.º de Bachillerato','2026-2027 · 4.º ESO');
DO $guard$ BEGIN
  IF (SELECT count(*) FROM public.academic_year_courses WHERE academic_year='2026-2027')<>2 THEN
    RAISE EXCEPTION 'No se pudieron identificar los dos cursos originales';
  END IF;
END $guard$;

CREATE SCHEMA academic_year_private;
REVOKE ALL ON SCHEMA academic_year_private FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA academic_year_private TO authenticated;

CREATE FUNCTION academic_year_private.prepare_year(p_year text,p_expected text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET lock_timeout='3s' AS $fn$
DECLARE
  source_year text; fingerprint text; report jsonb; src record; old record;
  dst uuid; new_word uuid; new_card uuid; mapping jsonb; copied integer:=0;
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT EXISTS(SELECT 1 FROM public.teacher_admins WHERE auth_user_id=(SELECT auth.uid())) THEN
    RAISE EXCEPTION 'Acceso reservado al profesor' USING ERRCODE='42501';
  END IF;
  PERFORM pg_advisory_xact_lock(724835092);
  SELECT academic_year INTO STRICT source_year FROM public.academic_years WHERE status='current';
  IF p_year IS DISTINCT FROM ((left(source_year,4)::int+1)::text||'-'||(left(source_year,4)::int+2)::text) THEN
    RAISE EXCEPTION 'Solo se puede preparar el curso inmediatamente siguiente';
  END IF;
  IF EXISTS(SELECT 1 FROM public.academic_years WHERE status='prepared' OR academic_year=p_year) THEN
    RAISE EXCEPTION 'Ya existe un curso preparado; no se duplicará';
  END IF;
  IF (SELECT count(*) FROM public.academic_year_courses WHERE academic_year=source_year)<>2 THEN
    RAISE EXCEPTION 'El curso de origen no contiene las dos asignaturas';
  END IF;
  -- Freeze source content only for the short, explicit commit operation.
  IF p_expected IS NOT NULL THEN
    LOCK TABLE public.courses,public.words,public.course_words,public.course_word_topics,public.course_word_relations IN SHARE ROW EXCLUSIVE MODE;
  END IF;
  WITH source AS (
    SELECT m.subject,m.course_id FROM public.academic_year_courses m WHERE m.academic_year=source_year
  ), summary AS (
    SELECT s.subject,s.course_id,
      (SELECT count(*) FROM public.course_words cw WHERE cw.course_id=s.course_id) AS words,
      (SELECT count(*) FROM public.course_word_topics t WHERE t.course_id=s.course_id) AS topics,
      (SELECT count(*) FROM public.course_word_relations r WHERE r.course_id=s.course_id) AS relations,
      (SELECT coalesce(string_agg(md5(to_jsonb(cw)::text||to_jsonb(w)::text),',' ORDER BY cw.id),'') FROM public.course_words cw JOIN public.words w ON w.id=cw.word_id WHERE cw.course_id=s.course_id) AS word_signature,
      (SELECT coalesce(string_agg(md5(to_jsonb(t)::text),',' ORDER BY t.course_word_id,t.topic),'') FROM public.course_word_topics t WHERE t.course_id=s.course_id) AS topic_signature,
      (SELECT coalesce(string_agg(md5(to_jsonb(r)::text),',' ORDER BY r.left_id,r.right_id),'') FROM public.course_word_relations r WHERE r.course_id=s.course_id) AS relation_signature
    FROM source s
  )
  SELECT md5(jsonb_agg(to_jsonb(summary) ORDER BY subject)::text),
         jsonb_agg(jsonb_build_object('subject',subject,'words',words,'topics',topics,'relations',relations) ORDER BY subject)
  INTO fingerprint,report FROM summary;
  IF p_expected IS NULL THEN
    RETURN jsonb_build_object('prepared',false,'source_year',source_year,'academic_year',p_year,'fingerprint',fingerprint,'courses',report);
  END IF;
  IF p_expected IS DISTINCT FROM fingerprint THEN
    RAISE EXCEPTION 'El diccionario ha cambiado; repite la vista previa';
  END IF;
  INSERT INTO public.academic_years(academic_year,status) VALUES(p_year,'prepared');
  FOR src IN SELECT subject,course_id FROM public.academic_year_courses WHERE academic_year=source_year ORDER BY subject LOOP
    dst:=gen_random_uuid(); mapping:='{}'::jsonb;
    INSERT INTO public.courses(id,name,is_active) VALUES(dst,p_year||CASE src.subject WHEN 'lat1' THEN ' · 1.º de Bachillerato' ELSE ' · 4.º ESO' END,false);
    INSERT INTO public.academic_year_courses(academic_year,subject,course_id) VALUES(p_year,src.subject,dst);
    FOR old IN SELECT cw.id AS card_id,w.term,w.origin,w.definition,w.story,w.photo_data,w.created_at
      FROM public.course_words cw JOIN public.words w ON w.id=cw.word_id WHERE cw.course_id=src.course_id ORDER BY cw.id LOOP
      new_word:=gen_random_uuid(); new_card:=gen_random_uuid();
      INSERT INTO public.words(id,term,origin,definition,story,photo_data,created_at)
      VALUES(new_word,old.term,old.origin,old.definition,old.story,old.photo_data,old.created_at);
      INSERT INTO public.course_words(id,course_id,word_id,explained,explained_at) VALUES(new_card,dst,new_word,false,NULL);
      mapping:=mapping||jsonb_build_object(old.card_id::text,new_card);
      copied:=copied+1;
    END LOOP;
    INSERT INTO public.course_word_topics(course_id,course_word_id,topic)
      SELECT dst,(mapping->>t.course_word_id::text)::uuid,t.topic FROM public.course_word_topics t WHERE t.course_id=src.course_id;
    INSERT INTO public.course_word_relations(course_id,left_id,right_id)
      SELECT dst,least((mapping->>r.left_id::text)::uuid,(mapping->>r.right_id::text)::uuid),
        greatest((mapping->>r.left_id::text)::uuid,(mapping->>r.right_id::text)::uuid)
      FROM public.course_word_relations r WHERE r.course_id=src.course_id;
  END LOOP;
  RETURN jsonb_build_object('prepared',true,'source_year',source_year,'academic_year',p_year,'fingerprint',fingerprint,'courses',report,'copied',copied);
END
$fn$;
REVOKE ALL ON FUNCTION academic_year_private.prepare_year(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION academic_year_private.prepare_year(text,text) TO authenticated;
CREATE FUNCTION public.prepare_academic_year(p_year text,p_expected text DEFAULT NULL)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$
  SELECT academic_year_private.prepare_year(p_year,p_expected);
$fn$;
REVOKE ALL ON FUNCTION public.prepare_academic_year(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_academic_year(text,text) TO authenticated;
COMMIT;
