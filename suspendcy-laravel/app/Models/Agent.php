<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Agent extends Model
{
    protected $guarded = [];

    protected $casts = ['owner_only' => 'boolean', 'active' => 'boolean'];

    /** Agen yang boleh dilihat peran tertentu (Strategi & Finance khusus owner). */
    public static function visibleFor(string $role)
    {
        return static::query()->orderBy('sort')->get()->filter(fn ($a) => $role === 'owner' || ! $a->owner_only)->values();
    }
}
