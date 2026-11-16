<x-layout title="Strategi">
  <p class="note">Gerbang 1: Agen Strategi menyusun pilar dan porsi konten dari Creative Spec. Owner menyetujui sebelum Agen Copywriter menulis.</p>
  <div class="tgrid">
  @forelse($clients as $c) @php $st=$c->strategyFor($period); @endphp
    <div class="tcard" style="border-left:4px solid {{ $c->color }}"><div class="hd"><b style="color:var(--ink);flex:1">{{ $c->name }}</b><span class="pill {{ !$st?'p-warn':($st->status==='approved'?'p-ok':'p-blue') }}">{{ !$st?'Belum ada':($st->status==='approved'?'Disetujui':'Gerbang 1') }}</span></div>
      @if($st)@foreach($st->pillars ?? [] as $p)<div class="kv"><span>{{ $p['name'] }}</span><span class="num">{{ $p['share'] }}%</span></div>@endforeach
        @if($st->status!=='approved')<form method="post" action="{{ route('strategy.approve',$st) }}">@csrf<button class="btn primary sm">Setujui strategi</button></form>@endif
      @else <p class="note">Jalankan Agen Strategi di Tim → Anggota untuk menyusun draf.</p>@endif
    </div>
  @empty <div class="empty">Belum ada klien paket social media yang aktif.</div>
  @endforelse
  </div>
</x-layout>
