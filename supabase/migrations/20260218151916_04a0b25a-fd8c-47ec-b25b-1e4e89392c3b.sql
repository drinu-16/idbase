ALTER TABLE public.outpatient_list_entries
ADD COLUMN IF NOT EXISTS mop_timeframe TEXT DEFAULT NULL;
