<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class AuthController extends Controller
{
    public function show()
    {
        return view('auth.login');
    }

    public function login(Request $r)
    {
        $cred = $r->validate(['email' => 'required|email', 'password' => 'required']);
        if (! Auth::attempt($cred, $r->boolean('remember'))) {
            return back()->withErrors(['email' => 'Email atau kata sandi salah.'])->onlyInput('email');
        }
        $r->session()->regenerate();
        return redirect()->intended(Auth::user()->isOwner() ? route('dashboard') : route('tim.room'));
    }

    public function logout(Request $r)
    {
        Auth::logout();
        $r->session()->invalidate();
        $r->session()->regenerateToken();
        return redirect('/masuk');
    }

    /** Owner: "Lihat sebagai Owner/Tim". */
    public function viewAs(Request $r)
    {
        abort_unless(Auth::user()->isOwner(), 403);
        $as = $r->input('as') === 'tim' ? 'tim' : 'owner';
        session(['view_as' => $as]);
        if ($r->filled('member')) session(['preview_member' => (int) $r->input('member')]);
        return redirect($as === 'tim' ? route('tim.room') : route('dashboard'))->with('toast', $as === 'tim' ? 'Melihat sebagai Tim: hanya Ruang Tim sesuai penugasan' : 'Kembali ke Ruang Owner');
    }
}
