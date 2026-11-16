<x-layout title="Dashboard">
  <div class="grid g-kpi">
    <div class="kpi"><small>Calon klien</small><b>{{ $leads }}</b><span>status lead</span></div>
    <div class="kpi"><small>Proyek berjalan</small><b>{{ $active }}</b><span>aktif & onboarding</span></div>
    <div class="kpi {{ $late ? 'alert' : '' }}"><small>Tugas telat</small><b>{{ $late }}</b><span>lewat tenggat</span></div>
    <div class="kpi"><small>Belum dibayar</small><b>{{ \App\Support\Studio::rp($unpaid) }}</b><span>invoice terbuka</span></div>
  </div>
  <div class="grid g-2">
    <div class="panel ap"><div class="panel-h"><h2>Agen AI</h2><small><a href="{{ route('team','anggota') }}">Kelola di Tim → Anggota</a></small></div>
      <p class="note">Tiap peran punya agen sendiri. Agen bekerja dari antreannya dan dari kartu tugas yang ditugaskan kepadanya, lalu berhenti di kolom Review untuk dicek manusia.</p>
      <div class="rows">@foreach($agents as $a) @php [$c,$l] = \App\Services\AgentStats::state($a,$clients); @endphp
        <div class="row"><div class="grow"><div class="t"><span class="ai-badge">AI</span> {{ $a->name }} <span class="pill {{ $c }}">{{ $l }}</span></div><div class="s">{{ $a->role_label }}</div></div>
          <form method="post" action="{{ route('agents.run',$a) }}">@csrf<button class="btn sm" @disabled(!$a->active)>Jalankan</button></form></div>
      @endforeach</div>
    </div>
    <div class="panel"><div class="panel-h"><h2>Tugas terdekat</h2><small><a href="{{ route('tasks') }}">Semua tugas →</a></small></div>
      <div class="rows">@forelse($tasks as $t)
        <a class="row" href="{{ route('tasks.show',$t) }}" style="text-decoration:none"><div class="grow"><div class="t">{{ $t->title }}</div><div class="s">{{ $t->client?->name ?? 'Internal' }} · {{ \App\Support\Studio::COLS[$t->status] }} · {{ $t->assigneeName() ?? 'belum ada PIC' }}</div></div><span class="due {{ $t->dueClass() }}">{{ $t->dueText() }}</span></a>
      @empty<div class="empty">Tidak ada tugas terbuka.</div>@endforelse</div>
      <h3 style="margin-top:8px">Aktivitas terakhir</h3>
      <ul class="note" style="margin:0;padding-left:18px">@foreach($log as $x)<li>{{ $x->created_at->format('j M H:i') }} · {{ $x->text }}</li>@endforeach</ul>
    </div>
  </div>
</x-layout>
