-- Extension of the disposable fixture, never run in production.
DO $$ BEGIN IF current_database()<>'recovery_test' THEN RAISE EXCEPTION 'Solo entorno de prueba'; END IF; END $$;
CREATE ROLE service_role NOLOGIN;
ALTER TABLE public.students ADD COLUMN student_group text NOT NULL DEFAULT 'course', ADD COLUMN auth_user_id uuid;
CREATE TABLE public.word_proposals(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),course_id uuid NOT NULL REFERENCES public.courses,student_id uuid REFERENCES public.students,term text,status text);
CREATE TABLE public.teacher_lective_calendars(academic_year text PRIMARY KEY,teacher_id uuid,start_date date,end_date date);
CREATE TABLE public.site_visit_counters(course_id uuid PRIMARY KEY REFERENCES public.courses,total_visits bigint NOT NULL DEFAULT 0);
CREATE SCHEMA app_private;
CREATE TABLE app_private.site_visit_rate_limits(course_id uuid PRIMARY KEY,accepted_at timestamptz[] NOT NULL DEFAULT '{}');
INSERT INTO public.site_visit_counters(course_id,total_visits) SELECT course_id,17 FROM public.academic_year_courses WHERE academic_year='2026-2027';
INSERT INTO public.teacher_lective_calendars VALUES('2026-2027','00000000-0000-4000-8000-000000000010','2026-09-01','2027-06-30');
UPDATE public.students SET auth_user_id='00000000-0000-4000-8000-000000000011';
GRANT SELECT ON public.students TO authenticated;
CREATE POLICY student_own ON public.students FOR SELECT TO authenticated USING(auth_user_id=auth.uid());
GRANT SELECT,INSERT,UPDATE ON public.votes TO authenticated;
CREATE POLICY student_votes_own ON public.votes FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.students s WHERE s.id=votes.student_id AND s.auth_user_id=auth.uid()));
