@php use App\Support\Studio; @endphp
<x-layout title="Keuangan">
  <div class="grid g-kpi">
    <div class="kpi"><small>Belum lunas</small><b>{{ Studio::rp($invoices->where('status','unpaid')->sum('amount')) }}</b><span>{{ $invoices->where('status','unpaid')->count() }} invoice</span></div>
    <div class="kpi"><small>Sudah dibayar</small><b>{{ Studio::rp($invoices->where('status','paid')->sum('amount')) }}</b><span>{{ $invoices->where('status','paid')->count() }} invoice</span></div>
  </div>
  <div class="panel"><div class="panel-h"><h2>Penagihan</h2><small>Agen Finance menandai tagihan lewat tempo</small></div>
    <div class="tbl-wrap"><table><thead><tr><th>No</th><th>Klien</th><th>Keterangan</th><th class="r">Jumlah</th><th>Jatuh tempo</th><th>Status</th><th></th></tr></thead><tbody>
      @foreach($invoices as $i)<tr><td class="mono">{{ $i->no }}</td><td>{{ $i->client->name }}</td><td>{{ $i->description }}</td><td class="r">{{ Studio::rp($i->amount) }}</td><td class="{{ $i->status==='unpaid' && $i->due_date->isPast() ? 'late' : '' }}">{{ $i->due_date->translatedFormat('j M Y') }}</td>
        <td><span class="pill {{ $i->status==='paid'?'p-ok':($i->due_date->isPast()?'p-bad':'p-warn') }}">{{ $i->status==='paid'?'Lunas':($i->due_date->isPast()?'Lewat tempo':'Belum lunas') }}</span></td>
        <td>@if($i->status==='unpaid')<form method="post" action="{{ route('invoices.paid',$i) }}">@csrf<button class="btn sm">Tandai lunas</button></form>@endif</td></tr>@endforeach
    </tbody></table></div></div>
</x-layout>
