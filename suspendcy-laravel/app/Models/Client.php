<?php

namespace App\Models;

use App\Support\Studio;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Client extends Model
{
    protected $guarded = [];

    protected $casts = ['start_date' => 'date', 'spec_ready' => 'boolean', 'is_sample' => 'boolean'];

    public function tasks(): HasMany { return $this->hasMany(Task::class); }
    public function events(): HasMany { return $this->hasMany(Event::class); }
    public function strategies(): HasMany { return $this->hasMany(Strategy::class); }
    public function slots(): HasMany { return $this->hasMany(ContentSlot::class)->orderBy('idx'); }
    public function invoices(): HasMany { return $this->hasMany(Invoice::class); }

    public function strategyFor(string $period): ?Strategy
    {
        return $this->strategies->firstWhere('period', $period);
    }

    public function serviceName(): string
    {
        return Studio::SERVICES[$this->service]['n'] ?? $this->service;
    }

    public function scopeWorking($q)
    {
        return $q->whereIn('status', ['active', 'onboarding']);
    }
}
