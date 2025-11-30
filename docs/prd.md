# PRD - Manajemen Event

## Tujuan
- Memungkinkan superadmin membuat dan mempublikasikan event online/offline yang terhubung dengan data customer.
- Memungkinkan pendaftaran publik melalui link unik dengan validasi email dan pengayaan data dasar bila belum terdaftar.
- Menyimpan data peserta terpisah dari data customer, namun dapat ditautkan (trace) untuk laporan kehadiran/partisipasi event.

## Peran Pengguna
- Superadmin: buat/ubah/hapus/publish/arsip event, lihat daftar peserta.
- Admin instansi (fase berikutnya): lihat peserta untuk instansinya saja (berdasar organisasi/referral/customer mapping).
- Peserta (publik): akses link pendaftaran, submit data.

## Alur Utama
1) Superadmin membuat event
   - Field: judul, mode (`online`/`offline`), start_at, end_at, lokasi (offline), online_link (online), deskripsi, kuota opsional, status (`draft`/`published`/`archived`), banner opsional.
   - Simpan -> hasilkan slug/link pendaftaran unik.
2) Share link pendaftaran publik.
3) Pendaftaran publik
   - Step 1: input email -> validasi format -> cek di database customer (customers_current atau view gabungan) apakah sudah terdaftar.
     - Jika sudah ada: prefill nama/email dari customer; boleh edit terbatas atau readonly (diputuskan di UI); simpan relasi ke guid customer.
     - Jika belum ada: wajib lengkapi nama lengkap, alamat, nama UMKM, NIK (16 digit), opsional nomor HP. Buat customer baru setelah submit.
   - Step 2: konfirmasi detail event + data diri -> submit.
   - Step 3: simpan registrasi event (terpisah dari tabel customer) dan kirim layar sukses; kirim email konfirmasi jika SMTP tersedia (berisi detail event & link online bila ada).
4) Alur CRM
   - Customer baru dimasukkan ke tabel customer yang ada (customers_current + history) sesuai aturan minimal data.
   - Registrasi event tersambung ke customer_guid (bila ada) untuk pelaporan.

## Data & Skema (usulan)
- `events`
  - id (uuid, pk)
  - title (text)
  - description (text)
  - mode (`online` | `offline`)
  - start_at (timestamptz)
  - end_at (timestamptz)
  - location (text, nullable, wajib bila offline)
  - online_link (text, nullable, wajib bila online)
  - status (`draft` | `published` | `archived`)
  - quota (int, nullable)
  - slug (text, unique) untuk link publik
  - banner_url (text, nullable)
  - created_by (uuid fk ke app_users)
  - created_at, updated_at (timestamptz)
- `event_registrations`
  - id (uuid, pk)
  - event_id (uuid fk ke events)
  - customer_guid (uuid, nullable; fk ke customers_current.guid)
  - full_name (text)
  - email (text)
  - phone (text, nullable)
  - address (text)
  - business_name (text)
  - national_id (text, NIK)
  - status (`registered` | `waitlist` | `canceled` | `attended`)
  - source (`public_form` | `manual`)
  - registered_at (timestamptz)
- (opsional fase lanjut) `event_attendance`
  - id (uuid), registration_id (fk), check_in_at, method (`qr`/`manual`), note.

## Aturan & Validasi
- Email harus valid format; cek keberadaan di customer.
- Mode online wajib `online_link`; mode offline wajib `location`.
- start_at <= end_at; tidak boleh publish event yang sudah lewat (opsional enforce).
- Status draft tidak bisa diakses publik; published bisa; archived ditutup.
- Kuota (jika ada): blok registrasi jika penuh; opsi waitlist (fase lanjut) jika ingin.
- NIK 16 digit numerik.
- Satu email tidak boleh registrasi event yang sama lebih dari sekali (cek di event_registrations).

## API (garis besar)
- Admin (butuh service role, RLS disesuaikan)
  - `GET /api/events` list + filter status, pagination.
  - `POST /api/events` create.
  - `PUT /api/events/{id}` update field event.
  - `PATCH /api/events/{id}/status` publish/archive.
  - `GET /api/events/{id}/registrations` daftar peserta.
- Publik
  - `POST /api/events/{slug}/register/check-email` -> {exists, customer_guid?, prefill}
  - `POST /api/events/{slug}/register` -> validasi + buat customer baru jika perlu + buat event_registrations.

## UX/Flow
- Admin
  - Daftar event dengan filter status, tombol "Create Event".
  - Form event dengan field conditional (location vs online_link).
  - Detail event: ringkasan, link pendaftaran, tabel peserta (search by email/status), indikator kuota/terisi.
- Publik
  - Landing pendaftaran: info event (judul, waktu, mode, link/lokasi, deskripsi, kuota jika ada).
  - Step 1 email check, Step 2 data diri (prefill kalau sudah customer), Step 3 konfirmasi, Step 4 sukses.

## Pelacakan Customer vs Peserta
- Data peserta disimpan di `event_registrations` terpisah dari `customers_current`.
- Jika email cocok dengan customer yang ada -> isi `customer_guid` di registrasi untuk trace.
- Jika email belum ada -> buat customer baru (minimal field) lalu isi `customer_guid` dengan guid baru.
- Laporan per event dapat men-join `event_registrations.customer_guid` ke `customers_current.guid` untuk melihat riwayat event per customer.

## Edge Cases
- Email tidak valid format -> tolak.
- Event slug tidak ada / status draft/archived -> tampilkan halaman ditutup.
- Kuota terpenuhi -> tolak atau masuk waitlist (jika diaktifkan).
- Registrasi duplikat (email + event_id) -> tolak.
- Event sudah lewat -> blok registrasi.
- Data customer kosong (belum sinkron) -> tetap buat customer minimal saat registrasi.

## Keamanan & RLS (arahan)
- Admin endpoints: service role; batasi ke superadmin via app_users.role.
- Publik register: hanya insert ke event_registrations (dan optional create customer) via edge function/service role guarded oleh validation (hindari exposure service key di client publik).
- RLS event_registrations: superadmin full; admin_instansi (fase lanjut) filter berdasar organization_id yang diturunkan dari customer/referral jika modelnya sudah ada.
- Rate limit endpoint register/check-email untuk cegah spam.

## Logging & Metrics
- Per event: total registrasi, registrasi per status, konversi kunjungan->registrasi (butuh tracking di UI publik), kuota usage.
- Audit log: create/update/publish event; create registration.
- Attendance (jika diaktifkan): hadir vs tidak hadir.
