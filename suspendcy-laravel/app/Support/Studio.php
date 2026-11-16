<?php

namespace App\Support;

use App\Models\Event;
use App\Models\Task;

/**
 * Konstanta & aturan alur kerja Suspend-cy (dipindahkan dari prototipe).
 */
class Studio
{
    /** Kolom papan tugas ala Trello. */
    public const COLS = [
        'todo' => 'To Do List',
        'doing' => 'Produce',
        'qc' => 'Review',
        'rev' => 'Revisi',
        'client' => 'Approval',
        'done' => 'Selesai',
    ];

    public const ROLES = [
        'dir' => 'Director / Owner', 'ae' => 'Account Executive', 'pm' => 'Project Manager',
        'cd' => 'Creative Director', 'sms' => 'Social Media Strategist', 'cw' => 'Copywriter',
        'gd' => 'Graphic Designer', '3d' => '3D Designer', 'ph' => 'Fotografer', 'vg' => 'Videografer',
        've' => 'Video Editor', 'ads' => 'Ads Specialist', 'web' => 'Web Specialist',
        'cm' => 'Community Manager', 'data' => 'Data & Automation',
    ];

    public const PHASES = ['Penjualan', 'Persiapan', 'Produksi', 'Review', 'Penutupan'];

    public const STATUS = [
        'lead' => ['Lead', 'p-blue'], 'onboarding' => ['Onboarding', 'p-warn'], 'active' => ['Aktif', 'p-ok'],
        'paused' => ['Jeda', ''], 'churn' => ['Berhenti', 'p-bad'],
    ];

    public const EKINDS = [
        'meeting' => ['Rapat', 'var(--c1)'], 'shoot' => ['Syuting', 'var(--c4)'], 'post' => ['Posting', 'var(--c5)'],
        'deadline' => ['Tenggat', 'var(--c3)'], 'finance' => ['Keuangan', 'var(--c6)'],
    ];

    /** Alur kerja 16 langkah (p = fase, role = peran, off = hari kerja dari langkah sebelumnya, ev = jenis agenda). */
    public const STEPS = [
        ['p' => 0, 'n' => 'Lead masuk', 'role' => 'ae', 'off' => 0, 'ev' => null],
        ['p' => 0, 'n' => 'Sesi discovery', 'role' => 'ae', 'off' => 1, 'ev' => 'meeting'],
        ['p' => 0, 'n' => 'Proposal & penawaran harga', 'role' => 'ae', 'off' => 2, 'ev' => null],
        ['p' => 0, 'n' => 'Deal, SPK & DP', 'role' => 'ae', 'off' => 3, 'ev' => 'finance'],
        ['p' => 1, 'n' => 'Kick-off & brief', 'role' => 'pm', 'off' => 1, 'ev' => 'meeting'],
        ['p' => 1, 'n' => 'Riset & strategi', 'role' => 'sms', 'off' => 4, 'ev' => null],
        ['p' => 1, 'n' => 'Konsep & persetujuan', 'role' => 'cd', 'off' => 3, 'ev' => 'meeting'],
        ['p' => 2, 'n' => 'Praproduksi', 'role' => 'pm', 'off' => 4, 'ev' => null],
        ['p' => 2, 'n' => 'Produksi', 'role' => 'crew', 'off' => 3, 'ev' => 'shoot'],
        ['p' => 2, 'n' => 'Pascaproduksi', 'role' => 'edit', 'off' => 5, 'ev' => null],
        ['p' => 3, 'n' => 'QC internal', 'role' => 'cd', 'off' => 1, 'ev' => null],
        ['p' => 3, 'n' => 'Review klien & revisi', 'role' => 'pm', 'off' => 2, 'ev' => 'deadline'],
        ['p' => 3, 'n' => 'Persetujuan final & tayang', 'role' => 'sms', 'off' => 1, 'ev' => 'post'],
        ['p' => 4, 'n' => 'Pemantauan & optimasi', 'role' => 'sms', 'off' => 3, 'ev' => null],
        ['p' => 4, 'n' => 'Laporan & evaluasi', 'role' => 'sms', 'off' => 10, 'ev' => 'meeting'],
        ['p' => 4, 'n' => 'Pelunasan, arsip & retensi', 'role' => 'ae', 'off' => 3, 'ev' => 'finance'],
    ];

