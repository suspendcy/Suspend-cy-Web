@php use App\Support\Studio; @endphp
<article class="prod-card" style="--cc:{{ $t->client?->color ?? '#1E3A8A' }}">
  <header><div style="min-width:0"><div class="pc-brand">{{ $t->client?->name ?? 'Internal' }}@if($t->stepName()) · {{ $t->stepName() }}@endif</div><h3>{{ $t->title }}</h3></div></header>
  <div class="note">Status: <b style="color:var(--ink)">{{ Studio::COLS[$t->status] }}</b> · Tenggat <span class="{{ $t->dueClass() }}">{{ $t->dueText() }}</span>@if($t->revisions) · ↻{{ $t->revisions }}@endif</div>
  @if($t->note)<div class="pc-note">{{ $t->note }}</div>@endif
  @if($t->checklist())<details class="pc-note"><summary>Checklist Kitab</summary><ul>@foreach($t->checklist() as $c)<li>{{ $c }}</li>@endforeach</ul></details>@endif
  <div class="toolbar">
    @if(in_array($t->status,['todo','rev']))<form method="post" action="{{ route('tim.move',$t) }}">@csrf @method('patch')<input type="hidden" name="status" value="doing"><button class="btn sm">Mulai kerjakan</button></form>@endif
    @if(in_array($t->status,['todo','doing','rev']))<form method="post" action="{{ route('tim.move',$t) }}">@csrf @method('patch')<input type="hidden" name="status" value="qc"><button class="btn sm primary">Kirim ke Review</button></form>@endif
    @if(in_array($t->status,['qc','client']))<span class="note">Menunggu {{ $t->status==='qc' ? 'review owner' : 'approval klien' }}</span>@endif
  </div>
</article>
