<?php

namespace App\Http\Controllers;

use App\Models\Agent;
use App\Models\Client;
use App\Models\Event;
use App\Models\Task;
use App\Services\AgentStats;
use App\Support\Viewer;
use Illuminate\Http\Request;

/**
 * Ruang Tim: anggota hanya melihat pekerjaan yang ditugaskan kepadanya.
 * Agen khusus owner (Strategi & Finance) tidak ditampilkan.
 */
class TimController extends Controller
{
    public function room(string $sec = 'tugas')
    {
        abort_unless(in_array($sec, ['tugas', 'kalender', 'strategi', 'brief', 'revisi']), 404);
        $m = Viewer::member();
        $tasks = $m ? Task::with('client')->where('assignee_member_id', $m->id)->open()->orderBy('due')->get() : collect();
        $clientIds = $tasks->pluck('client_id')->filter()->unique();
        $clients = Client::whereIn('id', $clientIds)->with(['slots', 'strategies'])->get();
        $agents = Agent::visibleFor('tim');
        $data = compact('sec', 'm', 'tasks', 'clients', 'agents');
        if ($sec === 'kalender') {
            $ev = Event::with(['client', 'task'])->whereIn('client_id', $clientIds)->where('kind', '!=', 'finance')->whereBetween('date', [now()->subDay(), now()->addDays(45)])->get();
            $data['events'] = $ev->map(fn ($e) => ['ag' => $e->agentKey(), 'date' => $e->date, 'title' => $e->title, 'kind' => $e->kindLabel(), 'brand' => $e->client?->name, 'color' => $e->client?->color])
                ->concat($tasks->filter(fn ($t) => $t->due)->map(fn ($t) => ['ag' => $t->agentKey(), 'date' => $t->due, 'title' => 'Tenggat: '.$t->title, 'kind' => 'Tenggat', 'brand' => $t->client?->name, 'color' => $t->client?->color]))
                ->sortBy('date')->values();
        }
        $data['period'] = AgentStats::period();
        return view('tim.room', $data);
    }

    /** Tim memindahkan kartunya sendiri: To Do → Produce → Review, Revisi → Produce. */
    public function move(Request $r, Task $task)
    {
        $m = Viewer::member();
        abort_unless($m && $task->assignee_member_id === $m->id, 403);
        $to = $r->input('status');
        $ok = ($to === 'doing' && in_array($task->status, ['todo', 'rev'])) || ($to === 'qc' && in_array($task->status, ['todo', 'doing', 'rev']));
        abort_unless($ok, 422);
        $task->update(['status' => $to]);
        return back()->with('toast', $to === 'qc' ? 'Dikirim ke Review owner' : 'Mulai dikerjakan');
    }
}
