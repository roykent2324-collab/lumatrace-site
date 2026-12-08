"""Convert the black-background logo JPG into transparent white PNG assets.

Produces, in the output directory:
  logo.png      full lockup (emblem + 溯光 + LumaTrace) as white-on-transparent
  mark.png      emblem only, square crop
  mark-256.png  256px emblem (favicon / avatar use)
  mark-64.png   64px emblem
"""
import sys
from PIL import Image

src, outdir = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGB")
w, h = im.size
gray = im.convert("L")
px = gray.load()

# ---- locate horizontal bands of white pixels -------------------------------
rows = [0] * h
for y in range(h):
    c = 0
    for x in range(w):
        if px[x, y] > 80:
            c += 1
    rows[y] = c

bands = []
in_band = False
for y in range(h):
    if rows[y] > 0 and not in_band:
        start = y
        in_band = True
    elif rows[y] == 0 and in_band:
        bands.append((start, y - 1))
        in_band = False
if in_band:
    bands.append((start, h - 1))

# merge bands separated by tiny gaps (antialiasing can leave 1-2px holes)
merged = []
for b in bands:
    if merged and b[0] - merged[-1][1] <= 3:
        merged[-1] = (merged[-1][0], b[1])
    else:
        merged.append(b)

print(f"size: {w}x{h}")
print("bands:", merged)

# emblem = tallest band in the upper half
candidates = [b for b in merged if (b[1] - b[0]) > 40 and b[0] < h * 0.5]
if not candidates:
    raise SystemExit("could not find emblem band")
emblem = max(candidates, key=lambda b: b[1] - b[0])
print("emblem band:", emblem)

# horizontal extent of white pixels inside the emblem band
minx, maxx = w, 0
for y in range(emblem[0], emblem[1] + 1):
    for x in range(w):
        if px[x, y] > 80:
            if x < minx:
                minx = x
            if x > maxx:
                maxx = x

# square the emblem box around its centre, with a small margin
cx = (minx + maxx) / 2
cy = (emblem[0] + emblem[1]) / 2
side = max(maxx - minx, emblem[1] - emblem[0]) * 1.06
half = side / 2
box = (int(round(cx - half)), int(round(cy - half)),
       int(round(cx + half)), int(round(cy + half)))
# clamp to image
box = (max(box[0], 0), max(box[1], 0), min(box[2], w), min(box[3], h))
print("emblem crop:", box)

# ---- build white-on-transparent RGBA --------------------------------------
rgba = Image.new("RGBA", (w, h))
gp = gray.load()
rp = rgba.load()
for y in range(h):
    for x in range(w):
        a = gp[x, y]
        if a < 6:
            a = 0
        rp[x, y] = (255, 255, 255, a)

rgba.save(f"{outdir}/logo.png")
print("wrote logo.png")

mark = rgba.crop(box)
# pad to square if clamping made it non-square
mw, mh = mark.size
if mw != mh:
    side2 = max(mw, mh)
    sq = Image.new("RGBA", (side2, side2), (255, 255, 255, 0))
    sq.paste(mark, ((side2 - mw) // 2, (side2 - mh) // 2))
    mark = sq

mark.save(f"{outdir}/mark.png")
mark.resize((256, 256), Image.LANCZOS).save(f"{outdir}/mark-256.png")
mark.resize((64, 64), Image.LANCZOS).save(f"{outdir}/mark-64.png")
mark.resize((512, 512), Image.LANCZOS).save(f"{outdir}/mark-512.png")
print(f"wrote mark.png ({mark.size[0]}px), mark-256/64")
