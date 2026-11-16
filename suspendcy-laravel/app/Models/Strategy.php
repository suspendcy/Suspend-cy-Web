<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Strategy extends Model
{
    protected $guarded = [];

    protected $casts = ['pillars' => 'array'];

    public function client(): BelongsTo { return $this->belongsTo(Client::class); }
}
