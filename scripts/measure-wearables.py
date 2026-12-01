"""Register adornments against the actual alpha silhouettes on the 362 x 724 doll."""
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
media = json.loads((ROOT / "asset-manifest.json").read_text("utf-8"))


def alpha(path):
    return np.asarray(Image.open(ROOT / path).convert("RGBA"))[:, :, 3]


def hair_socket(mask, target):
    x0, y0 = target
    # A ring bun can have an empty centre. Place the pin in solid hair nearby.
    points = [(x, y) for y in range(y0-14, y0+15) for x in range(x0-14, x0+15)
              if mask[y-2:y+3, x-2:x+3].sum() >= 24]
    return min(points, key=lambda p: (p[0]-x0)**2+(p[1]-y0)**2)


# Paired attachment sites and the preferred single pin, in artist's canvas pixels.
# Low chignons, high knots, side braids and open ring buns have different roots.
sites = [
    (128,89,229,84,226,77),(125,97,231,94,227,88),(131,98,228,96,226,91),
    (131,91,230,90,199,40),(128,93,230,66,224,52),(126,92,231,91,227,85),
    (115,74,239,72,237,70),(122,56,233,55,239,55),(129,110,230,115,235,109),
    (131,90,230,89,199,40),(121,109,238,107,233,100),(112,56,247,55,242,54),
    (113,72,241,72,240,72),(108,125,248,124,247,121),(126,65,231,66,196,40),
    (125,126,234,125,234,117),(130,87,231,86,201,41),(126,93,235,92,230,86),
    (124,91,233,90,228,84),(123,109,236,109,232,101),(129,95,231,92,226,87),
    (131,88,229,86,199,41),(117,145,239,146,241,144),(122,88,238,87,232,76),
    (123,63,232,64,231,62),(127,84,232,84,198,45),(122,109,234,98,120,108),
    (130,87,230,88,198,45),(124,98,234,96,229,89),(130,88,230,88,198,40),
    (111,80,248,80,244,79),(120,57,230,92,120,56),(105,58,247,58,248,57),
    (127,98,239,92,234,78),(109,157,249,156,244,155),(123,101,244,116,243,107),
    (113,182,231,96,111,182),(121,107,237,107,233,97),(116,73,240,73,221,48),
    (113,60,239,61,239,59),(123,104,235,103,233,95),(131,86,231,87,195,40)
]
hair = []
for path, mask_path, (lx, ly, rx, ry, x, y) in zip(media["hair"], media["headMasks"], sites, strict=True):
    mask = (alpha(path) > 155) & (alpha(mask_path) > 140)
    def top(col):
        return int(np.flatnonzero(mask[:146, col])[0])
    # Base of a crown sits on the head underneath any central topknot.
    crown = round((top(146) + top(216))/2 + 16)
    sides = np.flatnonzero(mask[110])
    width = int(np.clip(sides[-1]-sides[0], 139, 157))
    fringe = np.flatnonzero(mask[55:140, 181])
    hair.append([*hair_socket(mask,(lx,ly)),*hair_socket(mask,(rx,ry)),*hair_socket(mask,(x,y)),
                 crown, width, int(np.clip(55+fringe[-1],83,114))])

shoulders = []
for path in [media["baseGarment"], *media["garments"]]:
    a = alpha(path)
    shoulders.append([int(np.flatnonzero(a[196:335, x]>135)[0])+196 for x in (116,139,158,204,223,246)])

silks = [None]
silk_tops = [None]
for i in range(1,40):
    a = alpha(f"assets/v4.12/adornments/wings-{i}.webp")
    h,w = a.shape
    skyline = []
    for u in np.linspace(.015,.985,33):
        x = round(u*(w-1))
        rows = np.flatnonzero((a[:,max(0,x-2):x+3]>95).any(axis=1))
        skyline.append(round(float(rows[0])/h,3) if len(rows) else .65)
    silk_tops.append(skyline)
    band = a[round(.045*h):round(.10*h)]
    xx = np.where(band>100)[1]
    neck = round(min(.43,max(.10,(np.percentile(xx,98)-np.percentile(xx,2))/(2*w))),3)
    # Tail centres vary with each woven pattern and each side of an asymmetric scarf.
    tails = []
    for v in (.28,.47,.66,.84,.96):
        row = a[round((v-.025)*h):round((v+.025)*h)].astype(float).sum(axis=0)
        centers = []
        for sl in [np.arange(w//2),np.arange(w//2,w)]:
            center = np.average(sl,weights=row[sl]) if row[sl].sum() else (.16 if sl[0]==0 else .84)*w
            centers.append(round(float(center)/w,3))
        tails.extend(centers)
    silks.append([neck,*tails])

pairs = {}
for i in (18,23,30,33,40,44):
    a = alpha(f"assets/v4.12/adornments/headwear-{i}.webp")
    axis = 0 if i in (23,30) else 1
    extent = a.shape[axis]
    profile = (a>60).sum(axis=1-axis)
    lo,hi = round(extent*.35),round(extent*.65)
    cut = min(range(lo,hi), key=lambda p:(profile[p],abs(p-extent/2)))
    pairs[i] = [axis,round(cut/extent,4)]

data = {"hair":hair, "shoulders":shoulders, "silks":silks, "silkTops":silk_tops, "pairs":pairs}
out = ["/* Measured by scripts/measure-wearables.py from the shipped character and silk images. */",
       "window.PrincessWearableLandmarks={"]
for key, rows in data.items():
    if isinstance(rows,list):
        lines = [",".join(json.dumps(row,separators=(",",":")) for row in rows[j:j+4]) for j in range(0,len(rows),4)]
        out += [f"  {key}:[", "    "+",\n    ".join(lines), "  ],"]
    else:
        out.append(f"  {key}:"+json.dumps(rows,separators=(",",":")))
out.append("};\n")
(ROOT/"wearable-landmarks.js").write_text("\n".join(out),encoding="utf-8",newline="\n")
