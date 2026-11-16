@props(["title" => null, "subnav" => null])
@php
use App\Support\Viewer;
$role = Viewer::role();
$late = $role === 'owner' ? \App\Models\Task::open()->whereDate('due','<',now())->count() : 0;
$cur = request()->route()?->getName();
$ownerNav = [
  ['dashboard','Dashboard','dashboard',[]],
  ['tasks','Tugas','tasks',[]],
  ['calendar','Kalender','calendar',[]],
  ['clients','Klien','clients',[]],
  ['team','Tim','team',[['anggota','Anggota'],['tugas','Tugas'],['kalender','Kalender'],['strategi','Strategi'],['kpi','Skor KPI']]],
  ['finance','Keuangan','finance',[]],
  ['strategy','Strategi','strategy',[]],
  ['settings','Pengaturan','settings',[]],
];
$timNav = [['tugas','Tugas','tasks'],['kalender','Kalender','calendar'],['strategi','Strategi','strategy'],['brief','Brief & aset','feed'],['revisi','Review & revisi','prod']];
$timSec = request()->route('sec') ?? 'tugas';
$teamSec = request()->route('sec') ?? 'anggota';
@endphp
<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="csrf-token" content="{{ csrf_token() }}">
<title>{{ $title ?? 'Suspend-cy Studio' }} · Suspend-cy Studio</title>
<link rel="icon" href="{{ asset('img/logo.webp') }}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap">
<link rel="stylesheet" href="{{ asset('css/suspendcy.css') }}">
<link rel="stylesheet" href="{{ asset('css/laravel.css') }}">
</head>
<body>
<div class="app">
  <aside class="rail" id="rail">
    <div class="brand"><img src="{{ asset('img/logo.webp') }}" alt=""><div><b>SUSPEND-CY</b><small>Studio Ops</small></div></div>
    <nav class="nav" id="nav">
      @if($role === 'tim')
        @php $myTasks = Viewer::member()?->tasks()->open()->count() ?? 0; $myRev = Viewer::member()?->tasks()->where('status','rev')->count() ?? 0; @endphp
        @foreach($timNav as [$k,$l,$ic])
          <div class="grp"><div class="row-l"><a href="{{ route('tim.room',$k) }}" @if($cur==='tim.room' && $timSec===$k) aria-current="page" @endif>@include('partials.icon',['k'=>$ic]){{ $l }}
            @if($k==='tugas' && $myTasks)<span class="badge" style="background:var(--blue-soft);color:var(--sky)">{{ $myTasks }}</span>@endif
            @if($k==='revisi' && $myRev)<span class="badge">{{ $myRev }}</span>@endif</a></div></div>
        @endforeach
      @else
        @foreach($ownerNav as [$r,$l,$ic,$subs])
          @php $on = $cur === $r || ($r==='tasks' && $cur==='tasks.show') || ($r==='clients' && $cur==='clients.show'); @endphp
          <div class="grp {{ $on && $subs ? 'open' : '' }}"><div class="row-l"><a href="{{ route($r) }}" @if($on) aria-current="page" @endif>@include('partials.icon',['k'=>$ic]){{ $l }}@if($r==='tasks' && $late)<span class="badge" title="Tugas lewat tenggat">{{ $late }}</span>@endif</a></div>
            @if($subs)<div class="subs">@foreach($subs as [$sk,$sl])<a href="{{ route($r,$sk) }}" @if($on && $teamSec===$sk) aria-current="true" @endif>{{ $sl }}</a>@endforeach</div>@endif
          </div>
        @endforeach
      @endif
    </nav>
    <div class="rail-foot">
      <span>Masuk sebagai {{ auth()->user()->name }}</span>
      <form method="post" action="{{ route('logout') }}">@csrf<button class="btn sm ghost" style="padding:0;color:var(--blue)">Keluar</button></form>
    </div>
  </aside>
  <div class="main">
    <header class="top"><div class="top-in">
      <button class="btn menu-btn" id="menuBtn" aria-controls="rail" aria-expanded="false">☰</button>
      <h1>{{ $title ?? 'Dashboard' }}</h1>
      @if($role==='tim')<span class="room-chip">Ruang Tim</span>@endif
      <span class="sp"></span>
      @if(Viewer::realRole()==='owner')
        <form method="post" action="{{ route('view-as') }}">@csrf
          <select class="inp" name="as" aria-label="Lihat sebagai" onchange="this.form.submit()">
            <option value="owner" @selected($role==='owner')>Lihat sebagai Owner</option>
            <option value="tim" @selected($role==='tim')>Lihat sebagai Tim</option>
          </select>
        </form>
      @endif
      @if($role==='owner')
        <a class="btn primary" href="{{ route('clients') }}#klien-baru"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 5v14M5 12h14"/></svg>Klien baru</a>
      @endif
    </div></header>
    <div class="content">
      @if(isset($subnav))
        <nav class="subnav" aria-label="Sub menu">@foreach($subnav as [$href,$label,$on])<a href="{{ $href }}" @if($on) aria-current="true" @endif>{{ $label }}</a>@endforeach</nav>
      @endif
      @if($errors->any())<div class="panel" style="border-color:var(--bad)">@foreach($errors->all() as $e)<div style="color:var(--bad)">{{ $e }}</div>@endforeach</div>@endif
      <section class="view on">
        {{ $slot }}
      </section>
    </div>
  </div>
</div>
<div class="nav-scrim" id="navScrim" hidden></div>
<div class="toast" id="toast" @if(!session('toast')) hidden @endif>{{ session('toast') }}</div>
<script src="{{ asset('js/studio.js') }}"></script>
</body>
</html>
