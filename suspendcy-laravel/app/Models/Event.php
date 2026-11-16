<?php

namespace App\Models;

use App\Support\Studio;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Event extends Model
{
    protected $guarded = [];

    protected $casts = ['date' => 'date'];

    public function client(): BelongsTo { return $this->belongsTo(Client::class); }
    public function task(): BelongsTo { return $this->belongsTo(Task::class); }

    public function agentKey(): string { return Studio::agentForEvent($this); }
    public function kindLabel(): string { return Studio::EKINDS[$this->kind][0] ?? 'Agenda'; }
    public function kindColor(): string { return Studio::EKINDS[$this->kind][1] ?? 'var(--muted)'; }
}
