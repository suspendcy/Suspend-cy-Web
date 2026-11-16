<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\OwnerController as O;
use App\Http\Controllers\TimController;
use Illuminate\Support\Facades\Route;

Route::get('/masuk', [AuthController::class, 'show'])->name('login')->middleware('guest');
Route::post('/masuk', [AuthController::class, 'login'])->middleware('guest');

Route::middleware('auth')->group(function () {
    Route::post('/keluar', [AuthController::class, 'logout'])->name('logout');
    Route::post('/lihat-sebagai', [AuthController::class, 'viewAs'])->name('view-as');

    // Ruang Owner
    Route::middleware('studio:owner')->group(function () {
        Route::get('/', [O::class, 'dashboard'])->name('dashboard');
        Route::get('/tugas', [O::class, 'tasks'])->name('tasks');
        Route::post('/tugas', [O::class, 'taskStore'])->name('tasks.store');
        Route::get('/tugas/{task}', [O::class, 'taskShow'])->name('tasks.show');
        Route::patch('/tugas/{task}', [O::class, 'taskUpdate'])->name('tasks.update');
        Route::delete('/tugas/{task}', [O::class, 'taskDestroy'])->name('tasks.destroy');
        Route::get('/kalender', [O::class, 'calendar'])->name('calendar');
        Route::get('/klien', [O::class, 'clients'])->name('clients');
        Route::post('/klien', [O::class, 'clientStore'])->name('clients.store');
        Route::get('/klien/{client}', [O::class, 'clientShow'])->name('clients.show');
        Route::post('/klien/{client}/slot', [O::class, 'slotsAction'])->name('clients.slots');
        Route::get('/tim/{sec?}', [O::class, 'team'])->name('team');
        Route::post('/tim/anggota', [O::class, 'memberStore'])->name('members.store');
        Route::patch('/tim/anggota/{member}', [O::class, 'memberUpdate'])->name('members.update');
        Route::post('/agen/{agent:key}/jalankan', [O::class, 'agentRun'])->name('agents.run');
        Route::post('/agen/{agent:key}/toggle', [O::class, 'agentToggle'])->name('agents.toggle');
        Route::get('/strategi', [O::class, 'strategy'])->name('strategy');
        Route::post('/strategi/{strategy}/setujui', [O::class, 'strategyApprove'])->name('strategy.approve');
        Route::get('/keuangan', [O::class, 'finance'])->name('finance');
        Route::post('/keuangan/{invoice}/lunas', [O::class, 'invoicePaid'])->name('invoices.paid');
        Route::get('/pengaturan', [O::class, 'settings'])->name('settings');
    });

    // Ruang Tim
    Route::middleware('studio:tim')->group(function () {
        Route::get('/ruang-tim/{sec?}', [TimController::class, 'room'])->name('tim.room');
        Route::patch('/ruang-tim/tugas/{task}', [TimController::class, 'move'])->name('tim.move');
    });
});
