-- CANDIDATA: NO ejecutar en producción hasta validar recuperación y RLS.
-- Nuevas tablas independientes. No altera ni rellena ninguna tabla preexistente.
BEGIN;
CREATE TABLE public.course_word_topics (
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  course_word_id uuid NOT NULL REFERENCES public.course_words(id) ON DELETE CASCADE,
  topic text NOT NULL CHECK (topic IN ('Mitología','Historia','Literatura','Filosofía','Religión','Política y sociedad','Lengua y retórica','Medicina','Biología y zoología','Ciencia y técnica','Arte y arquitectura','Geografía','Derecho','Vida cotidiana','Otras')),
  PRIMARY KEY(course_id,course_word_id,topic)
);
CREATE TABLE public.course_word_relations (
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  left_id uuid NOT NULL REFERENCES public.course_words(id) ON DELETE CASCADE,
  right_id uuid NOT NULL REFERENCES public.course_words(id) ON DELETE CASCADE,
  CHECK(left_id < right_id),
  PRIMARY KEY(course_id,left_id,right_id)
);
CREATE INDEX course_word_topics_word_idx ON public.course_word_topics(course_word_id);
CREATE INDEX course_word_relations_left_idx ON public.course_word_relations(left_id);
CREATE INDEX course_word_relations_right_idx ON public.course_word_relations(right_id);
ALTER TABLE public.course_word_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_word_relations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.course_word_topics,public.course_word_relations FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.course_word_topics,public.course_word_relations TO anon,authenticated;
GRANT INSERT,DELETE ON public.course_word_topics,public.course_word_relations TO authenticated;
CREATE POLICY topics_read_published ON public.course_word_topics FOR SELECT TO anon,authenticated USING (
  EXISTS (SELECT 1 FROM public.course_words cw WHERE cw.id=course_word_id AND cw.course_id=course_word_topics.course_id AND cw.explained IS TRUE)
);
CREATE POLICY topics_read_teacher ON public.course_word_topics FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.teacher_admins ta WHERE ta.auth_user_id=(SELECT auth.uid()))
  AND EXISTS (SELECT 1 FROM public.course_words cw WHERE cw.id=course_word_id AND cw.course_id=course_word_topics.course_id)
);
CREATE POLICY topics_insert ON public.course_word_topics FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM public.teacher_admins ta WHERE ta.auth_user_id=(SELECT auth.uid()))
  AND EXISTS (SELECT 1 FROM public.course_words cw WHERE cw.id=course_word_id AND cw.course_id=course_word_topics.course_id)
);
CREATE POLICY topics_delete ON public.course_word_topics FOR DELETE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.teacher_admins ta WHERE ta.auth_user_id=(SELECT auth.uid()))
);
CREATE POLICY relations_read_published ON public.course_word_relations FOR SELECT TO anon,authenticated USING (
  EXISTS (SELECT 1 FROM public.course_words cw WHERE cw.id=left_id AND cw.course_id=course_word_relations.course_id AND cw.explained IS TRUE)
  AND EXISTS (SELECT 1 FROM public.course_words cw WHERE cw.id=right_id AND cw.course_id=course_word_relations.course_id AND cw.explained IS TRUE)
);
CREATE POLICY relations_read_teacher ON public.course_word_relations FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.teacher_admins ta WHERE ta.auth_user_id=(SELECT auth.uid()))
  AND EXISTS (SELECT 1 FROM public.course_words cw WHERE cw.id=left_id AND cw.course_id=course_word_relations.course_id)
  AND EXISTS (SELECT 1 FROM public.course_words cw WHERE cw.id=right_id AND cw.course_id=course_word_relations.course_id)
);
CREATE POLICY relations_insert ON public.course_word_relations FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM public.teacher_admins ta WHERE ta.auth_user_id=(SELECT auth.uid()))
  AND EXISTS (SELECT 1 FROM public.course_words cw WHERE cw.id=left_id AND cw.course_id=course_word_relations.course_id)
  AND EXISTS (SELECT 1 FROM public.course_words cw WHERE cw.id=right_id AND cw.course_id=course_word_relations.course_id)
);
CREATE POLICY relations_delete ON public.course_word_relations FOR DELETE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.teacher_admins ta WHERE ta.auth_user_id=(SELECT auth.uid()))
);
COMMIT;
