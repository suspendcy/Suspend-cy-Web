<?php

namespace App\Http\Controllers;

use App\Models\Activity;
use App\Models\Agent;
use App\Models\Client;
use App\Models\ContentSlot;
use App\Models\Event;
use App\Models\Invoice;
use App\Models\Strategy;
use App\Models\Task;
use App\Models\TeamMember;
use App\Services\AgentRunner;
use App\Services\AgentStats;
use App\Services\Onboarding;
use App\Support\Studio;
use Carbon\Carbon;
use Illuminate\Http\Request;

class OwnerController extends Controller
{
    private function working()
    {
        return Client::working()->with(['slots', 'strategies'])->orderBy('name')->get();
    }

    public function dashboard()
    {
        $clients = $this->working();
        return view('owner.dashboard', [
            'leads' => Client::where('status', 'lead')->count(),
            'active' => $clients->count(),
            'late' => Task::open()->whereDate('due', '<', now())->count(),
            'unpaid' => Invoice::where('status', 'unpaid')->sum('amount'),
            'agents' => Agent::orderBy('sort')->get(),
            'clients' => $clients,
            'tasks' => Task::open()->with(['client', 'member', 'agent'])->orderBy('due')->limit(8)->get(),
            'log' => Activity::latest()->limit(8)->get(),
        ]);
    }

    /* ---------- Tugas (papan ala Trello) ---------- */
    public function tasks(Request $r)
    {
        $q = Task::with(['client', 'member', 'agent'])->orderByRaw('due is null')->orderBy('due');
        if ($r->filled('klien')) $q->where('client_id', $r->input('klien'));
        return view('owner.tasks', ['tasks' => $q->get(), 'who' => $this->whoOptions()]);
    }

    public function whoOptions(): array
    {
        return [
            'agents' => Agent::orderBy('sort')->get(),
            'members' => TeamMember::orderBy('name')->get(),
        ];
    }

    public function taskShow(Task $task)
    {
        return view('owner.task', ['t' => $task->load(['client', 'member', 'agent']), 'who' => $this->whoOptions(), 'clients' => Client::orderBy('name')->get()]);
    }

    public function taskStore(Request $r)
    {
        $d = $r->validate(['title' => 'required|max:200', 'client_id' => 'nullable|exists:clients,id', 'role' => 'required', 'due' => 'nullable|date', 'assignee' => 'nullable|string']);
        $t = new Task(['title' => $d['title'], 'client_id' => $d['client_id'] ?? null, 'role' => $d['role'], 'due' => $d['due'] ?? now()->addDays(2), 'status' => 'todo']);
        $t->setAssignee($d['assignee'] ?? '');
        $t->save();
        return back()->with('toast', 'Tugas dibuat');
    }

    /** Ubah status (geser kartu), yang mengerjakan, atau detail. Dipanggil fetch() (JSON) atau form. */
    public function taskUpdate(Request $r, Task $task)
    {
        $d = $r->validate([
            'status' => 'nullable|in:'.implode(',', array_keys(Studio::COLS)),
            'assignee' => 'nullable|string', 'title' => 'nullable|max:200', 'due' => 'nullable|date', 'note' => 'nullable|string', 'role' => 'nullable|string',
        ]);
        if (isset($d['status']) && $d['status'] !== $task->status) {
            if ($d['status'] === 'rev') $task->revisions++;
            $task->status = $d['status'];
            $task->done_at = $d['status'] === 'done' ? now() : null;
        }
        if ($r->has('assignee')) $task->setAssignee($d['assignee'] ?? '');
        foreach (['title', 'due', 'note', 'role'] as $f) if ($r->has($f)) $task->{$f} = $d[$f];
        $task->save();
        $task->load(['member', 'agent']);
        if ($r->expectsJson()) return response()->json(['ok' => true, 'who' => $task->assigneeName(), 'ai' => (bool) $task->assignee_agent]);
        return redirect()->route('tasks')->with('toast', 'Tugas disimpan');
    }

    public function taskDestroy(Task $task)
    {
        $task->delete();
        return redirect()->route('tasks')->with('toast', 'Tugas dihapus');
    }

    /* ---------- Kalender ---------- */
    public function calendar(Request $r)
    {
        $m = Carbon::parse(($r->input('bulan') ?: now()->format('Y-m')).'-01');
        $from = $m->copy()->startOfMonth()->startOfWeek(Carbon::MONDAY);
        $to = $m->copy()->endOfMonth()->endOfWeek(Carbon::SUNDAY);
        $events = Event::with('client')->whereBetween('date', [$from, $to])->orderBy('date')->get();
        $dues = Task::open()->with('client')->whereBetween('due', [$from, $to])->get();
        return view('owner.calendar', compact('m', 'from', 'to', 'events', 'dues'));
    }

    /* ---------- Klien ---------- */
    public function clients()
    {
        return view('owner.clients', ['clients' => Client::withCount(['tasks as open_tasks' => fn ($q) => $q->where('status', '!=', 'done')])->orderBy('name')->get()]);
    }

    public function clientStore(Request $r)
    {
        $d = $r->validate(['name' => 'required|max:120', 'service' => 'required|in:'.implode(',', array_keys(Studio::SERVICES)), 'status' => 'required|in:lead,onboarding,active', 'value' => 'nullable|integer', 'handle' => 'nullable|max:60', 'contact' => 'nullable|max:60']);
        $d['value'] = $d['value'] ?? Studio::SERVICES[$d['service']]['price'];
        $c = Client::create($d + ['start_date' => now(), 'color' => Studio::PALETTE[Client::count() % count(Studio::PALETTE)]]);
        $res = Onboarding::onboard($c);
        return redirect()->route('clients.show', $c)->with('toast', $c->name.' ditambahkan: '.$res['tasks'].' tugas dan '.$res['events'].' agenda dibuat otomatis');
    }

