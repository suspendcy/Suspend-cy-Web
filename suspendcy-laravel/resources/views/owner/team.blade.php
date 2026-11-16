@php
use App\Support\Studio; use App\Services\AgentStats;
$subnav = collect([['anggota','Anggota'],['tugas','Tugas'],['kalender','Kalender'],['strategi','Strategi'],['kpi','Skor KPI']])->map(fn($x)=>[route('team',$x[0]),$x[1],$sec===$x[0]])->all();
@endphp
<x-layout title="Tim" :subnav="$subnav">
@if($sec==='anggota')
  <div class="panel ap ag"><div class="panel-h"><h2>Agen AI per peran</h2><small>Jalankan otomatis tiap 15 menit lewat <code>php artisan agents:run</code> (scheduler)</small></div>
    <p class="note">Setiap peran punya agen sendiri dengan antrean sendiri. Agen juga mengerjakan kartu tugas yang ditugaskan kepadanya di papan Tugas, lalu memindahkannya ke kolom Review. Gerbang persetujuan tetap di tangan manusia.</p>
    <h3 style="margin:6px 0">Posisi produksi per klien</h3>
    @if($clients->count())
    <div class="tbl-wrap"><table class="ag-pipe"><thead><tr><th>Klien</th><th>Intake</th><th>Strategi</th><th>Copy</th><th>Desain</th><th>Video</th><th>Review klien</th><th>Tayang</th></tr></thead><tbody>
      @foreach($clients as $c) @php $sl=$c->slots->filter(fn($s)=>$s->pillar); $n=$sl->count(); $st=$c->strategyFor($period); $vid=$sl->filter->isVideo(); $frac=fn($x)=>$n ? '<span class="pill '.($x>=$n?'p-ok':($x?'p-warn':'')).'">'.$x.'/'.$n.'</span>' : '<span class="pill">–</span>'; @endphp
        <tr><td><b>{{ $c->name }}</b><div class="note">{{ $c->serviceName() }}</div></td>
          <td>{!! $c->spec_ready ? '<span class="pill p-ok">Selesai</span>' : '<span class="pill p-warn">Antre</span>' !!}</td>
          <td>{!! $c->service!=='smm' ? '<span class="pill">–</span>' : (!$st ? '<span class="pill p-warn">Antre</span>' : ($st->status==='approved' ? '<span class="pill p-ok">Disetujui</span>' : '<span class="pill p-blue">Gerbang 1</span>')) !!}</td>
          <td>{!! $frac($sl->where('copy_status','approved')->count()) !!}</td>
          <td>{!! $frac($sl->where('designed',true)->count()) !!}</td>
          <td>{!! $vid->count() ? '<span class="pill">'.$vid->where('video_status','approved')->count().'/'.$vid->count().'</span>' : '<span class="pill">–</span>' !!}</td>
          <td>{!! $frac($sl->whereIn('status',['approved','published'])->count()) !!}</td>
          <td>{!! $frac($sl->where('status','published')->count()) !!}</td></tr>
      @endforeach
    </tbody></table></div>
    @else <div class="empty">Belum ada klien aktif.</div> @endif
    <div class="tgrid" style="margin-top:12px">@foreach($agents as $a) @include('partials.agent-card',['a'=>$a,'clients'=>$clients,'log'=>$log]) @endforeach</div>
  </div>
  <div class="panel"><div class="panel-h"><h2>Anggota tim</h2><small>Tugas otomatis dibagi ke peran yang cocok dan beban paling ringan</small></div>
    <div class="tgrid">@foreach($members as $m) @php $pct=min(100,$m->open_count/max(1,$m->capacity)*100); @endphp
      <div class="tcard"><div class="hd"><span class="avatar" style="background:{{ $m->color }}">{{ $m->initials() }}</span><div style="flex:1;min-width:0"><b style="color:var(--ink)">{{ $m->name }}</b><div style="font-size:.8rem;color:var(--muted)">{{ $m->roleNames() }}</div></div>
        <form method="post" action="{{ route('members.update',$m) }}">@csrf @method('patch')<select class="inp" name="status" style="width:auto;height:30px" onchange="this.form.submit()">@foreach(['available'=>'Siap','busy'=>'Penuh','leave'=>'Cuti'] as $k=>$v)<option value="{{ $k }}" @selected($m->status===$k)>{{ $v }}</option>@endforeach</select></form></div>
        <div><div class="kv"><span>Beban</span><span class="num">{{ $m->open_count }} / {{ $m->capacity }} tugas @if($m->late_count)· <b style="color:var(--bad)">{{ $m->late_count }} telat</b>@endif</span></div>
          <div class="bar" style="margin-top:4px"><i style="width:{{ $pct }}%;background:{{ $pct>=100?'var(--bad)':($pct>=75?'var(--warn)':'var(--blue)') }}"></i></div></div>
        <form method="post" action="{{ route('view-as') }}">@csrf<input type="hidden" name="as" value="tim"><input type="hidden" name="member" value="{{ $m->id }}"><button class="btn sm ghost">Lihat Ruang Tim-nya</button></form>
      </div>@endforeach</div>
    <details><summary class="btn">+ Anggota tim</summary>
      <form method="post" action="{{ route('members.store') }}" class="form" style="margin-top:8px">@csrf
        <div class="field"><label>Nama</label><input class="inp" name="name" required></div>
        <div class="field"><label>Peran utama</label><select class="inp" name="role">@foreach(Studio::ROLES as $k=>$v)<option value="{{ $k }}">{{ $v }}</option>@endforeach</select></div>
        <div class="field"><label>Kapasitas tugas aktif</label><input class="inp" type="number" name="capacity" value="8"></div>
        <div class="field"><label>Email</label><input class="inp" type="email" name="email"></div>
        <div class="full toolbar"><button class="btn primary">Simpan</button></div>
      </form></details>
  </div>
