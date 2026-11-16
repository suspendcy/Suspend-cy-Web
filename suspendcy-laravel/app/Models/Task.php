<?php

namespace App\Models;

use App\Support\Studio;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Task extends Model
{
    protected $guarded = [];

    protected $casts = ['due' => 'date', 'done_at' => 'date', 'auto' => 'boolean', 'step' => 'integer', 'phase' => 'integer'];

    public function client(): BelongsTo { return $this->belongsTo(Client::class); }
    public function member(): BelongsTo { return $this->belongsTo(TeamMember::class, 'assignee_member_id'); }
    public function agent(): BelongsTo { return $this->belongsTo(Agent::class, 'assignee_agent', 'key'); }

    /** Nilai pilihan "yang mengerjakan": "ag:<kunci>" untuk Agen AI, "m:<id>" untuk anggota tim, "" kosong. */
    public function assigneeValue(): string
    {
        if ($this->assignee_agent) return 'ag:'.$this->assignee_agent;
        if ($this->assignee_member_id) return 'm:'.$this->assignee_member_id;
        return '';
    }

    public function setAssignee(string $v): void
    {
        $this->assignee_agent = str_starts_with($v, 'ag:') ? substr($v, 3) : null;
        $this->assignee_member_id = str_starts_with($v, 'm:') ? (int) substr($v, 2) : null;
    }

    public function assigneeName(): ?string
    {
        return $this->agent?->name ?? $this->member?->name;
    }

    public function agentKey(): string
    {
        return Studio::agentForTask($this);
    }

    public function stepName(): string
    {
        return $this->step !== null ? (Studio::STEPS[$this->step]['n'] ?? '') : '';
    }

    public function checklist(): array
    {
        return $this->step !== null ? (Studio::CHECK[$this->step] ?? []) : [];
    }

    public function daysLeft(): ?int
    {
        return $this->due ? (int) now()->startOfDay()->diffInDays($this->due, false) : null;
    }

    public function dueClass(): string
    {
        if (! $this->due || $this->status === 'done') return '';
        $d = $this->daysLeft();
        return $d < 0 ? 'late' : ($d <= 1 ? 'soon' : '');
    }

    public function dueText(): string
    {
        if (! $this->due) return '';
        $d = $this->daysLeft();
        if ($this->status === 'done') return $this->due->translatedFormat('j M');
        return $d < 0 ? 'telat '.(-$d).' hr' : ($d === 0 ? 'hari ini' : ($d === 1 ? 'besok' : $this->due->translatedFormat('j M')));
    }

    public function scopeOpen($q) { return $q->where('status', '!=', 'done'); }
}
