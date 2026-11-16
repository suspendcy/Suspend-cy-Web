#!/usr/bin/env bash
# Terapkan migrasi supabase/migrations ke project Supabase online.
#   MODE=check  → laporan isi database + simulasi (tidak mengubah apa pun)
#   MODE=apply  → terapkan migrasi yang belum ada, lalu seed awal (sekali)
# Butuh: SUPABASE_DB_URL (connection string "Session pooler", berisi password; simpan sebagai secret, jangan di repo),
#        psql, supabase CLI.
# Skema lama (supabase-schema.sql dari prototipe artefak) TIDAK kompatibel dengan aplikasi ini. Bila terdeteksi,
# apply berhenti kecuali CONFIRM_RESET="HAPUS SKEMA LAMA" — schema public dikosongkan lalu dibangun ulang dari 0001.
set -euo pipefail
MODE="${1:-${MODE:-check}}"
DB="${SUPABASE_DB_URL:?Isi SUPABASE_DB_URL (secret)}"
cd "$(dirname "$0")/.."
q(){ psql "$DB" -v ON_ERROR_STOP=1 -Atqc "$1"; }
run(){ psql "$DB" -v ON_ERROR_STOP=1 -q -f "$1"; }
reg(){ q "select to_regclass('$1') is not null"; }

echo "== Isi schema public saat ini =="
q "select string_agg(table_name, ', ' order by table_name) from information_schema.tables where table_schema='public'" || true
LEGACY=$(q "select count(*) from information_schema.tables where table_schema='public' and table_name in ('feed_slots','transactions','site_content','client_private','task_files')")
HIST=$(reg supabase_migrations.schema_migrations)
# penanda objek per migrasi (untuk database yang dulu diisi lewat SQL Editor, tanpa riwayat CLI)
declare -A MARK=([0001]=public.job_routes [0003]=public.app_settings [0004]=public.house_style_drafts [0005]=public.brand_intake [0006]=public.strategies [0007]=public.designs [0008]=public.video_edits [0009]=public.notifications [0010]=public.invoice_reminders [0011]=public.publish_logs)
FOUND=()
for v in 0001 0003 0004 0005 0006 0007 0008 0009 0010 0011; do [ "$(reg "${MARK[$v]}")" = "t" ] && FOUND+=("$v"); done
if [ "$(reg public.job_routes)" = "t" ]; then FOUND+=(0002); fi   # 0002 = bucket storage, ikut 0001
[ "$(reg public.publish_logs)" = "t" ] && [ "$(q "select count(*) from public.services where id='p-brand'" 2>/dev/null || echo 0)" != "0" ] && FOUND+=(0012)
echo "Skema lama (prototipe): $([ "$LEGACY" -gt 0 ] && echo "TERDETEKSI ($LEGACY tabel)" || echo tidak ada)"
echo "Riwayat migrasi CLI: $([ "$HIST" = t ] && q "select string_agg(version, ', ' order by version) from supabase_migrations.schema_migrations" || echo 'belum ada')"
echo "Migrasi aplikasi yang objeknya sudah ada: ${FOUND[*]:-tidak ada}"

if [ "$MODE" = "check" ]; then
  if [ "$LEGACY" -gt 0 ]; then echo "→ Untuk menerapkan, jalankan apply dengan konfirmasi \"HAPUS SKEMA LAMA\" (data skema lama ikut terhapus)."; exit 0; fi
  supabase db push --db-url "$DB" --include-all --dry-run || true
  exit 0
fi

if [ "$LEGACY" -gt 0 ]; then
  if [ "${CONFIRM_RESET:-}" != "HAPUS SKEMA LAMA" ]; then echo "STOP: skema lama terdeteksi. Isi konfirmasi \"HAPUS SKEMA LAMA\" untuk mengosongkan schema public."; exit 1; fi
  echo "== Mengosongkan schema public (skema lama) =="
  q "select 'baris klien lama: ' || count(*) from public.clients" || true
  psql "$DB" -v ON_ERROR_STOP=1 -q <<'SQL'
drop schema public cascade;
create schema public;
grant usage on schema public to postgres, anon, authenticated, service_role;
grant all on schema public to postgres, service_role;
alter default privileges in schema public grant all on tables to postgres, anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to postgres, anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to postgres, anon, authenticated, service_role;
SQL
  FOUND=()
  [ "$HIST" = t ] && q "delete from supabase_migrations.schema_migrations"
fi

if [ "$HIST" != t ] && [ ${#FOUND[@]} -gt 0 ]; then
  mapfile -t SORTED < <(printf '%s\n' "${FOUND[@]}" | sort -u)
  echo "== Mencatat migrasi yang objeknya sudah ada: ${SORTED[*]} =="
  supabase migration repair --db-url "$DB" --status applied "${SORTED[@]}"
fi

echo "== supabase db push =="
printf "y\n" | supabase db push --db-url "$DB" --include-all

if [ "$(q "select count(*) from public.job_routes")" = "0" ]; then echo "== Seed: aturan orchestrator =="; run supabase/seed.sql; fi
if [ "$(q "select count(*) from public.house_style")" = "0" ]; then echo "== Seed: House Style v2 + galeri =="; run supabase/seed_house_style.sql; fi

echo "== Selesai. Migrasi tercatat =="
q "select string_agg(version, ', ' order by version) from supabase_migrations.schema_migrations"
