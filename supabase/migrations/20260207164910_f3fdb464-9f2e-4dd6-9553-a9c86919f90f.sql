
-- Create organisms table (many per culture)
CREATE TABLE public.microbiology_organisms (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  culture_id UUID NOT NULL REFERENCES public.microbiology_cultures(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.microbiology_organisms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can manage microbiology organisms"
  ON public.microbiology_organisms FOR ALL
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- Add organism_id to sensitivities (nullable initially for migration)
ALTER TABLE public.microbiology_sensitivities
  ADD COLUMN organism_id UUID REFERENCES public.microbiology_organisms(id) ON DELETE CASCADE;

-- Migrate existing data: create organism rows from cultures that have an organism
INSERT INTO public.microbiology_organisms (culture_id, name)
SELECT id, organism FROM public.microbiology_cultures
WHERE organism IS NOT NULL AND organism != '';

-- Update existing sensitivities to point to the new organism rows
UPDATE public.microbiology_sensitivities s
SET organism_id = o.id
FROM public.microbiology_organisms o
WHERE o.culture_id = s.culture_id;

-- For any sensitivities without a matching organism, create a placeholder
INSERT INTO public.microbiology_organisms (culture_id, name)
SELECT DISTINCT s.culture_id, 'Unknown'
FROM public.microbiology_sensitivities s
WHERE s.organism_id IS NULL;

UPDATE public.microbiology_sensitivities s
SET organism_id = o.id
FROM public.microbiology_organisms o
WHERE o.culture_id = s.culture_id AND s.organism_id IS NULL;

-- Now drop the old culture_id FK from sensitivities and the organism column from cultures
ALTER TABLE public.microbiology_sensitivities DROP COLUMN culture_id;
ALTER TABLE public.microbiology_cultures DROP COLUMN organism;
