
CREATE TABLE public.outpatient_visits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid REFERENCES public.teams(id),
  patient_name text NOT NULL,
  patient_surname text,
  patient_id_number text,
  visit_type text NOT NULL DEFAULT 'new',
  reason_for_visit text,
  pmh text,
  dh text,
  investigations text,
  observations text,
  plan text,
  reviewer_name text,
  reviewer_reg text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.outpatient_visits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can manage outpatient visits"
  ON public.outpatient_visits
  FOR ALL
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);
