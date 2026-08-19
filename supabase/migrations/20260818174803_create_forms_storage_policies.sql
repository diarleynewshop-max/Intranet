/*
# Storage policies for forms bucket

1. Changes
- Add public read/insert/update/delete policies on storage.objects for the 'forms' bucket
- Allow anon + authenticated to upload and read form files (single-tenant, no auth)
*/

DROP POLICY IF EXISTS "forms_bucket_read" ON storage.objects;
CREATE POLICY "forms_bucket_read" ON storage.objects FOR SELECT
  TO anon, authenticated USING (bucket_id = 'forms');

DROP POLICY IF EXISTS "forms_bucket_insert" ON storage.objects;
CREATE POLICY "forms_bucket_insert" ON storage.objects FOR INSERT
  TO anon, authenticated WITH CHECK (bucket_id = 'forms');

DROP POLICY IF EXISTS "forms_bucket_update" ON storage.objects;
CREATE POLICY "forms_bucket_update" ON storage.objects FOR UPDATE
  TO anon, authenticated USING (bucket_id = 'forms') WITH CHECK (bucket_id = 'forms');

DROP POLICY IF EXISTS "forms_bucket_delete" ON storage.objects;
CREATE POLICY "forms_bucket_delete" ON storage.objects FOR DELETE
  TO anon, authenticated USING (bucket_id = 'forms');