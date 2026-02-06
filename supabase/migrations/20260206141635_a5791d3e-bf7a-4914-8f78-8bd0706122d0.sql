ALTER TABLE public.patients ADD COLUMN diagnosis text DEFAULT '';
ALTER TABLE public.patients ADD COLUMN age integer;
ALTER TABLE public.patients ADD COLUMN date_of_admission date;