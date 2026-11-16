<?php

namespace App\Services;

use App\Models\Agent;
use App\Models\Client;
use App\Models\Invoice;
use App\Models\Task;
use Illuminate\Support\Collection;

/**
 * Angka per Agen AI untuk satu atau beberapa klien (kartu agen, kolom Strategi per agen).
 */
class AgentStats
{
    public static function period(): string
    {
        return now()->format('Y-m');
    }

    /** @param Collection<int,Client> $clients  @return array<int,array{0:string,1:int}> */
    public static function rows(string $key, Collection $clients): array
    {
        $ids = $clients->pluck('id');
        $slots = $clients->flatMap->slots->filter(fn ($s) => $s->pillar);
        $p = self::period();
        $smm = $clients->where('service', 'smm');
        $cnt = fn ($list, $fn) => $list->filter($fn)->count();

        return match ($key) {
            'intake' => [['Antre', $cnt($clients, fn ($c) => ! $c->spec_ready)], ['Spec siap', $cnt($clients, fn ($c) => $c->spec_ready)]],
            'strategy' => [
                ['Antre', $cnt($smm, fn ($c) => $c->spec_ready && ! $c->strategyFor($p))],
                ['Gerbang 1', $cnt($smm, fn ($c) => optional($c->strategyFor($p))->status === 'draft')],
                ['Disetujui', $cnt($smm, fn ($c) => optional($c->strategyFor($p))->status === 'approved')],
            ],
            'copy' => [
                ['Perlu ditulis', $cnt($slots, fn ($s) => in_array($s->copy_status, ['none', 'changes']))],
                ['Review', $cnt($slots, fn ($s) => $s->copy_status === 'review')],
                ['Disetujui', $cnt($slots, fn ($s) => $s->copy_status === 'approved')],
            ],
            'design' => [
                ['Antre', $cnt($slots, fn ($s) => $s->copy_status === 'approved' && ! $s->designed)],
                ['Berdesain', $cnt($slots, fn ($s) => $s->designed)],
                ['Disetujui klien', $cnt($slots, fn ($s) => in_array($s->status, ['approved', 'published']))],
            ],
            'video' => [
                ['Menunggu footage', $cnt($slots, fn ($s) => $s->isVideo() && ! $s->has_footage)],
                ['Antre edit', $cnt($slots, fn ($s) => $s->isVideo() && $s->has_footage && ! $s->video_status)],
                ['Review', $cnt($slots, fn ($s) => $s->video_status === 'review')],
                ['Disetujui', $cnt($slots, fn ($s) => $s->video_status === 'approved')],
            ],
            'mock3d' => [
                ['Tugas 3D terbuka', Task::whereIn('client_id', $ids)->open()->where('role', '3d')->count()],
                ['Review', Task::whereIn('client_id', $ids)->where('role', '3d')->whereIn('status', ['qc', 'client'])->count()],
            ],
            'publish' => [
                ['Siap tayang', $cnt($slots, fn ($s) => $s->status === 'approved')],
                ['Waktunya unggah', $cnt($slots, fn ($s) => $s->status === 'approved' && $s->date && $s->date->lte(now()))],
                ['Tayang', $cnt($slots, fn ($s) => $s->status === 'published')],
            ],
            'finance' => [
                ['Belum lunas', Invoice::whereIn('client_id', $ids)->where('status', 'unpaid')->count()],
                ['Lewat tempo', Invoice::whereIn('client_id', $ids)->where('status', 'unpaid')->whereDate('due_date', '<', now())->count()],
            ],
            'pm' => [
                ['Tugas terbuka', Task::whereIn('client_id', $ids)->open()->count()],
                ['Telat', Task::whereIn('client_id', $ids)->open()->whereDate('due', '<', now())->count()],
                ['Tanpa PIC', Task::whereIn('client_id', $ids)->open()->whereNull('assignee_member_id')->whereNull('assignee_agent')->count()],
            ],
            default => [],
        };
    }

    /** Status kartu agen: Bekerja/Antre/Menunggu manusia/Siaga. */
    public static function state(Agent $a, Collection $clients): array
    {
        if (! $a->active) return ['', 'Nonaktif'];
        $assigned = Task::open()->where('assignee_agent', $a->key)->whereIn('status', ['todo', 'doing'])->count();
        $rows = self::rows($a->key, $clients);
        $queue = ($rows[0][1] ?? 0) + $assigned;
        if ($queue) return ['p-warn', 'Antre'];
        if (array_sum(array_column(array_slice($rows, 1, 1), 1))) return ['', 'Menunggu manusia'];
        return ['p-ok', 'Siaga'];
    }
}
