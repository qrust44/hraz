# Vyrobí ikony Hráze: písmeno H ze dvou klád a příčky na modrém čtverci (kreslené ručně na mřížce 16×16).
# python3 make-logo.py src  (potřebuje Pillow)
# Do lišty prohlížeče toolbar16/32/48, pro obchody a stránku rozšíření icon48 a icon128
# (128 = 96 px kresby + 16 px průhledný okraj, jak radí Chrome Web Store).
import sys
from PIL import Image

OUT = sys.argv[1] if len(sys.argv) > 1 else 'src'

# Ikona do lišty: písmeno H ze dvou klád a příčky na modrém čtverci. Jednoduchá a čitelná i v 16 px.
PAL = {'B': (42, 120, 214), 'S': (24, 88, 170), 'o': (36, 18, 6), 'b': (156, 92, 42), 'd': (112, 62, 26), 'l': (222, 168, 102), 'y': (246, 218, 166)}
n = 16
g = [['B'] * n for _ in range(n)]
for x, y in [(0, 0), (1, 0), (2, 0), (0, 1), (0, 2)]:  # zaoblené rohy
    for X, Y in [(x, y), (n - 1 - x, y), (x, n - 1 - y), (n - 1 - x, n - 1 - y)]: g[Y][X] = None
for x0 in (2, 10):  # svislé klády: obrys, světlá strana, tmavší strana, světlé čelo nahoře
    for y in range(2, 14): g[y][x0], g[y][x0 + 1], g[y][x0 + 2], g[y][x0 + 3] = 'o', 'l', 'b', 'o'
    for y in (2, 13): g[y][x0], g[y][x0 + 1], g[y][x0 + 2], g[y][x0 + 3] = 'B', 'o', 'o', 'B'
    g[3][x0 + 1], g[3][x0 + 2], g[9][x0 + 2] = 'y', 'l', 'd'
    g[14][x0 + 1] = g[14][x0 + 2] = 'S'
for x in range(6, 10): g[6][x], g[7][x], g[8][x], g[9][x], g[10][x] = 'o', 'l', 'b', 'o', 'S'
g[8][7] = 'd'
tb = Image.new('RGBA', (n, n), (0, 0, 0, 0))
for y in range(n):
    for x in range(n):
        if g[y][x]: tb.putpixel((x, y), PAL[g[y][x]] + (255,))
for s in (16, 32, 48): tb.resize((s, s), Image.NEAREST).save(f'{OUT}/icons/toolbar{s}.png')
tb.resize((48, 48), Image.NEAREST).save(f'{OUT}/icons/icon48.png')
icon = Image.new('RGBA', (128, 128), (0, 0, 0, 0))
icon.paste(tb.resize((96, 96), Image.NEAREST), (16, 16))
icon.save(f'{OUT}/icons/icon128.png')
