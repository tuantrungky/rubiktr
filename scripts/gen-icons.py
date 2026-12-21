#!/usr/bin/env python3
"""Sinh icon PNG PWA (192/512/apple 180) vào public/. Chạy: python3 scripts/gen-icons.py"""
from PIL import Image, ImageDraw
import os
S = 4
POLYS = [
  ("#DC2626", [(32,4),(60,20),(32,36),(4,20)]),
  ("#16A34A", [(4,20),(32,36),(32,60),(4,44)]),
  ("#2563EB", [(60,20),(60,44),(32,60),(32,36)]),
]
def render(size):
  n = size * S
  img = Image.new("RGB", (n, n), "#ffffff")
  d = ImageDraw.Draw(img)
  k = n / 512 * 5
  off = n / 512 * 96
  for c, pts in POLYS:
    d.polygon([(off + x * k, off + y * k) for x, y in pts], fill=c)
  return img.resize((size, size), Image.LANCZOS)
out = os.path.join(os.path.dirname(__file__), "..", "public")
for name, size in (("icon-192.png",192),("icon-512.png",512),("apple-touch-icon.png",180)):
  render(size).save(os.path.join(out, name))
