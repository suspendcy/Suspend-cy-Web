<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ContentSlot extends Model
{
    protected $guarded = [];

    protected $casts = ['date' => 'date', 'designed' => 'boolean', 'has_footage' => 'boolean'];

    public function client(): BelongsTo { return $this->belongsTo(Client::class); }

    public function isVideo(): bool { return in_array($this->type, ['reels', 'ads'], true); }
}
