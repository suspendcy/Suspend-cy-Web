{{-- Papan tugas ala Trello: kolom = alur kerja; "yang mengerjakan" = Agen AI atau anggota tim --}}
@php use App\Support\Studio; @endphp
<div class="board tboard" data-tboard>
@foreach(Studio::COLS as $col => $label)
  @php $items = $tasks->where('status', $col); $shown = $col === 'done' ? $items->sortByDesc('done_at')->take(10) : $items; @endphp
  <div class="col" data-col="{{ $col }}"><div class="col-h">{{ $label }}<span>{{ $items->count() }}</span></div>
  @foreach($shown as $t)
    @php $sug = $t->agentKey(); @endphp
    <div class="card" draggable="true" data-id="{{ $t->id }}" style="--cc:{{ $t->client?->color ?? 'var(--blue)' }}">
      <a class="t" href="{{ route('tasks.show',$t) }}" style="text-decoration:none;color:inherit">{{ $t->title }}</a>
      <div class="m"><span>{{ $t->client?->name ?? 'Internal' }}</span>@if($t->phase!==null)<span>· {{ Studio::PHASES[$t->phase] }}</span>@endif<span class="ai-badge" data-aibadge @if(!$t->assignee_agent) hidden @endif>AI</span></div>
      <div class="m pic"><span>Dikerjakan: <b data-who>@if($t->assigneeName()){{ $t->assigneeName() }}@else<em style="color:var(--bad);font-style:normal">belum ada ({{ Studio::ROLES[$t->role] ?? 'PIC' }})</em>@endif</b></span></div>
      <div class="m">
        <span class="avatar" style="background:{{ $t->agent ? '#2F6FD6' : ($t->member?->color ?? 'var(--surface-2)') }}">{{ $t->agent?->short ?? ($t->member ? $t->member->initials() : '?') }}</span>
        <select data-assign="{{ $t->id }}" aria-label="Ganti yang mengerjakan">
          <option value="">{{ Studio::ROLES[$t->role] ?? 'PIC' }}?</option>
          <optgroup label="Agen AI">
            @foreach($who['agents']->sortByDesc(fn($a)=>$a->key===$sug) as $a)
              <option value="ag:{{ $a->key }}" @selected($t->assigneeValue()==='ag:'.$a->key)>AI · {{ $a->name }}{{ $a->key===$sug ? ' (sesuai peran)' : '' }}</option>
            @endforeach
          </optgroup>
          <optgroup label="Tim">
            @foreach($who['members'] as $m)<option value="m:{{ $m->id }}" @selected($t->assigneeValue()==='m:'.$m->id)>{{ $m->name }} · {{ $m->roleNames() }}</option>@endforeach
          </optgroup>
        </select>
        <span class="due {{ $t->dueClass() }}" style="margin-left:auto">{{ $t->dueText() }}</span>
        @if($t->revisions)<span title="Putaran revisi">↻{{ $t->revisions }}</span>@endif
      </div>
    </div>
  @endforeach
  </div>
@endforeach
</div>