@elseif($sec==='tugas')
  <p class="note">Alur kerja ala Trello: geser kartu antar-kolom. Pilih Agen AI atau anggota tim di bagian <b>yang mengerjakan</b> (agen yang sesuai peran tugas ada di urutan teratas). {{ $tasks->where('status','!=','done')->whereNotNull('assignee_agent')->count() }} tugas terbuka sedang dikerjakan Agen AI.</p>
  @include('partials.board')
@elseif($sec==='kalender')
  <p class="note">Agenda 7 hari ke belakang sampai 30 hari ke depan, dibagi per Agen AI. Kalender lengkap ada di menu Kalender.</p>
  <div class="board ag-cols">@foreach($agents as $a) @php $L=$events->filter(fn($e)=>$e->agentKey()===$a->key); @endphp
    <div class="col ag-col">@include('partials.agent-head',['a'=>$a,'n'=>$L->count()])
      @forelse($L as $e) @php $d=(int)now()->startOfDay()->diffInDays($e->date,false); @endphp
        <div class="card" style="--cc:{{ $e->client?->color ?? $e->kindColor() }};cursor:default"><div class="t">{{ $e->title }}</div><div class="m"><span class="pill">{{ $e->kindLabel() }}</span><span class="due {{ $d<0?'late':($d<=1?'soon':'') }}" style="margin-left:auto">{{ $d===0?'hari ini':($d===1?'besok':$e->date->translatedFormat('j M')) }}</span></div></div>
      @empty<div class="note" style="padding:8px 4px">Kosong</div>@endforelse
    </div>@endforeach</div>
@elseif($sec==='strategi')
  @include('partials.agent-strat',['agents'=>$agents,'clients'=>$clients])
@else
  <div class="panel"><div class="panel-h"><h2>Skor KPI bulan ini</h2><small>Dari tugas selesai: tepat waktu dan putaran revisi</small></div>
    <div class="tbl-wrap"><table><thead><tr><th>Nama</th><th>Peran</th><th class="r">Selesai</th><th class="r">Tepat waktu</th><th class="r">Revisi rata-rata</th><th class="r">Nilai</th></tr></thead><tbody>
      @foreach($members as $k) @php $g=$k['score']===null?'–':($k['score']>=90?'A':($k['score']>=80?'B':($k['score']>=70?'C':'D'))); @endphp
        <tr><td>{{ $k['m']->name }}</td><td>{{ $k['m']->roleNames() }}</td><td class="r">{{ $k['done']->count() }}</td><td class="r">{{ $k['ot']===null?'–':round($k['ot']).'%' }}</td><td class="r">{{ $k['rv']===null?'–':number_format($k['rv'],1,',','.') }}</td><td class="r"><span class="pill {{ ['A'=>'p-ok','B'=>'p-blue','C'=>'p-warn','D'=>'p-bad'][$g] ?? '' }}">{{ $g }}{{ $k['score']!==null?' · '.$k['score']:'' }}</span></td></tr>
      @endforeach
    </tbody></table></div></div>
@endif
</x-layout>
