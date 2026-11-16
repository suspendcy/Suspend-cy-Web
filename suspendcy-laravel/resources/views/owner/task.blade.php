@php use App\Support\Studio; @endphp
<x-layout title="Detail tugas">
  <div class="panel" style="max-width:760px">
    <div class="panel-h"><h2>{{ $t->title }}</h2><small>{{ $t->client?->name ?? 'Internal' }}@if($t->stepName()) · tahap {{ $t->step+1 }}: {{ $t->stepName() }}@endif</small></div>
    @if($t->checklist())<details class="pc-note"><summary>Checklist Kitab</summary><ul>@foreach($t->checklist() as $c)<li>{{ $c }}</li>@endforeach</ul></details>@endif
    <form method="post" action="{{ route('tasks.update',$t) }}" class="form">@csrf @method('patch')
      <div class="field full"><label>Judul</label><input class="inp" name="title" value="{{ $t->title }}" required></div>
      <div class="field"><label>Dikerjakan oleh</label><select class="inp" name="assignee"><option value="">Belum ada</option>
        <optgroup label="Agen AI">@foreach($who['agents']->sortByDesc(fn($a)=>$a->key===$t->agentKey()) as $a)<option value="ag:{{ $a->key }}" @selected($t->assigneeValue()==='ag:'.$a->key)>AI · {{ $a->name }}{{ $a->key===$t->agentKey() ? ' (sesuai peran)' : '' }}</option>@endforeach</optgroup>
        <optgroup label="Tim">@foreach($who['members'] as $m)<option value="m:{{ $m->id }}" @selected($t->assigneeValue()==='m:'.$m->id)>{{ $m->name }} · {{ $m->roleNames() }}</option>@endforeach</optgroup></select></div>
      <div class="field"><label>Status</label><select class="inp" name="status">@foreach(Studio::COLS as $k=>$v)<option value="{{ $k }}" @selected($t->status===$k)>{{ $v }}</option>@endforeach</select></div>
      <div class="field"><label>Peran</label><select class="inp" name="role">@foreach(Studio::ROLES as $k=>$v)<option value="{{ $k }}" @selected($t->role===$k)>{{ $v }}</option>@endforeach</select></div>
      <div class="field"><label>Tenggat</label><input class="inp" type="date" name="due" value="{{ $t->due?->toDateString() }}"></div>
      <div class="field full"><label>Catatan / brief</label><textarea class="inp" name="note">{{ $t->note }}</textarea></div>
      <div class="full toolbar" style="justify-content:space-between"><a class="btn ghost" href="{{ route('tasks') }}">← Kembali</a><button class="btn primary">Simpan</button></div>
    </form>
    <form method="post" action="{{ route('tasks.destroy',$t) }}" onsubmit="return confirm('Hapus tugas ini?')">@csrf @method('delete')<button class="btn danger sm">Hapus tugas</button></form>
  </div>
</x-layout>
