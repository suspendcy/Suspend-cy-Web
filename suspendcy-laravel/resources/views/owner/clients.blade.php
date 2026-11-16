@php use App\Support\Studio; @endphp
<x-layout title="Klien">
  <div class="tgrid">
    @forelse($clients as $c)
      <a class="tcard" href="{{ route('clients.show',$c) }}" style="text-decoration:none;border-left:4px solid {{ $c->color }}">
        <div class="hd"><span class="avatar" style="background:{{ $c->color }}">{{ Studio::initials($c->name) }}</span><div style="flex:1;min-width:0"><b style="color:var(--ink)">{{ $c->name }}</b><div style="font-size:.8rem;color:var(--muted)">{{ $c->serviceName() }}</div></div><span class="pill {{ Studio::STATUS[$c->status][1] }}">{{ Studio::STATUS[$c->status][0] }}</span></div>
        <div class="kv"><span>Nilai kontrak</span><span class="num">{{ Studio::rp($c->value) }}</span></div>
        <div class="kv"><span>Tugas terbuka</span><span class="num">{{ $c->open_tasks }}</span></div>
      </a>
    @empty <div class="empty"><b>Belum ada klien</b><p>Tambahkan klien pertama di bawah.</p></div>
    @endforelse
  </div>
  <div class="panel" id="klien-baru" style="max-width:760px"><div class="panel-h"><h2>Klien baru</h2><small>16 tahap alur kerja, tugas produksi, agenda, dan invoice dibuat otomatis</small></div>
    <form method="post" action="{{ route('clients.store') }}" class="form">@csrf
      <div class="field"><label>Nama usaha</label><input class="inp" name="name" required></div>
      <div class="field"><label>Layanan</label><select class="inp" name="service">@foreach(Studio::SERVICES as $k=>$s)<option value="{{ $k }}">{{ $s['n'] }}</option>@endforeach</select></div>
      <div class="field"><label>Status</label><select class="inp" name="status"><option value="lead">Lead</option><option value="active">Deal (langsung aktif)</option></select></div>
      <div class="field"><label>Nilai kontrak (Rp)</label><input class="inp" type="number" name="value" placeholder="otomatis sesuai harga layanan"></div>
      <div class="field"><label>Instagram</label><input class="inp" name="handle" placeholder="@akun"></div>
      <div class="field"><label>WhatsApp</label><input class="inp" name="contact" placeholder="0812…"></div>
      <div class="full toolbar"><button class="btn primary">Simpan klien</button></div>
    </form>
  </div>
</x-layout>
