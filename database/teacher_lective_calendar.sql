-- Apply before publishing the frontends. No existing tables are changed.
BEGIN;
CREATE TABLE IF NOT EXISTS public.teacher_lective_calendars (
  teacher_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  academic_year text NOT NULL CHECK (academic_year ~ '^[0-9]{4}-[0-9]{4}$'),
  start_date date NOT NULL,
  end_date date NOT NULL CHECK (end_date >= start_date AND end_date-start_date <= 366),
  generated_at timestamptz NOT NULL,
  lat1_dates date[] NOT NULL CHECK (cardinality(lat1_dates)<=367 AND array_position(lat1_dates,NULL) IS NULL AND start_date<=ALL(lat1_dates) AND end_date>=ALL(lat1_dates)),
  lat4_dates date[] NOT NULL CHECK (cardinality(lat4_dates)<=367 AND array_position(lat4_dates,NULL) IS NULL AND start_date<=ALL(lat4_dates) AND end_date>=ALL(lat4_dates)),
  imported_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (teacher_id, academic_year)
);
ALTER TABLE public.teacher_lective_calendars ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.teacher_lective_calendars FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_lective_calendars TO authenticated;
DROP POLICY IF EXISTS own_teacher_calendar ON public.teacher_lective_calendars;
CREATE POLICY own_teacher_calendar ON public.teacher_lective_calendars FOR ALL TO authenticated
USING (teacher_id=(SELECT auth.uid()) AND coalesce((SELECT (auth.jwt()->>'is_anonymous')::boolean),false)=false AND EXISTS(SELECT 1 FROM public.teacher_admins t WHERE t.auth_user_id=(SELECT auth.uid()))))
WITH CHECK (teacher_id=(SELECT auth.uid()) AND coalesce((SELECT (auth.jwt()->>'is_anonymous')::boolean),false)=false AND EXISTS(SELECT 1 FROM public.teacher_admins t WHERE t.auth_user_id=(SELECT auth.uid()))));
COMMIT;
