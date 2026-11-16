@php
use App\Support\Studio; use App\Support\Viewer;
$titles = ['tugas'=>'Tugas','kalender'=>'Kalender','strategi'=>'Strategi','brief'=>'Brief & aset','revisi'=>'Review & revisi'];
@endphp
<x-layout :title="$titles[$sec]">
  <div class="panel prod-intro"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center">
    <div><h2>Halo, {{ trim(\Illuminate\Support\Str::afterLast($m?->name ?? 'tim', '·')) }}</h2><p class="note" style="margin-top:4px">{{ $m?->roleNames() }} · Yang tampil di sini hanya pekerjaan yang ditugaskan ke Anda.</p></div>
    @if(Viewer::previewing())<span class="pill p-warn">Pratinjau owner</span>@endif</div></div>

  @if(!$m)
    <div class="empty"><b>Akun ini belum terhubung ke anggota tim</b><p>Minta owner menghubungkan akun Anda ke data anggota tim.</p></div>
  @elseif($sec==='tugas')
    <p class="note" style="margin:0">Alur kerja tugas Anda: To Do List → Produce → Review → Revisi → Approval. Pindahkan kartu lewat tombol di tiap kartu.</p>
    <div class="board tim-board">@foreach(Studio::COLS as $col=>$label) @continue($col==='done') @php $L=$tasks->where('status',$col); @endphp
      <div class="col"><div class="col-h">{{ $label }}<span>{{ $L->count() }}</span></div>
        @foreach($L as $t) @include('partials.tim-card',['t'=>$t]) @endforeach
      </div>@endforeach</div>
  @elseif($sec==='kalender')
    @if($events->isEmpty())<div class="empty"><b>Kalender Anda kosong</b><p>Jadwal rapat, syuting, dan posting untuk klien yang Anda tangani muncul di sini.</p></div>
    @else
    <p class="note" style="margin:0">Jadwal klien yang Anda tangani, dibagi per Agen AI.</p>
    <div class="board ag-cols">@foreach($agents as $a) @php $L=$events->filter(fn($e)=>($agents->contains('key',$e['ag'])?$e['ag']:'pm')===$a->key); @endphp
      <div class="col ag-col">@include('partials.agent-head',['a'=>$a,'n'=>$L->count()])
        @forelse($L as $e) @php $d=(int)now()->startOfDay()->diffInDays($e['date'],false); @endphp
          <div class="card" style="--cc:{{ $e['color'] ?? 'var(--blue)' }};cursor:default"><div class="t">{{ $e['title'] }}</div><div class="m"><span class="pill">{{ $e['kind'] }}</span>@if($e['brand'])<span>{{ $e['brand'] }}</span>@endif<span class="due {{ $d<0?'late':($d<=1?'soon':'') }}" style="margin-left:auto">{{ $d===0?'hari ini':($d===1?'besok':$e['date']->translatedFormat('j M')) }}</span></div></div>
        @empty<div class="note" style="padding:8px 4px">Kosong</div>@endforelse
      </div>@endforeach</div>
    @endif
  @elseif($sec==='strategi')
    @include('partials.agent-strat',['agents'=>$agents,'clients'=>$clients])
  @elseif($sec==='brief')
    <div class="prod-grid">@forelse($clients as $c)
      <article class="prod-card" style="--cc:{{ $c->color }}"><header><div style="display:flex;gap:10px;align-items:center;min-width:0"><span class="avatar" style="width:40px;height:40px;background:{{ $c->color }}">{{ Studio::initials($c->name) }}</span><div><h3>{{ $c->name }}</h3><div class="pc-brand">{{ $c->handle }}</div></div></div></header>
        @if($c->brand_voice)<div class="pc-note"><b>Suara brand</b>{{ $c->brand_voice }}</div>@endif
        @foreach($tasks->where('client_id',$c->id) as $t)<div class="pc-note"><b>{{ $t->title }}</b>{!! $t->note ? e($t->note) : '<span style="color:var(--muted)">Belum ada brief tertulis. Tanyakan ke PM.</span>' !!}</div>@endforeach
      </article>
    @empty<div class="empty"><b>Belum ada brief</b><p>Brief dan aset brand muncul untuk klien yang Anda tangani.</p></div>@endforelse</div>
  @else
    @php $rev=$tasks->where('status','rev'); @endphp
    @if($rev->isEmpty())<div class="empty"><b>Tidak ada revisi yang menunggu</b><p>Catatan revisi dari owner atau klien muncul di sini.</p></div>
    @else <p class="note" style="margin:0">Revisi dari klien atau owner. Kerjakan sesuai catatan, lalu kirim lagi ke Review.</p><div class="prod-grid">@foreach($rev as $t) @include('partials.tim-card',['t'=>$t]) @endforeach</div>@endif
  @endif
</x-layout>
