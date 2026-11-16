@php use App\Support\Studio; $st = $c->strategyFor($period); @endphp
<x-layout :title="$c->name">
  <div class="grid g-kpi">
    <div class="kpi"><small>Layanan</small><b style="font-size:1rem">{{ $c->serviceName() }}</b><span>{{ Studio::STATUS[$c->status][0] }}</span></div>
    <div class="kpi"><small>Tugas terbuka</small><b>{{ $c->tasks->where('status','!=','done')->count() }}</b><span>dari {{ $c->tasks->count() }}</span></div>
    <div class="kpi"><small>Creative Spec</small><b style="font-size:1rem">{{ $c->spec_ready ? 'Siap' : 'Belum' }}</b><span>Agen Intake</span></div>
    <div class="kpi"><small>Strategi {{ $period }}</small><b style="font-size:1rem">{{ $st ? ($st->status==='approved' ? 'Disetujui' : 'Gerbang 1') : 'Belum ada' }}</b><span>Agen Strategi</span></div>
  </div>
  @if($c->slots->count())
  <div class="panel"><div class="panel-h"><h2>Slot konten</h2><small>Alur: strategi → copy → desain/video → persetujuan klien → tayang</small></div>
    <div class="toolbar">
      @foreach(['copy'=>'Setujui copy yang direview','desain'=>'Klien setujui desain','footage'=>'Footage video masuk','video'=>'Setujui video','tayang'=>'Tandai sudah tayang'] as $k=>$l)
        <form method="post" action="{{ route('clients.slots',$c) }}">@csrf<input type="hidden" name="aksi" value="{{ $k }}"><button class="btn sm">{{ $l }}</button></form>
      @endforeach
    </div>
    <div class="tbl-wrap"><table><thead><tr><th>#</th><th>Jenis</th><th>Pilar</th><th>Tayang</th><th>Copy</th><th>Desain</th><th>Video</th><th>Status</th></tr></thead><tbody>
      @foreach($c->slots as $s)<tr><td>{{ $s->idx+1 }}</td><td>{{ ucfirst($s->type) }}</td><td>{{ $s->pillar ?? '–' }}</td><td>{{ $s->date?->translatedFormat('j M') }}</td><td>{{ $s->copy_status }}</td><td>{{ $s->designed ? 'ya' : '–' }}</td><td>{{ $s->isVideo() ? ($s->video_status ?? ($s->has_footage ? 'footage' : 'menunggu')) : '–' }}</td><td>{{ $s->status }}</td></tr>@endforeach
    </tbody></table></div>
  </div>
  @endif
  <div class="panel"><div class="panel-h"><h2>Tugas</h2><small><a href="{{ route('tasks',['klien'=>$c->id]) }}">Buka di papan →</a></small></div>
    <div class="tbl-wrap"><table><thead><tr><th>Tugas</th><th>Status</th><th>Dikerjakan</th><th>Tenggat</th></tr></thead><tbody>
      @foreach($c->tasks->sortBy('due') as $t)<tr><td><a href="{{ route('tasks.show',$t) }}">{{ $t->title }}</a></td><td>{{ Studio::COLS[$t->status] }}</td><td>@if($t->assignee_agent)<span class="ai-badge">AI</span> @endif{{ $t->assigneeName() ?? '–' }}</td><td class="{{ $t->dueClass() }}">{{ $t->dueText() }}</td></tr>@endforeach
    </tbody></table></div>
  </div>
</x-layout>
