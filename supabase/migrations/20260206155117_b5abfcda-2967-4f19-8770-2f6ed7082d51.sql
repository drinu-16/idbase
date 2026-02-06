ALTER TABLE public.patients
ADD COLUMN discharged_at timestamp with time zone DEFAULT NULL,
ADD COLUMN discharge_type text DEFAULT NULL;