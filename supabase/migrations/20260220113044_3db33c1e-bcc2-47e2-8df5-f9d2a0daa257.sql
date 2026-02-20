
CREATE TABLE public.discharge_letters (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  admission_id uuid REFERENCES public.admissions(id) ON DELETE SET NULL,
  title text NOT NULL DEFAULT 'Discharge Letter',
  content text NOT NULL DEFAULT '',
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.discharge_letters ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can manage discharge letters"
ON public.discharge_letters
FOR ALL
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

CREATE TRIGGER update_discharge_letters_updated_at
BEFORE UPDATE ON public.discharge_letters
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
