-- The same teacher password authorizes multiple anonymous Auth sessions.
-- Calendar is shared only between entries in teacher_admins, not ordinary anonymous users.
BEGIN;
ALTER TABLE public.teacher_lective_calendars ADD CONSTRAINT teacher_lective_calendar_year_unique UNIQUE (academic_year);
DROP POLICY IF EXISTS own_teacher_calendar ON public.teacher_lective_calendars;
CREATE POLICY own_teacher_calendar ON public.teacher_lective_calendars FOR ALL TO authenticated
USING (EXISTS(SELECT 1 FROM public.teacher_admins t WHERE t.auth_user_id=(SELECT auth.uid())))
WITH CHECK (teacher_id=(SELECT auth.uid()) AND EXISTS(SELECT 1 FROM public.teacher_admins t WHERE t.auth_user_id=(SELECT auth.uid())));
COMMIT;
