<x-layout title="Pengaturan">
  <div class="panel"><div class="panel-h"><h2>Agen AI</h2><small>Aktifkan atau nonaktifkan agen</small></div>
    <div class="rows">@foreach($agents as $a)<div class="row"><div class="grow"><div class="t"><span class="ai-badge">AI</span> {{ $a->name }} @if($a->owner_only)<span class="pill">khusus owner</span>@endif</div><div class="s">{{ $a->description }}</div></div>
      <form method="post" action="{{ route('agents.toggle',$a) }}">@csrf<button class="btn sm">{{ $a->active ? 'Nonaktifkan' : 'Aktifkan' }}</button></form></div>@endforeach</div></div>
  <div class="panel"><div class="panel-h"><h2>Akun tim</h2><small>Buat akun lewat <code>php artisan studio:user</code></small></div>
    <p class="note">Owner melihat semua menu. Akun tim (role <b>tim</b>) hanya melihat Ruang Tim: tugas, kalender, strategi, brief, dan revisi yang ditugaskan kepadanya.</p></div>
</x-layout>
