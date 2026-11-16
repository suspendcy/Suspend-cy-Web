@php use App\Services\AgentStats; @endphp
@if(!$clients->count())<div class="empty"><b>Belum ada ringkasan strategi</b><p>Posisi strategi & produksi per Agen AI muncul untuk klien yang ditangani.</p></div>
@else
<p class="note">Posisi strategi & produksi tiap klien menurut agen yang memegangnya (periode {{ AgentStats::period() }}).</p>
<div class="board ag-cols">@foreach($agents as $a) @php $cards=$clients->map(fn($c)=>['c'=>$c,'rows'=>AgentStats::rows($a->key,collect([$c]))]); $n=$cards->filter(fn($x)=>array_sum(array_column($x['rows'],1)))->count(); @endphp
  <div class="col ag-col">@include('partials.agent-head',['a'=>$a,'n'=>$n])
    @foreach($cards as $x) @php $c=$x['c']; $st=$c->strategyFor(AgentStats::period()); @endphp
      <div class="card" style="--cc:{{ $c->color }};cursor:default"><div class="t">{{ $c->name }}</div>
        @if($a->key==='intake')<div class="m">{{ $c->spec_ready ? 'Creative Spec siap' : 'Intake belum jalan' }}</div>@endif
        @if($a->key==='strategy')<div class="m">@if($st && $st->pillars)@foreach($st->pillars as $p)<span class="pill">{{ $p['name'] }}</span>@endforeach @else {{ $c->service==='smm' ? 'Belum ada strategi periode ini' : 'Bukan paket social media' }} @endif</div>@endif
        @foreach($x['rows'] as [$l,$v])<div class="kv"><span>{{ $l }}</span><span class="num">{{ $v }}</span></div>@endforeach
      </div>
    @endforeach
  </div>@endforeach</div>
@endif
