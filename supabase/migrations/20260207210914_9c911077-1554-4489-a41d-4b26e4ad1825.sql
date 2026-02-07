
-- Create radiology_results table
CREATE TABLE public.radiology_results (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  patient_id UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  investigation_type TEXT NOT NULL DEFAULT '',
  date_performed DATE,
  result TEXT NOT NULL DEFAULT '',
  reporting_doctor TEXT,
  status TEXT NOT NULL DEFAULT 'normal',
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.radiology_results ENABLE ROW LEVEL SECURITY;

-- RLS policy
CREATE POLICY "Authenticated users can manage radiology results"
ON public.radiology_results
FOR ALL
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);
