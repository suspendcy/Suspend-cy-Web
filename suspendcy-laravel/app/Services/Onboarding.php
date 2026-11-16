<?php

namespace App\Services;

use App\Models\Activity;
use App\Models\Client;
use App\Models\ContentSlot;
use App\Models\Event;
use App\Models\Invoice;
use App\Models\Task;
use App\Models\TeamMember;
use App\Support\Studio;
use Carbon\Carbon;

/**
 * Saat klien masuk: buat 16 langkah alur kerja + tugas produksi per layanan,
 * agenda kalender, slot konten (SMM), dan invoice DP/pelunasan. Sama seperti prototipe.
 */
class Onboarding
{
    public static function addWorkdays(Carbon $d, int $n): Carbon
    {
        $d = $d->copy();
        while ($n > 0) {
            $d->addDay();
            if (! $d->isWeekend()) $n--;
        }
        return $d;
    }

    /** Anggota dengan peran cocok dan beban paling ringan (bukan yang cuti). */
    public static function pickMember(string $role): ?int
    {
        $pool = TeamMember::where('status', '!=', 'leave')->withCount(['tasks as open_count' => fn ($q) => $q->where('status', '!=', 'done')])->get();
        $m = $pool->filter(fn ($m) => $m->hasRole($role))->sortBy('open_count')->first()
            ?? $pool->filter(fn ($m) => $m->hasRole('pm') || $m->hasRole('dir'))->sortBy('open_count')->first();
        return $m?->id;
    }

    public static function onboard(Client $c): array
    {
        $svc = Studio::SERVICES[$c->service] ?? Studio::SERVICES['smm'];
        $full = $c->status !== 'lead';
        $last = $full ? count(Studio::STEPS) - 1 : 3;
        $date = Carbon::parse($c->start_date ?? now())->startOfDay();
        if ($full) $date = $date->copy()->subWeekdays(6); // langkah penjualan sudah lewat
        $dates = [];
        $nTasks = 0;
        $nEvents = 0;

        foreach (Studio::STEPS as $i => $st) {
            if ($i > $last) break;
            $date = self::addWorkdays($date, ($svc['monthly'] && isset($svc['offs'][$i])) ? $svc['offs'][$i] : $st['off']);
            $dates[$i] = $date->copy();
            $role = $st['role'] === 'crew' ? $svc['crew'] : ($st['role'] === 'edit' ? $svc['edit'] : $st['role']);
            $done = $full && $i < 3;
            $task = Task::create([
                'client_id' => $c->id, 'title' => $st['n'], 'step' => $i, 'phase' => $st['p'], 'role' => $role,
                'assignee_member_id' => self::pickMember($role), 'due' => $date, 'status' => $done ? 'done' : 'todo',
                'done_at' => $done ? $date : null, 'auto' => true,
            ]);
            $nTasks++;
            if ($st['ev']) {
                Event::create(['client_id' => $c->id, 'task_id' => $task->id, 'date' => $date, 'title' => $st['n'].' · '.$c->name, 'kind' => $st['ev']]);
                $nEvents++;
            }
        }

        if ($full) {
            foreach ($svc['extra'] as [$title, $role, $step]) {
                Task::create([
                    'client_id' => $c->id, 'title' => $title, 'step' => $step, 'phase' => Studio::STEPS[$step]['p'], 'role' => $role,
                    'assignee_member_id' => self::pickMember($role), 'due' => $dates[$step] ?? now(), 'status' => 'todo', 'auto' => true,
                ]);
                $nTasks++;
            }
            $price = $c->value ?: $svc['price'];
            Invoice::create(['client_id' => $c->id, 'no' => 'INV-'.$c->id.'-01', 'description' => 'DP 50% · '.$svc['n'], 'amount' => (int) round($price / 2), 'due_date' => $dates[3] ?? now()]);
            Invoice::create(['client_id' => $c->id, 'no' => 'INV-'.$c->id.'-02', 'description' => 'Pelunasan · '.$svc['n'], 'amount' => (int) round($price / 2), 'due_date' => $dates[15] ?? now()->addMonth()]);
            if ($c->service === 'smm') $nEvents += self::planFeed($c, $dates[12] ?? now()->addMonth());
        }

        Activity::note(($full ? $c->name.' langsung aktif: ' : 'Lead baru '.$c->name.': ').$nTasks.' tugas dan '.$nEvents.' agenda dibuat otomatis', $c->id);

        return ['tasks' => $nTasks, 'events' => $nEvents];
    }

    /** 15 slot konten bulan ini (feed/carousel/reels) + agenda posting. */
    public static function planFeed(Client $c, Carbon $from): int
    {
        $mix = ['carousel', 'reels', 'feed', 'carousel', 'reels', 'feed', 'carousel', 'reels', 'feed', 'carousel', 'reels', 'feed', 'carousel', 'reels', 'feed'];
        $d = $from->copy();
        foreach ($mix as $i => $type) {
            $d = self::addWorkdays($d, 2);
            ContentSlot::create(['client_id' => $c->id, 'idx' => $i, 'type' => $type, 'date' => $d]);
            Event::create(['client_id' => $c->id, 'date' => $d, 'title' => 'Posting '.ucfirst($type).' · '.$c->name, 'kind' => 'post']);
        }
        return count($mix);
    }
}
