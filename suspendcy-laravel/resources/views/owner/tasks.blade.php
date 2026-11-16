<x-layout title="Tugas">
  <div class="toolbar"><p class="note" style="margin:0;flex:1">Alur kerja ala Trello: geser kartu antar-kolom <b>To Do List → Produce → Review → Revisi → Approval</b>. Pilih Agen AI atau anggota tim di bagian <b>yang mengerjakan</b>.</p>
    <details class="new-task"><summary class="btn primary">+ Tugas</summary>@include('partials.task-form')</details></div>
  @include('partials.board')
</x-layout>