    public function clientShow(Client $client)
    {
        $client->load(['tasks.member', 'tasks.agent', 'slots', 'strategies', 'invoices', 'events']);
        return view('owner.client', ['c' => $client, 'period' => AgentStats::period()]);
    }

    /* ---------- Tim ---------- */
    public function team(string $sec = 'anggota')
    {
        abort_unless(in_array($sec, ['anggota', 'tugas', 'kalender', 'strategi', 'kpi']), 404);
        $clients = $this->working();
        $agents = Agent::orderBy('sort')->get();
        $data = ['sec' => $sec, 'agents' => $agents, 'clients' => $clients, 'period' => AgentStats::period()];
        if ($sec === 'anggota') {
            $data['members'] = TeamMember::withCount(['tasks as open_count' => fn ($q) => $q->where('status', '!=', 'done'), 'tasks as late_count' => fn ($q) => $q->where('status', '!=', 'done')->whereDate('due', '<', now())])->orderBy('name')->get();
            $data['log'] = Activity::whereNotNull('agent_key')->latest()->limit(30)->get()->groupBy('agent_key');
        }
        if ($sec === 'tugas') {
            $data['tasks'] = Task::with(['client', 'member', 'agent'])->orderByRaw('due is null')->orderBy('due')->get();
            $data['who'] = $this->whoOptions();
        }
        if ($sec === 'kalender') {
            $data['events'] = Event::with(['client', 'task'])->whereBetween('date', [now()->subDays(7), now()->addDays(30)])->orderBy('date')->get();
        }
        if ($sec === 'kpi') {
            $data['members'] = TeamMember::orderBy('name')->get()->map(function ($m) {
                $done = $m->tasks()->where('status', 'done')->whereMonth('done_at', now()->month)->get();
                $ot = $done->count() ? $done->filter(fn ($t) => ! $t->due || $t->done_at->lte($t->due))->count() / $done->count() * 100 : null;
                $rv = $done->count() ? $done->avg('revisions') : null;
                $score = $ot === null ? null : (int) round(min(1, $ot / 90) * 70 + ($rv <= 2 ? 30 : max(0, 30 - ($rv - 2) * 15)));
                return compact('m', 'done', 'ot', 'rv', 'score');
            });
        }
        return view('owner.team', $data);
    }

    public function memberStore(Request $r)
    {
        $d = $r->validate(['name' => 'required|max:80', 'role' => 'required|in:'.implode(',', array_keys(Studio::ROLES)), 'capacity' => 'nullable|integer|min:1|max:40', 'email' => 'nullable|email']);
        $d['capacity'] = $d['capacity'] ?? 8;
        TeamMember::create($d + ['color' => Studio::PALETTE[TeamMember::count() % count(Studio::PALETTE)]]);
        return back()->with('toast', $d['name'].' ditambahkan');
    }

    public function memberUpdate(Request $r, TeamMember $member)
    {
        $member->update($r->validate(['status' => 'required|in:available,busy,leave']));
        return back()->with('toast', 'Status '.$member->name.' diperbarui');
    }

    public function agentRun(Agent $agent)
    {
        return back()->with('toast', AgentRunner::run($agent));
    }

    public function agentToggle(Agent $agent)
    {
        $agent->update(['active' => ! $agent->active]);
        return back()->with('toast', $agent->name.($agent->active ? ' aktif' : ' dinonaktifkan'));
    }

    /* ---------- Strategi ---------- */
    public function strategy()
    {
        return view('owner.strategy', ['clients' => $this->working()->where('service', 'smm'), 'period' => AgentStats::period()]);
    }

    public function strategyApprove(Strategy $strategy)
    {
        $strategy->update(['status' => 'approved']);
        Activity::note('Strategi '.$strategy->client->name.' disetujui (Gerbang 1)', $strategy->client_id);
        return back()->with('toast', 'Strategi disetujui. Agen Copywriter bisa mulai menulis.');
    }

    /** Aksi cepat persetujuan slot konten (copy disetujui / klien setujui desain / footage masuk / tayang). */
    public function slotsAction(Request $r, Client $client)
    {
        $a = $r->input('aksi');
        $n = match ($a) {
            'copy' => $client->slots()->where('copy_status', 'review')->update(['copy_status' => 'approved']),
            'desain' => $client->slots()->where('status', 'review')->update(['status' => 'approved']),
            'footage' => $client->slots()->whereIn('type', ['reels', 'ads'])->where('has_footage', false)->update(['has_footage' => true]),
            'video' => $client->slots()->where('video_status', 'review')->update(['video_status' => 'approved']),
            'tayang' => $client->slots()->where('status', 'approved')->whereDate('date', '<=', now())->update(['status' => 'published']),
            default => 0,
        };
        return back()->with('toast', $n.' slot diperbarui');
    }

    /* ---------- Keuangan ---------- */
    public function finance()
    {
        return view('owner.finance', ['invoices' => Invoice::with('client')->orderBy('due_date')->get()]);
    }

    public function invoicePaid(Invoice $invoice)
    {
        $invoice->update(['status' => 'paid', 'paid_at' => now()]);
        Activity::note('Pembayaran diterima: '.$invoice->no.' '.Studio::rp($invoice->amount), $invoice->client_id, 'finance');
        return back()->with('toast', 'Invoice '.$invoice->no.' lunas');
    }

    public function settings()
    {
        return view('owner.settings', ['agents' => Agent::orderBy('sort')->get(), 'members' => TeamMember::orderBy('name')->get()]);
    }
}
