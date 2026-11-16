@php use App\Support\Studio; $who = $who ?? app(\App\Http\Controllers\OwnerController::class)->whoOptions(); @endphp
<form method="post" action="{{ route('tasks.store') }}" class="form panel" style="margin-top:8px">@csrf
  <div class="field full"><label>Judul</label><input class="inp" name="title" required></div>
  <div class="field"><label>Klien</label><select class="inp" name="client_id"><option value="">Internal</option>@foreach(\App\Models\Client::orderBy('name')->get() as $c)<option value="{{ $c->id }}">{{ $c->name }}</option>@endforeach</select></div>
  <div class="field"><label>Peran</label><select class="inp" name="role">@foreach(Studio::ROLES as $k=>$v)<option value="{{ $k }}" @selected($k==='pm')>{{ $v }}</option>@endforeach</select></div>
  <div class="field"><label>Yang mengerjakan</label><select class="inp" name="assignee"><option value="">Belum ada</option><optgroup label="Agen AI">@foreach($who['agents'] as $a)<option value="ag:{{ $a->key }}">AI · {{ $a->name }}</option>@endforeach</optgroup><optgroup label="Tim">@foreach($who['members'] as $m)<option value="m:{{ $m->id }}">{{ $m->name }}</option>@endforeach</optgroup></select></div>
  <div class="field"><label>Tenggat</label><input class="inp" type="date" name="due" value="{{ now()->addDays(2)->toDateString() }}"></div>
  <div class="full toolbar"><button class="btn primary">Simpan</button></div>
</form>
