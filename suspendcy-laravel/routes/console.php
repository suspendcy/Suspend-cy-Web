<?php

use App\Models\Agent;
use App\Models\TeamMember;
use App\Models\User;
use App\Services\AgentRunner;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

// Jalankan semua Agen AI yang aktif satu putaran.
Artisan::command('agents:run {key?}', function (?string $key = null) {
    $q = Agent::where('active', true)->orderBy('sort');
    if ($key) $q->where('key', $key);
    foreach ($q->get() as $a) $this->info(AgentRunner::run($a));
})->purpose('Jalankan Agen AI per peran (mesin aturan & template)');

// Buat akun owner/tim.  php artisan studio:user "Nama" email@contoh.com rahasia tim --member=5
Artisan::command('studio:user {name} {email} {password} {role=tim} {--member=}', function ($name, $email, $password, $role) {
    $m = $this->option('member') ? TeamMember::find($this->option('member')) : null;
    User::updateOrCreate(['email' => $email], ['name' => $name, 'password' => $password, 'role' => $role === 'owner' ? 'owner' : 'tim', 'team_member_id' => $m?->id]);
    $this->info("Akun $email ($role) siap".($m ? ', terhubung ke '.$m->name : ''));
})->purpose('Buat atau perbarui akun owner/tim');

// Agen berjalan sendiri tiap 15 menit (aktifkan scheduler: php artisan schedule:work)
Schedule::command('agents:run')->everyFifteenMinutes();
