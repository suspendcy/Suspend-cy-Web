<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Activity extends Model
{
    protected $guarded = [];

    public function client(): BelongsTo { return $this->belongsTo(Client::class); }

    public static function note(string $text, ?int $clientId = null, ?string $agent = null): void
    {
        static::create(['text' => $text, 'client_id' => $clientId, 'agent_key' => $agent]);
    }
}
