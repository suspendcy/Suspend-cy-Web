<?php

namespace App\Services;

use App\Models\Activity;
use App\Models\Agent;
use App\Models\Client;
use App\Models\Invoice;
use App\Models\Strategy;
use App\Models\Task;

/**
 * Agen AI per peran menjalankan satu putaran kerja (mesin aturan & template).
 * Gerbang persetujuan tetap di tangan manusia: agen berhenti di kolom Review.
 */
class AgentRunner
{
    public static function run(Agent $a): string
    {
        if (! $a->active) return $a->name.' nonaktif';
        $clients = Client::working()->with(['slots', 'strategies'])->get();
        $p = AgentStats::period();
        $did = [];

        // 1) kartu tugas yang ditugaskan ke agen ini → draf disiapkan, pindah ke kolom Review
        $mine = Task::open()->where('assignee_agent', $a->key)->whereIn('status', ['todo', 'doing'])->get();
        foreach ($mine as $t) {
            $t->update(['status' => 'qc', 'note' => trim(($t->note ? $t->note."\n" : '').'Draf disiapkan '.$a->name.' ('.now()->format('j M').'). Cek lalu teruskan ke Approval.')]);
        }
        if ($mine->count()) $did[] = $mine->count().' kartu tugas dipindah ke Review';

        // 2) pekerjaan khas tiap peran
        switch ($a->key) {
            case 'intake':
                foreach ($clients->where('spec_ready', false) as $c) {
                    $c->update(['spec_ready' => true]);
                    $did[] = 'Creative Spec '.$c->name.' disusun';
                }
                break;
            case 'strategy':
                foreach ($clients->where('service', 'smm') as $c) {
                    if (! $c->spec_ready || $c->strategyFor($p)) continue;
                    $pillars = [['name' => 'Edukasi produk', 'share' => 40], ['name' => 'Promo & penawaran', 'share' => 30], ['name' => 'Cerita pelanggan', 'share' => 30]];
                    Strategy::create(['client_id' => $c->id, 'period' => $p, 'status' => 'draft', 'pillars' => $pillars]);
                    foreach ($c->slots as $i => $s) $s->update(['pillar' => $pillars[$i % 3]['name']]);
                    $did[] = 'Draf strategi '.$c->name.' siap di Gerbang 1';
                }
                break;
            case 'copy':
                foreach ($clients as $c) {
                    if (optional($c->strategyFor($p))->status !== 'approved') continue;
                    $n = 0;
                    foreach ($c->slots->filter(fn ($s) => $s->pillar && in_array($s->copy_status, ['none', 'changes'])) as $s) {
                        $s->update(['copy_status' => 'review', 'caption' => '[Draf '.$a->name.'] '.$s->pillar.' untuk '.$c->name.'. Hook di kalimat pertama, cerita singkat, ajakan komentar.']);
                        $n++;
                    }
                    if ($n) $did[] = $n.' draf copy '.$c->name.' masuk review';
                }
                break;
            case 'design':
                foreach ($clients as $c) {
                    $n = 0;
                    foreach ($c->slots->filter(fn ($s) => $s->copy_status === 'approved' && ! $s->designed) as $s) {
                        $s->update(['designed' => true, 'status' => 'review']);
                        $n++;
                    }
                    if ($n) $did[] = $n.' desain '.$c->name.' dirender untuk review';
                }
                break;
            case 'video':
                foreach ($clients as $c) {
                    $n = 0;
                    foreach ($c->slots->filter(fn ($s) => $s->isVideo() && $s->has_footage && ! $s->video_status) as $s) {
                        $s->update(['video_status' => 'review']);
                        $n++;
                    }
                    if ($n) $did[] = $n.' draf video '.$c->name.' siap direview';
                }
                break;
            case 'publish':
                $due = $clients->flatMap->slots->filter(fn ($s) => $s->status === 'approved' && $s->date && $s->date->lte(now()));
                if ($due->count()) $did[] = $due->count().' konten waktunya diunggah (cek akhir manusia)';
                break;
            case 'finance':
                $late = Invoice::where('status', 'unpaid')->whereDate('due_date', '<', now())->get();
                $did[] = $late->count() ? $late->count().' tagihan lewat tempo ('.\App\Support\Studio::rp($late->sum('amount')).')' : 'Tidak ada tagihan lewat tempo';
                break;
            case 'pm':
                $n = 0;
                foreach (Task::open()->whereNull('assignee_member_id')->whereNull('assignee_agent')->get() as $t) {
                    if ($id = Onboarding::pickMember($t->role)) {
                        $t->update(['assignee_member_id' => $id]);
                        $n++;
                    }
                }
                $late = Task::open()->whereDate('due', '<', now())->count();
                $did[] = $n.' tugas tanpa PIC dibagikan, '.$late.' tugas lewat tenggat';
                break;
        }

        $msg = $did ? implode('; ', $did) : 'Tidak ada antrean';
        Activity::note($msg, null, $a->key);

        return $a->name.': '.$msg;
    }
}
