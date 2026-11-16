<?php

namespace App\Http\Middleware;

use App\Support\Viewer;
use Closure;
use Illuminate\Http\Request;

/** owner: halaman owner (tim diarahkan ke Ruang Tim). tim: Ruang Tim. */
class StudioRole
{
    public function handle(Request $request, Closure $next, string $need)
    {
        $role = Viewer::role();
        if ($need === 'owner' && $role !== 'owner') return redirect()->route('tim.room');
        if ($need === 'tim' && $role !== 'tim') return redirect()->route('dashboard');
        return $next($request);
    }
}
