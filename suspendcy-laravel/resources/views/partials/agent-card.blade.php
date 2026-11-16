@php
use App\Services\AgentStats;
$rows = AgentStats::rows($a->key, $clients);
[$cls,$lbl] = AgentStats::state($a, $clients);
$tot = array_sum(array_column($rows,1)); $q = $rows[0][1] ?? 0;
$assigned = \App\Models\Task::open()->where('assignee_agent',$a->key)->count();
@endphp
<div class="tcard ag-card">
  <div class="hd"><span class="avatar ag-av">{{ $a->short }}</span><div style="flex:1;min-width:0"><b style="color:var(--ink)">{{ $a->name }}</b><div style="font-size:.8rem;color:var(--muted)"><span class="ai-badge">AI</span> {{ $a->role_label }}</div></div><span class="pill {{ $cls }}">{{ $lbl }}</span></div>
  <p class="note" style="margin:0">{{ $a->description }}</p>
  <div class="rows">
    @foreach($rows as [$l,$n])<div class="kv"><span>{{ $l }}</span><span class="num">{{ $n }}</span></div>@endforeach
    <div class="kv"><span>Kartu tugas dipegang</span><span class="num">{{ $assigned }}</span></div>
  </div>
  <div class="bar"><i style="width:{{ $tot ? round($q/$tot*100) : 0 }}%;background:var(--warn)"></i></div>
  @if(!empty($log[$a->key]))<ul class="note ag-log">@foreach($log[$a->key]->take(3) as $x)<li>{{ $x->created_at->format('H:i') }} · {{ $x->text }}</li>@endforeach</ul>@endif
  <div class="toolbar">
    <form method="post" action="{{ route('agents.toggle',$a) }}">@csrf<label class="ap-sw"><input type="checkbox" onchange="this.form.submit()" @checked($a->active)> {{ $a->active ? 'Aktif' : 'Nonaktif' }}</label></form>
    <span style="flex:1"></span>
    <form method="post" action="{{ route('agents.run',$a) }}">@csrf<button class="btn sm" @disabled(!$a->active)>Jalankan sekarang</button></form>
  </div>
</div>
