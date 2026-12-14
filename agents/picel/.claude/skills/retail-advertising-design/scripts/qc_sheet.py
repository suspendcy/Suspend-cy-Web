#!/usr/bin/env python3
"""Lembar QC: desain penuh + thumbnail 20% (uji baca di feed) + versi abu-abu (uji hierarki nilai).
Pakai: python3 qc_sheet.py desain.png [--out qc.png]"""
import sys
from PIL import Image, ImageOps
src = sys.argv[1]; out = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else src.rsplit('.', 1)[0] + '_qc.png'
im = Image.open(src).convert('RGB'); w, h = im.size
th = im.resize((w // 5, h // 5)); g = ImageOps.grayscale(im).convert('RGB').resize((w // 2, h // 2))
c = Image.new('RGB', (w + 40 + w // 2, h), 'white'); c.paste(im, (0, 0)); c.paste(g, (w + 40, 0)); c.paste(th, (w + 40, h // 2 + 40))
c.save(out); print('QC sheet:', out)
