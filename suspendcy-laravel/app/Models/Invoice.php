<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Invoice extends Model
{
    protected $guarded = [];

    protected $casts = ['due_date' => 'date', 'paid_at' => 'date'];

    public function client(): BelongsTo { return $this->belongsTo(Client::class); }
}
