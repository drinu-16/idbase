
-- Culture/specimen records
CREATE TABLE public.microbiology_cultures (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  specimen_type TEXT NOT NULL DEFAULT '',
  specimen_date DATE NOT NULL DEFAULT CURRENT_DATE,
  organism TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  notes TEXT DEFAULT '',
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.microbiology_cultures ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can manage microbiology cultures"
  ON public.microbiology_cultures FOR ALL
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- Sensitivity results per culture (antibiotic + S/I/R)
CREATE TABLE public.microbiology_sensitivities (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  culture_id UUID NOT NULL REFERENCES public.microbiology_cultures(id) ON DELETE CASCADE,
  antibiotic TEXT NOT NULL,
  result TEXT NOT NULL DEFAULT 'S',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.microbiology_sensitivities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can manage microbiology sensitivities"
  ON public.microbiology_sensitivities FOR ALL
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);
