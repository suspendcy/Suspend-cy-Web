<?php

namespace App\Models;

use App\Support\Studio;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class TeamMember extends Model
{
    protected $guarded = [];

    protected $casts = ['extra_roles' => 'array', 'is_sample' => 'boolean'];

    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class, 'assignee_member_id');
    }

    public function user(): HasOne
    {
        return $this->hasOne(User::class);
    }

    public function hasRole(string $r): bool
    {
        return $this->role === $r || in_array($r, $this->extra_roles ?? [], true);
    }

    public function roleNames(): string
    {
        $all = array_unique(array_merge([$this->role], $this->extra_roles ?? []));

        return implode(' · ', array_map(fn ($r) => Studio::ROLES[$r] ?? $r, $all));
    }

    public function initials(): string
    {
        return Studio::initials($this->name);
    }
}
