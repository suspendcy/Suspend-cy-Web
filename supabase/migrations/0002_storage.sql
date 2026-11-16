-- Bucket privat untuk semua file klien & agensi. Path wajib: <client_id>/<kind>/<uuid>-<nama-file>
-- File di folder "final" TIDAK bisa dibaca klien langsung; dibuka lewat tautan bertanda tangan yang dibuat server setelah invoice lunas.
insert into storage.buckets (id, name, public, file_size_limit)
values ('assets', 'assets', false, 52428800)          -- 50 MB; video besar lewat tautan Drive
on conflict (id) do nothing;

create policy "owner kelola semua aset" on storage.objects for all to authenticated
  using (bucket_id = 'assets' and public.is_owner()) with check (bucket_id = 'assets' and public.is_owner());

create policy "klien unggah aset sendiri" on storage.objects for insert to authenticated
  with check (bucket_id = 'assets'
    and (storage.foldername(name))[1] in (select c::text from public.my_client_ids() c)
    and (storage.foldername(name))[2] in ('logo','icon','reference','footage','proof','social'));
create policy "klien baca aset sendiri (kecuali final)" on storage.objects for select to authenticated
  using (bucket_id = 'assets'
    and (storage.foldername(name))[1] in (select c::text from public.my_client_ids() c)
    and (storage.foldername(name))[2] <> 'final');
create policy "klien hapus unggahan sendiri" on storage.objects for delete to authenticated
  using (bucket_id = 'assets' and owner = auth.uid()
    and (storage.foldername(name))[2] in ('logo','icon','reference','footage','proof','social'));

create policy "tim baca aset klien yang ditugaskan" on storage.objects for select to authenticated
  using (bucket_id = 'assets' and public.my_role() = 'tim'
    and (storage.foldername(name))[1] in (select c::text from public.my_task_client_ids() c));
create policy "tim unggah hasil kerja" on storage.objects for insert to authenticated
  with check (bucket_id = 'assets' and public.my_role() = 'tim'
    and (storage.foldername(name))[1] in (select c::text from public.my_task_client_ids() c)
    and (storage.foldername(name))[2] in ('design','final','footage'));

-- Galeri referensi House Style (path agency/refs/…): owner menulis lewat policy owner, tim membaca.
create policy "tim baca referensi agensi" on storage.objects for select to authenticated
  using (bucket_id = 'assets' and public.my_role() = 'tim' and name like 'agency/refs/%');
