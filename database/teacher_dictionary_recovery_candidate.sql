-- CANDIDATA: NO aplicar en producción sin copia integral y pruebas de recuperación.
-- Restaura únicamente fichas ausentes. Nunca modifica ni borra palabras o votos.
BEGIN;
CREATE SCHEMA IF NOT EXISTS palabra_recovery_private;
REVOKE ALL ON SCHEMA palabra_recovery_private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA palabra_recovery_private TO authenticated;

CREATE OR REPLACE FUNCTION palabra_recovery_private.restore_missing(
  p_course_id uuid, p_rows jsonb, p_commit boolean
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' SET lock_timeout = '3s'
AS $fn$
DECLARE
  item jsonb; w jsonb; cid uuid; wid uuid; pub boolean; published timestamptz;
  created timestamptz; previous public.words%ROWTYPE; k text; term_key text;
  ids uuid[] := ARRAY[]::uuid[]; word_ids uuid[] := ARRAY[]::uuid[];
  terms text[] := ARRAY[]::text[]; n integer := 0; new_words integer := 0;
  published_count integer := 0; missing_created integer := 0; photo bytea;
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.teacher_admins ta WHERE ta.auth_user_id=(SELECT auth.uid())
  ) THEN RAISE EXCEPTION 'Acceso reservado al profesor' USING ERRCODE='42501'; END IF;
  IF p_course_id IS NULL OR p_commit IS NULL OR jsonb_typeof(p_rows) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Solicitud de restauración inválida';
  END IF;
  IF jsonb_array_length(p_rows) NOT BETWEEN 1 AND 10 OR octet_length(p_rows::text)>2000000 THEN
    RAISE EXCEPTION 'Se admiten de una a diez fichas por operación, hasta 2 MB';
  END IF;
  -- Same lock as the normal editor; prevents concurrent teacher creation in this course.
  PERFORM 1 FROM public.courses c WHERE c.id=p_course_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Curso no disponible'; END IF;

  FOR item IN SELECT value FROM jsonb_array_elements(p_rows) LOOP
    w:=item->'words';
    IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR jsonb_typeof(w) IS DISTINCT FROM 'object'
      OR jsonb_typeof(item->'id') IS DISTINCT FROM 'string'
      OR jsonb_typeof(item->'course_id') IS DISTINCT FROM 'string'
      OR jsonb_typeof(w->'id') IS DISTINCT FROM 'string'
      OR jsonb_typeof(w->'term') IS DISTINCT FROM 'string'
      OR jsonb_typeof(item->'explained') IS DISTINCT FROM 'boolean'
      OR NOT item ? 'explained_at' OR jsonb_typeof(item->'explained_at') NOT IN ('string','null')
      OR (item->>'course_id')::uuid IS DISTINCT FROM p_course_id THEN
      RAISE EXCEPTION 'Ficha inválida o perteneciente a otro curso';
    END IF;
    FOREACH k IN ARRAY ARRAY['origin','definition','story','photo_data'] LOOP
      IF NOT w ? k OR jsonb_typeof(w->k) NOT IN ('string','null') THEN RAISE EXCEPTION 'Campos de ficha incompletos'; END IF;
    END LOOP;
    IF w ? 'created_at' AND jsonb_typeof(w->'created_at') NOT IN ('string','null') THEN
      RAISE EXCEPTION 'Fecha de creación inválida';
    END IF;
    cid:=(item->>'id')::uuid; wid:=(w->>'id')::uuid; pub:=(item->>'explained')::boolean;
    published:=(item->>'explained_at')::timestamptz;
    created:=(w->>'created_at')::timestamptz;
    IF (published IS NOT NULL AND NOT isfinite(published)) OR (created IS NOT NULL AND NOT isfinite(created)) THEN
      RAISE EXCEPTION 'Fecha inválida';
    END IF;
    term_key:=lower(btrim(normalize(w->>'term',NFC)));
    IF char_length(btrim(w->>'term')) NOT BETWEEN 1 AND 160 OR char_length(w->>'term')>160
      OR coalesce(char_length(w->>'origin'),0)>4000 OR coalesce(char_length(w->>'definition'),0)>4000
      OR coalesce(char_length(w->>'story'),0)>12000 THEN RAISE EXCEPTION 'Longitud de ficha no válida'; END IF;
    IF cid=ANY(ids) OR wid=ANY(word_ids) OR term_key=ANY(terms) THEN
      RAISE EXCEPTION 'Identificadores o títulos duplicados en el lote';
    END IF;
    ids:=array_append(ids,cid); word_ids:=array_append(word_ids,wid); terms:=array_append(terms,term_key);
    IF w->>'photo_data' IS NOT NULL THEN
      IF char_length(w->>'photo_data')>160000 OR (w->>'photo_data') !~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]*={0,2}$' THEN
        RAISE EXCEPTION 'Fotografía incompatible';
      END IF;
      photo:=decode(split_part(w->>'photo_data',',',2),'base64');
      IF octet_length(photo)<4 OR substring(photo FROM 1 FOR 3)<>decode('ffd8ff','hex')
        OR substring(photo FROM octet_length(photo)-1 FOR 2)<>decode('ffd9','hex') THEN RAISE EXCEPTION 'Fotografía JPEG inválida'; END IF;
    END IF;

    IF EXISTS (SELECT 1 FROM public.course_words cw WHERE cw.id=cid) THEN
      RAISE EXCEPTION 'La ficha ya existe: vuelve a comparar la copia';
    END IF;
    IF EXISTS (SELECT 1 FROM public.course_words cw JOIN public.words ow ON ow.id=cw.word_id
      WHERE cw.course_id=p_course_id AND (cw.word_id=wid OR lower(btrim(normalize(ow.term,NFC)))=term_key)) THEN
      RAISE EXCEPTION 'Conflicto de identidad o título en el curso';
    END IF;
    SELECT * INTO previous FROM public.words ow WHERE ow.id=wid FOR UPDATE;
    IF FOUND THEN
      IF previous.term IS DISTINCT FROM w->>'term' OR previous.origin IS DISTINCT FROM w->>'origin'
        OR previous.definition IS DISTINCT FROM w->>'definition' OR previous.story IS DISTINCT FROM w->>'story'
        OR previous.photo_data IS DISTINCT FROM w->>'photo_data'
        OR (created IS NOT NULL AND previous.created_at IS DISTINCT FROM created) THEN
        RAISE EXCEPTION 'El identificador de palabra corresponde a datos distintos; no se sobrescribe';
      END IF;
      -- Reuse an identical existing word without updating it.
    ELSE
      new_words:=new_words+1;
      IF created IS NULL THEN missing_created:=missing_created+1; END IF;
      IF p_commit THEN
        INSERT INTO public.words(id,term,origin,definition,story,photo_data,created_at)
          VALUES(wid,w->>'term',w->>'origin',w->>'definition',w->>'story',w->>'photo_data',coalesce(created,now()));
      END IF;
    END IF;
    IF p_commit THEN
      INSERT INTO public.course_words(id,course_id,word_id,explained,explained_at)
        VALUES(cid,p_course_id,wid,pub,published);
    END IF;
    n:=n+1; IF pub THEN published_count:=published_count+1; END IF;
  END LOOP;
  -- Existing triggers refresh rankings on INSERT; publication listeners use this revision.
  IF p_commit THEN
    INSERT INTO public.word_revisions(course_id,revision,changed_at) VALUES(p_course_id,1,now())
    ON CONFLICT(course_id) DO UPDATE SET revision=public.word_revisions.revision+1,changed_at=now();
  END IF;
  RETURN jsonb_build_object('committed',p_commit,'count',n,'new_words',new_words,
    'published',published_count,'missing_created_at',missing_created);
END;
$fn$;
REVOKE ALL ON FUNCTION palabra_recovery_private.restore_missing(uuid,jsonb,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION palabra_recovery_private.restore_missing(uuid,jsonb,boolean) TO authenticated;
CREATE OR REPLACE FUNCTION public.restore_teacher_dictionary_missing(p_course_id uuid,p_rows jsonb,p_commit boolean DEFAULT false)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $fn$
  SELECT palabra_recovery_private.restore_missing(p_course_id,p_rows,p_commit);
$fn$;
REVOKE ALL ON FUNCTION public.restore_teacher_dictionary_missing(uuid,jsonb,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.restore_teacher_dictionary_missing(uuid,jsonb,boolean) TO authenticated;
COMMIT;
