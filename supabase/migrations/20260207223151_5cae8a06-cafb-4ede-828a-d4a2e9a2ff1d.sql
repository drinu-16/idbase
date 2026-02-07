
-- Table to store user overrides for blood test group assignments
-- When a user moves a test to a different group, it's stored here
-- The auto-sort AI will respect these overrides for all patients
CREATE TABLE public.blood_test_group_overrides (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  test_name TEXT NOT NULL UNIQUE,
  group_name TEXT NOT NULL,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.blood_test_group_overrides ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view overrides"
  ON public.blood_test_group_overrides FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can insert overrides"
  ON public.blood_test_group_overrides FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can update overrides"
  ON public.blood_test_group_overrides FOR UPDATE
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can delete overrides"
  ON public.blood_test_group_overrides FOR DELETE
  USING (auth.uid() IS NOT NULL);

CREATE TRIGGER update_blood_test_group_overrides_updated_at
  BEFORE UPDATE ON public.blood_test_group_overrides
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
