@php use App\Support\Studio; $prev = $m->copy()->subMonth()->format('Y-m'); $next = $m->copy()->addMonth()->format('Y-m'); @endphp
<x-layout title="Kalender">
  <div class="toolbar"><a class="btn sm" href="?bulan={{ $prev }}">‹</a><b style="color:var(--ink)">{{ $m->translatedFormat('F Y') }}</b><a class="btn sm" href="?bulan={{ $next }}">›</a><a class="btn sm ghost" href="{{ route('calendar') }}">Hari ini</a>
    <span style="flex:1"></span>@foreach(Studio::EKINDS as $k=>[$l,$c])<span class="pill"><i style="width:8px;height:8px;border-radius:50%;background:{{ $c }};display:inline-block"></i>{{ $l }}</span>@endforeach</div>
  <div class="cal">
    @foreach(['Sen','Sel','Rab','Kam','Jum','Sab','Min'] as $h)<div class="dh">{{ $h }}</div>@endforeach
    @for($d = $from->copy(); $d->lte($to); $d->addDay())
      @php $ds = $d->toDateString(); $ev = $events->filter(fn($e)=>$e->date->toDateString()===$ds); $du = $dues->filter(fn($t)=>$t->due->toDateString()===$ds); @endphp
      <div class="d {{ $d->month !== $m->month ? 'out' : '' }} {{ $d->isToday() ? 'today' : '' }}"><span class="n">{{ $d->day }}</span>
        @foreach($ev as $e)<span class="ev" style="--cc:{{ $e->client?->color ?? $e->kindColor() }}" title="{{ $e->kindLabel() }} · {{ $e->title }}">{{ $e->title }}</span>@endforeach
        @foreach($du as $t)<a class="ev k-task" href="{{ route('tasks.show',$t) }}" style="--cc:{{ $t->client?->color ?? 'var(--muted)' }}" title="Tenggat · {{ $t->title }}">{{ $t->title }}</a>@endforeach
      </div>
    @endfor
  </div>
</x-layout>
