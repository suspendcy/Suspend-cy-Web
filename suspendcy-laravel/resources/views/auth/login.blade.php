<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Masuk · Suspend-cy Studio</title><link rel="icon" href="{{ asset('img/logo.webp') }}">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap">
<link rel="stylesheet" href="{{ asset('css/suspendcy.css') }}"><link rel="stylesheet" href="{{ asset('css/laravel.css') }}"></head>
<body><main class="login-wrap"><div class="panel login-card">
  <div class="brand"><img src="{{ asset('img/logo.webp') }}" alt=""><div><b>SUSPEND-CY</b><small>Studio Ops</small></div></div>
  <h2>Masuk</h2><p class="note">Owner masuk ke Ruang Owner. Anggota tim masuk ke Ruang Tim sesuai penugasan.</p>
  <form method="post" action="/masuk" class="form" style="grid-template-columns:1fr">@csrf
    <div class="field"><label for="email">Email</label><input class="inp" id="email" name="email" type="email" value="{{ old('email') }}" required autofocus></div>
    <div class="field"><label for="password">Kata sandi</label><input class="inp" id="password" name="password" type="password" required></div>
    <label class="note"><input type="checkbox" name="remember" style="width:auto"> Ingat saya</label>
    @error('email')<div style="color:var(--bad)">{{ $message }}</div>@enderror
    <button class="btn primary">Masuk</button>
  </form>
</div></main></body></html>
