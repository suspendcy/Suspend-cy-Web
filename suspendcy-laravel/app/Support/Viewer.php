<?php

namespace App\Support;

use App\Models\TeamMember;
use Illuminate\Support\Facades\Auth;

/**
 * Siapa yang sedang melihat: owner, atau tim (akun tim sungguhan / owner yang memakai "Lihat sebagai Tim").
 */
class Viewer
{
    public static function realRole(): string
    {
        return Auth::user()?->role ?? 'guest';
    }

    public static function role(): string
    {
        if (self::realRole() === 'owner' && session('view_as') === 'tim') return 'tim';
        return self::realRole();
    }

    public static function previewing(): bool
    {
        return self::realRole() === 'owner' && self::role() === 'tim';
    }

    /** Anggota tim yang ruangnya sedang ditampilkan. */
    public static function member(): ?TeamMember
    {
        if (self::previewing()) {
            return TeamMember::find(session('preview_member')) ?? TeamMember::orderBy('id')->first();
        }
        return Auth::user()?->member;
    }
}
