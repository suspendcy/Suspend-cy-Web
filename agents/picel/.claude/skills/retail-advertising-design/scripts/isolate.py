#!/usr/bin/env python3
"""Isolasi objek (gratis, lokal) untuk compositing iklan ritel.

Pakai: python3 isolate.py foto.jpg [foto2.jpg ...] --out folder [--model isnet-general-use] [--defringe 1]
Butuh: pip install rembg onnxruntime pillow numpy  (model diunduh sekali ke ~/.u2net)
Keluaran: <nama>.png transparan, dipangkas ke objek, tepi di-defringe (alfa dikecilkan 1 px lalu dihaluskan 0,8 px).
Mencetak QC: ukuran, cakupan alfa, jumlah piksel tepi semi-transparan. Selalu cek hasil di atas latar gelap DAN terang.
"""
import argparse, os
import numpy as np
from PIL import Image, ImageFilter
from rembg import remove, new_session

ap = argparse.ArgumentParser()
ap.add_argument('files', nargs='+'); ap.add_argument('--out', default='cut')
ap.add_argument('--model', default='isnet-general-use'); ap.add_argument('--defringe', type=int, default=1)
ap.add_argument('--max', type=int, default=1400)
a = ap.parse_args(); os.makedirs(a.out, exist_ok=True); s = new_session(a.model)
for f in a.files:
    im = Image.open(f).convert('RGB'); im.thumbnail((a.max, a.max))
    out = remove(im, session=s, post_process_mask=True)
    al = out.getchannel('A')
    if a.defringe:
        al = al.filter(ImageFilter.MinFilter(2 * a.defringe + 1)).filter(ImageFilter.GaussianBlur(0.8))
    out.putalpha(al); out = out.crop(out.getbbox())
    A = np.asarray(al) / 255
    name = os.path.splitext(os.path.basename(f))[0]
    out.save(os.path.join(a.out, name + '.png'))
    print(name, out.size, 'cakupan', round(float((A > .5).mean()), 3), 'tepi semi', int(((A > .05) & (A < .95)).sum()))
    if max(out.size) < 800: print('  PERINGATAN: sumber kecil (<800 px) - akan lembek bila diperbesar di 1080 px')
