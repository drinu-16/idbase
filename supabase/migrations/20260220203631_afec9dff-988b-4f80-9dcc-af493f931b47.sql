
-- Add time columns to microbiology_cultures and radiology_results
ALTER TABLE public.microbiology_cultures ADD COLUMN specimen_time text DEFAULT NULL;
ALTER TABLE public.radiology_results ADD COLUMN time_performed text DEFAULT NULL;
