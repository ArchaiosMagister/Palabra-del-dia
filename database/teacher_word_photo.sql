-- Additive, backwards-compatible migration. Existing word visibility RLS also
-- protects the optional JPEG. Existing clients can still call manage_teacher_word.
ALTER TABLE public.words ADD COLUMN IF NOT EXISTS photo_data text;
ALTER TABLE public.words ADD CONSTRAINT words_photo_jpeg_check CHECK (
  photo_data IS NULL OR (
    char_length(photo_data) <= 160000
    AND photo_data ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]*={0,2}$'
  )
);

CREATE OR REPLACE FUNCTION public.manage_teacher_word_photo(
  p_action text, p_course_id uuid, p_course_word_id uuid,
  p_term text, p_origin text, p_definition text, p_story text, p_photo_data text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
  v_result jsonb;
  v_bytes bytea;
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.teacher_admins ta WHERE ta.auth_user_id = (SELECT auth.uid())
  ) THEN
    RAISE EXCEPTION 'Solo el profesor puede gestionar palabras';
  END IF;
  IF p_photo_data IS NOT NULL THEN
    IF char_length(p_photo_data) > 160000 OR
      p_photo_data !~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]*={0,2}$' THEN
      RAISE EXCEPTION 'Fotografía no válida o demasiado grande';
    END IF;
    v_bytes := decode(split_part(p_photo_data, ',', 2), 'base64');
    IF octet_length(v_bytes) < 4 OR substring(v_bytes FROM 1 FOR 3) <> decode('ffd8ff', 'hex')
      OR substring(v_bytes FROM octet_length(v_bytes)-1 FOR 2) <> decode('ffd9', 'hex') THEN
      RAISE EXCEPTION 'La fotografía debe ser JPEG';
    END IF;
  END IF;
  -- Reuse all existing validation, serialization, ID and revision guarantees.
  -- Both writes are part of this single transaction; errors roll back both.
  v_result := public.manage_teacher_word(p_action,p_course_id,p_course_word_id,
    p_term,p_origin,p_definition,p_story);
  UPDATE public.words SET photo_data = p_photo_data
    WHERE id = (v_result->>'word_id')::uuid;
  RETURN v_result;
END;
$function$;
REVOKE ALL ON FUNCTION public.manage_teacher_word_photo(text,uuid,uuid,text,text,text,text,text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.manage_teacher_word_photo(text,uuid,uuid,text,text,text,text,text)
  TO authenticated;
