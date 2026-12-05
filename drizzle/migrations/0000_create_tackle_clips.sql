CREATE TABLE public.tackle_clips (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL DEFAULT auth.uid(), title text NOT NULL, storage_path text NOT NULL, duration_seconds double precision NOT NULL DEFAULT 0, notes text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tackle_clips TO authenticated;
GRANT ALL ON public.tackle_clips TO service_role;
ALTER TABLE public.tackle_clips ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners manage their clips" ON public.tackle_clips FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id AND split_part(storage_path, '/', 1) = auth.uid()::text);
CREATE POLICY "Owners upload tackle videos" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'tackle-videos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Owners read tackle videos" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'tackle-videos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Owners delete tackle videos" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'tackle-videos' AND (storage.foldername(name))[1] = auth.uid()::text);