
CREATE TABLE public.outpatient_list_entries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  team_id UUID REFERENCES public.teams(id),
  list_type TEXT NOT NULL DEFAULT 'monday_clinic',
  clinic_date DATE,
  patient_name TEXT NOT NULL,
  patient_surname TEXT,
  patient_id_number TEXT,
  reason TEXT,
  comments TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID
);

ALTER TABLE public.outpatient_list_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can manage outpatient entries"
ON public.outpatient_list_entries
FOR ALL
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);
