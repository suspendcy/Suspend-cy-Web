<?php

namespace Database\Seeders;

use App\Models\Agent;
use App\Models\Client;
use App\Models\Strategy;
use App\Models\Task;
use App\Models\TeamMember;
use App\Models\User;
use App\Services\Onboarding;
use App\Support\Studio;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Agen AI per peran
        $agents = [
            ['intake', 'Agen Intake & Gaya', 'Account Executive · brand', 'IN', 'Membaca form pendaftaran, brand kit, dan Instagram, lalu menyusun Creative Spec klien.', false],
            ['strategy', 'Agen Strategi', 'Social Media Strategist', 'ST', 'Menyusun pilar, porsi, tema mingguan, dan slot kalender dari Creative Spec dan kuota paket.', true],
            ['copy', 'Agen Copywriter', 'Copywriter', 'CW', 'Menulis hook, caption, CTA, hashtag, dan naskah video per slot sesuai suara brand.', false],
            ['design', 'Agen Desain Grafis', 'Graphic Designer', 'GD', 'Merender visual feed, carousel, dan cover dari copy yang sudah disetujui, memakai Brand Kit klien.', false],
            ['video', 'Agen Editor Video', 'Video Editor', 'VE', 'Menganalisis footage reels/ads, memotong jeda, menyusun hook di depan, dan merender draf video untuk direview.', false],
            ['mock3d', 'Agen Desain 3D', '3D Designer', '3D', 'Membuat pratinjau mockup packaging & merchandise dari Brand Kit dan memastikan tiap mockup punya tugas desain final.', false],
            ['publish', 'Agen Scheduler', 'Community Manager · jadwal tayang', 'SC', 'Mengecek konten yang sudah disetujui klien sebelum cek akhir manusia, dan mengingatkan saat waktunya unggah.', false],
            ['finance', 'Agen Finance', 'Finance · penagihan', 'FN', 'Menerbitkan invoice, mencocokkan pembayaran, dan menandai tagihan lewat tempo.', true],
            ['pm', 'Agen Project Manager', 'Project Manager', 'PM', 'Membagi tugas tanpa PIC ke anggota dengan beban paling ringan dan merekap tugas yang lewat tenggat.', false],
        ];
        foreach ($agents as $i => [$k, $n, $r, $s, $d, $o]) {
            Agent::updateOrCreate(['key' => $k], ['name' => $n, 'role_label' => $r, 'short' => $s, 'description' => $d, 'owner_only' => $o, 'sort' => $i]);
        }

        // Owner: Riko & Jossie (ganti kata sandi setelah masuk pertama)
        User::updateOrCreate(['email' => 'riko@suspendcy.test'], ['name' => 'Riko', 'password' => 'password', 'role' => 'owner']);
        User::updateOrCreate(['email' => 'jossie@suspendcy.test'], ['name' => 'Jossie', 'password' => 'password', 'role' => 'owner']);

        // Anggota tim contoh
        $team = [['Raka', 'ae'], ['Sinta', 'pm'], ['Bima', 'cd'], ['Laras', 'sms'], ['Dio', 'gd'], ['Nadia', 've'], ['Yoga', 'vg'], ['Tara', 'ads'], ['Fikri', 'web'], ['Ayu', 'cw']];
        foreach ($team as $i => [$n, $r]) {
            TeamMember::create(['name' => 'Contoh · '.$n, 'role' => $r, 'status' => $i === 6 ? 'leave' : 'available', 'color' => Studio::PALETTE[$i % 10], 'is_sample' => true]);
        }
        // akun tim contoh: Dio (Graphic Designer)
        $dio = TeamMember::where('name', 'Contoh · Dio')->first();
        User::updateOrCreate(['email' => 'dio@suspendcy.test'], ['name' => 'Dio', 'password' => 'password', 'role' => 'tim', 'team_member_id' => $dio->id]);

        // Satu klien contoh: ADA Grosir (paket social media, aktif, sedang di tahap produksi)
        $c = Client::create(['name' => 'ADA Grosir', 'service' => 'smm', 'status' => 'active', 'value' => 6500000, 'start_date' => now()->subDays(40),
            'handle' => '@adagrosir', 'color' => '#4FC1B5', 'spec_ready' => true, 'is_sample' => true,
            'brand_voice' => 'Akrab, hemat, dan jujur soal harga. Sapa pelanggan sebagai "Kak", tonjolkan stok lengkap dan harga grosir.']);
        Onboarding::onboard($c);
        foreach ($c->tasks as $t) {
            if ($t->step !== null && $t->step < 7) $t->update(['status' => 'done', 'done_at' => $t->due]);
            elseif ($t->step === 7) $t->update(['status' => 'doing']);
        }
        $c->tasks()->where('title', 'Desain feed & carousel')->update(['status' => 'qc']);
        $c->tasks()->where('title', 'Caption & script reels')->update(['assignee_member_id' => null, 'assignee_agent' => 'copy', 'status' => 'todo']);
        $c->tasks()->where('title', 'Jadwal posting di Meta Business Suite')->update(['assignee_member_id' => null, 'assignee_agent' => 'publish']);
        $c->tasks()->where('title', 'QC internal')->update(['status' => 'rev', 'revisions' => 1, 'assignee_member_id' => $dio->id, 'note' => 'Contoh revisi: ganti foto produk dengan yang lebih terang.']);
        $c->tasks()->where('title', 'Edit reels')->update(['status' => 'client']);
        $c->invoices()->orderBy('id')->first()?->update(['status' => 'paid', 'paid_at' => now()->subDays(30)]);
        $pillars = [['name' => 'Edukasi produk', 'share' => 40], ['name' => 'Promo & penawaran', 'share' => 30], ['name' => 'Cerita pelanggan', 'share' => 30]];
        Strategy::create(['client_id' => $c->id, 'period' => now()->format('Y-m'), 'status' => 'approved', 'pillars' => $pillars]);
        foreach ($c->slots as $i => $s) {
            $s->update(['pillar' => $pillars[$i % 3]['name'], 'copy_status' => $i < 6 ? 'approved' : ($i < 9 ? 'review' : 'none'), 'designed' => $i < 4,
                'status' => $i < 3 ? 'approved' : ($i === 3 ? 'review' : 'draft'), 'has_footage' => $s->isVideo() && $i < 6]);
        }
    }
}
