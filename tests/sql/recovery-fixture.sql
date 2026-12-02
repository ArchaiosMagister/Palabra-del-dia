-- Test fixture: run ONLY in the disposable, empty recovery_test PostgreSQL database.
\set ON_ERROR_STOP on
DO $$ BEGIN
  IF current_database()<>'recovery_test' OR to_regclass('public.words') IS NOT NULL THEN
    RAISE EXCEPTION 'This fixture requires an empty recovery_test database';
  END IF;
END $$;
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
 SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid;
$$;
GRANT USAGE ON SCHEMA auth TO anon,authenticated;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon,authenticated;
CREATE TABLE public.courses(id uuid PRIMARY KEY,name text UNIQUE NOT NULL,is_active boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.words(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),term text NOT NULL,origin text,definition text,story text,created_at timestamptz NOT NULL DEFAULT now(),photo_data text CHECK(photo_data IS NULL OR (char_length(photo_data)<=160000 AND photo_data ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]*={0,2}$')));
CREATE TABLE public.course_words(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),course_id uuid NOT NULL REFERENCES public.courses,word_id uuid NOT NULL REFERENCES public.words,explained boolean NOT NULL DEFAULT false,explained_at timestamptz,UNIQUE(course_id,word_id));
CREATE TABLE public.teacher_admins(auth_user_id uuid PRIMARY KEY,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.students(id uuid PRIMARY KEY,course_id uuid REFERENCES public.courses);
CREATE TABLE public.votes(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),student_id uuid NOT NULL REFERENCES public.students,course_word_id uuid NOT NULL REFERENCES public.course_words,rating int NOT NULL CHECK(rating BETWEEN 1 AND 5),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(student_id,course_word_id));
CREATE TABLE public.word_revisions(course_id uuid PRIMARY KEY REFERENCES public.courses,revision bigint NOT NULL DEFAULT 0,changed_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE public.words ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_words ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.words,public.course_words TO anon,authenticated;
GRANT SELECT ON public.teacher_admins TO authenticated;
CREATE POLICY teacher_own ON public.teacher_admins FOR SELECT TO authenticated USING(auth_user_id=auth.uid());
CREATE POLICY explained_course_words ON public.course_words FOR SELECT TO anon,authenticated USING(explained);
CREATE POLICY teacher_course_words ON public.course_words FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.teacher_admins WHERE auth_user_id=auth.uid()));
CREATE POLICY published_words ON public.words FOR SELECT TO anon,authenticated USING(EXISTS(SELECT 1 FROM public.course_words WHERE word_id=words.id AND explained));
CREATE POLICY teacher_words ON public.words FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.teacher_admins WHERE auth_user_id=auth.uid()));
INSERT INTO public.courses(id,name) VALUES ('00000000-0000-4000-8000-000000000001','Latín I'),('00000000-0000-4000-8000-000000000002','Latín 4');
INSERT INTO public.teacher_admins(auth_user_id) VALUES('00000000-0000-4000-8000-000000000010');
INSERT INTO public.students(id,course_id) VALUES('00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000001');
INSERT INTO public.words(id,term,origin,definition,story,created_at) VALUES
 ('00000000-0000-4000-8000-000000000101','Original','origen','definición','texto intacto','2026-09-01T10:00:00Z'),
 ('00000000-0000-4000-8000-000000000102','Pendiente',NULL,NULL,NULL,'2026-09-02T10:00:00Z'),
 ('00000000-0000-4000-8000-000000000103','Compartida','origen',NULL,NULL,'2026-09-03T10:00:00Z');
INSERT INTO public.course_words(id,course_id,word_id,explained,explained_at) VALUES
 ('00000000-0000-4000-8000-000000000201','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000101',true,'2026-11-01T12:00:00Z'),
 ('00000000-0000-4000-8000-000000000202','00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000102',false,NULL),
 ('00000000-0000-4000-8000-000000000203','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000103',true,'2026-11-02T12:00:00Z');
INSERT INTO public.votes(id,student_id,course_word_id,rating,created_at,updated_at) VALUES('00000000-0000-4000-8000-000000000301','00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000201',5,'2026-11-02T12:00:00Z','2026-11-02T12:00:00Z');
INSERT INTO public.word_revisions(course_id,revision) VALUES('00000000-0000-4000-8000-000000000001',7);
CREATE SCHEMA recovery_test;
GRANT USAGE ON SCHEMA recovery_test TO anon,authenticated;
CREATE FUNCTION recovery_test.row_json(cid uuid,wid uuid,term text,explained boolean DEFAULT true,course uuid DEFAULT '00000000-0000-4000-8000-000000000001') RETURNS jsonb
LANGUAGE sql IMMUTABLE AS $$
 SELECT jsonb_build_object('id',cid,'course_id',course,'explained',explained,
   'explained_at',CASE WHEN explained THEN '2026-11-03T12:00:00.123456Z'::text ELSE NULL END,
   'words',jsonb_build_object('id',wid,'term',term,'origin','origen','definition',NULL,'story',NULL,'photo_data',NULL,'created_at','2026-09-03T10:00:00Z'));
$$;
GRANT EXECUTE ON FUNCTION recovery_test.row_json(uuid,uuid,text,boolean,uuid) TO anon,authenticated;
