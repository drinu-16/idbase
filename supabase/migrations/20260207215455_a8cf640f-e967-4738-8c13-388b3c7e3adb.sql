
-- Table to store reference ranges for blood tests (global, not per-patient)
CREATE TABLE public.blood_test_ranges (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  test_name text NOT NULL UNIQUE,
  range_low numeric NULL,
  range_high numeric NULL,
  unit text NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.blood_test_ranges ENABLE ROW LEVEL SECURITY;

-- All authenticated users can read ranges
CREATE POLICY "Authenticated users can view ranges"
ON public.blood_test_ranges FOR SELECT
USING (auth.uid() IS NOT NULL);

-- All authenticated users can insert/update ranges (extracted from OCR)
CREATE POLICY "Authenticated users can insert ranges"
ON public.blood_test_ranges FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can update ranges"
ON public.blood_test_ranges FOR UPDATE
USING (auth.uid() IS NOT NULL);

-- Trigger for updated_at
CREATE TRIGGER update_blood_test_ranges_updated_at
BEFORE UPDATE ON public.blood_test_ranges
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