    public const CHECK = [
        ['Balas ≤ 2 jam dengan sapaan personal', 'Catat sumber lead', 'Tanya kebutuhan singkat dan jadwalkan call'],
        ["Tanya tujuan bisnis, bukan sekadar 'mau konten'", 'Gali target audiens dan kompetitor', 'Tanyakan budget dan tenggat', 'Tanyakan siapa pengambil keputusan'],
        ['Cakupan kerja ditulis rinci', 'Batas revisi dan termin dicantumkan', 'Masa berlaku penawaran 14 hari', 'Sertakan 2–3 contoh karya relevan'],
        ['Kirim SPK dan invoice DP', 'Pekerjaan dimulai setelah DP masuk', 'Buat folder proyek dan grup klien'],
        ['Isi template brief Bab 5.1', 'Kumpulkan aset klien ke 03_ASET-KLIEN', 'Sepakati jadwal review dan kanal komunikasi'],
        ['Audit akun dan kompetitor', 'Cari insight dari komentar dan ulasan nyata', 'Tentukan KPI bersama klien'],
        ['Ajukan 2–3 arah konsep', 'Presentasi dengan alasan, bukan sekadar gambar', 'Dapatkan persetujuan tertulis'],
        ['Booking talent, lokasi, alat', 'Cek ulang izin lokasi dan rilis talent', 'Siapkan rencana cadangan cuaca'],
        ['Ikuti shot list', 'Ambil behind the scene untuk konten tambahan', 'Backup file di hari yang sama'],
        ['Mulai dari rough cut atau draf kasar', 'Penamaan file sesuai standar', 'Siapkan versi rasio yang dibutuhkan'],
        ['Jalankan checklist QC Bab 5.5', 'Cek typo, ukuran, audio, safe zone', 'Cek human touch dan kesesuaian brief'],
        ['Kirim dengan konteks singkat, bukan file saja', 'Minta feedback terkumpul dalam satu pesan', 'Catat jumlah putaran revisi'],
        ['Simpan master di 06_FINAL', 'Jadwalkan posting atau serahkan file', 'Minta BAST ditandatangani'],
        ['Pantau 24–72 jam pertama', 'Balas komentar dengan cepat', 'Optimasi iklan setelah learning phase'],
        ['Tampilkan angka dan artinya', 'Ceritakan konten terbaik dan alasannya', 'Beri 3 rekomendasi bulan depan', 'Post-mortem internal'],
        ['Kirim invoice pelunasan', 'Kirim file final setelah lunas', 'Arsipkan proyek', 'Ucapkan terima kasih personal dan tawarkan langkah berikutnya'],
    ];

    public const SERVICES = [
        'smm' => ['n' => 'Manajemen media sosial', 'crew' => 'gd', 'edit' => 've', 'price' => 6500000, 'monthly' => true,
            'extra' => [['Audit akun & riset kompetitor', 'sms', 5], ['Content pillar & tone of voice', 'sms', 5], ['Kalender konten bulanan', 'sms', 6],
                ['Caption & script reels', 'cw', 8], ['Sesi foto & video konten', 'ph', 8], ['Desain feed & carousel', 'gd', 9], ['Edit reels', 've', 9],
                ['Jadwal posting di Meta Business Suite', 'sms', 12]]],
        'ads' => ['n' => 'Iklan performa (Ads)', 'crew' => 'ads', 'edit' => 'ads', 'price' => 3000000, 'monthly' => true, 'extra' => []],
        'video' => ['n' => 'Video & sinematografi', 'crew' => 'vg', 'edit' => 've', 'price' => 15000000, 'monthly' => false, 'extra' => []],
        'brand' => ['n' => 'Desain grafis & branding', 'crew' => 'gd', 'edit' => 'gd', 'price' => 8000000, 'monthly' => false, 'extra' => []],
        '3d' => ['n' => 'Desain 3D', 'crew' => '3d', 'edit' => '3d', 'price' => 6000000, 'monthly' => false, 'extra' => []],
        'web' => ['n' => 'Website', 'crew' => 'web', 'edit' => 'web', 'price' => 12000000, 'monthly' => false, 'extra' => []],
    ];

    /** Peran → Agen AI yang memegangnya. */
    public const AG_ROLE = [
        'ae' => 'intake', 'sms' => 'strategy', 'cw' => 'copy', 'cd' => 'design', 'gd' => 'design', 'ph' => 'design',
        've' => 'video', 'vg' => 'video', '3d' => 'mock3d', 'ads' => 'publish', 'cm' => 'publish',
        'pm' => 'pm', 'web' => 'pm', 'data' => 'pm', 'dir' => 'pm',
    ];

    public static function agentForTask(Task $t): string
    {
        if ($t->step === 3 || $t->step === 15) {
            return 'finance';
        }

        return self::AG_ROLE[$t->role] ?? 'pm';
    }

    public static function agentForEvent(Event $e): string
    {
        return match ($e->kind) {
            'finance' => 'finance',
            'post' => 'publish',
            'shoot' => 'video',
            default => $e->task ? self::agentForTask($e->task) : self::agentForEventTitle($e->title),
        };
    }

    private static function agentForEventTitle(string $title): string
    {
        foreach (self::STEPS as $s) {
            if (str_starts_with($title, $s['n'].' ·')) {
                return self::AG_ROLE[$s['role']] ?? 'pm';
            }
        }

        return 'pm';
    }

    public static function initials(string $name): string
    {
        $parts = preg_split('/[\s·]+/u', trim($name), -1, PREG_SPLIT_NO_EMPTY);

        return mb_strtoupper(mb_substr($parts[0] ?? '?', 0, 1).mb_substr($parts[1] ?? '', 0, 1));
    }

    public static function rp(int|float $n): string
    {
        return 'Rp'.number_format($n, 0, ',', '.');
    }

    public const PALETTE = ['#6FA8DC', '#4FC1B5', '#F0A65A', '#A98BEB', '#EB7FAE', '#A6CC62', '#5B8DEF', '#E0C35A', '#58B4D1', '#C98BDB'];
}
