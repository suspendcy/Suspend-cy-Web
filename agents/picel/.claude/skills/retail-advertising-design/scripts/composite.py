#!/usr/bin/env python3
"""Tempel objek transparan (produk/maskot) ke foto nyata dengan integrasi realistis.
Teruji 14 Des 2026 (maskot NING ADA di bak TOLING, examples/test-2).

Pakai:
  python3 composite.py --bg foto.jpg --obj objek.png --out hasil.png \
     [--crop x0,y0,x1,y1] [--size 1080x1350] --h 250 --cx 700 --floor 1135 [--raw]
  --crop  bagian foto latar yang dipakai (piksel asli), lalu diskalakan ke --size
  --h     tinggi objek di kanvas akhir (sesuaikan dengan benda nyata di dekatnya)
  --cx    posisi tengah objek, --floor = garis lantai tempat kaki/alas objek menyentuh
  --raw   tempel polos tanpa integrasi (untuk perbandingan QC)

Langkah integrasi: (1) warna objek mengambil 18% rona adegan, kontras CG diturunkan,
gradasi cahaya kiri-atas, grain seperti foto, blur 0,5 px; (2) bayangan kontak (AO) di bawah
alas + bayangan jatuh lembut miring ke belakang; (3) light wrap: tepi objek menyerap 45% latar buram.
Ubah arah bayangan (affine -1.4) bila sumber cahaya foto dari sisi lain.
"""
import argparse, numpy as np
from PIL import Image, ImageFilter, ImageEnhance, ImageChops
p = argparse.ArgumentParser()
p.add_argument('--bg', required=True); p.add_argument('--obj', required=True); p.add_argument('--out', required=True)
p.add_argument('--crop'); p.add_argument('--size', default='1080x1350')
p.add_argument('--h', type=int, default=250); p.add_argument('--cx', type=int, default=540); p.add_argument('--floor', type=int, default=1100)
p.add_argument('--raw', action='store_true'); a = p.parse_args()
W, H = map(int, a.size.split('x'))
bg = Image.open(a.bg).convert('RGB')
if a.crop: bg = bg.crop(tuple(map(int, a.crop.split(','))))
bg = bg.resize((W, H), Image.LANCZOS)
m = Image.open(a.obj).convert('RGBA'); m = m.crop(m.getbbox())
m = m.resize((int(m.width * a.h / m.height), a.h), Image.LANCZOS)
cx, fy = a.cx, a.floor; x0, y0 = cx - m.width // 2, fy - m.height; out = bg.copy()
if not a.raw:
    region = np.asarray(bg.crop((cx - 250, fy - 250, cx + 250, fy + 30))).reshape(-1, 3).astype(float)
    rgb = np.asarray(m.convert('RGB')).astype(float); al = np.asarray(m.getchannel('A'))
    mu = rgb[al > 200].mean(0); scene = region.mean(0); gain = scene / scene.mean()
    rgb = rgb * (0.82 + 0.18 * gain); rgb = (rgb - mu) * 0.86 + mu * 0.86
    yy, xx = np.mgrid[0:rgb.shape[0], 0:rgb.shape[1]]
    rgb *= (1.04 - 0.16 * (yy / rgb.shape[0]) - 0.06 * (xx / rgb.shape[1]))[..., None]
    rgb += np.random.default_rng(1).normal(0, 3.2, rgb.shape)
    mm = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8))
    mm = ImageEnhance.Color(mm).enhance(0.9).filter(ImageFilter.GaussianBlur(0.5))
    mm.putalpha(m.getchannel('A').filter(ImageFilter.GaussianBlur(0.6))); m = mm
    A = m.getchannel('A'); w, h = m.size
    feet = A.crop((0, int(h * .82), w, h)).resize((w, max(4, int(h * .06))))
    ao = Image.new('L', out.size, 0); ao.paste(feet, (x0, fy - int(h * .035)), feet); ao = ao.filter(ImageFilter.GaussianBlur(5))
    cast = A.resize((w, int(h * .22))).transform((w + int(h * .5), int(h * .22)), Image.AFFINE, (1, -1.4, 0, 0, 1, 0))
    cs = Image.new('L', out.size, 0); cs.paste(cast, (x0 - int(h * .02), fy - int(h * .20)), cast); cs = cs.filter(ImageFilter.GaussianBlur(14))
    shadow = ImageChops.add(ao.point(lambda v: v * .85), cs.point(lambda v: v * .38))
    out = Image.composite(Image.new('RGB', out.size, (28, 24, 22)), out, shadow)
    edge = A.filter(ImageFilter.GaussianBlur(4)); inner = ImageChops.subtract(A, edge).point(lambda v: min(255, v * 1.6))
    bgb = bg.crop((x0, y0, x0 + w, y0 + h)).filter(ImageFilter.GaussianBlur(10))
    mr = m.convert('RGB'); mr = Image.composite(Image.blend(mr, bgb, .45), mr, inner); mr.putalpha(A); m = mr
out.paste(m, (x0, y0), m); out.save(a.out); print('saved', a.out)
