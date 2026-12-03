"""Register adornments against the actual alpha silhouettes on the 362 x 724 doll."""
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
media = json.loads((ROOT / "asset-manifest.json").read_text("utf-8"))


def alpha(path):
    return np.asarray(Image.open(ROOT / path).convert("RGBA"))[:, :, 3]


def hair_socket(mask, target, teeth=False):
    x0, y0 = target
    # A ring bun can have an empty centre. Place the pin in solid hair nearby.
    # A comb needs enough hair below the hinge to take its teeth.
    bottom = 11 if teeth else 4
    points = [(x, y) for y in range(y0-23, y0+24) for x in range(x0-23, x0+24)
              if mask[y-3:y+bottom, x-3:x+4].mean() >= .96]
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
# Ring buns take jewellery at their solid join with the head. Matching pairs on a
# side chignon use the two temples; the single ornament can go in the chignon.
pair_roots = {7:(133,79,229,79), 11:(133,77,229,77), 13:(120,111,241,111),
              22:(120,179,241,179), 26:(122,99,238,99), 31:(129,82,232,86),
              32:(133,82,229,82), 34:(115,173,246,173), 35:(124,95,240,95),
              36:(124,100,238,100), 38:(128,86,234,86)}
pin_roots = {7:(231,78), 11:(231,76), 13:(240,112), 22:(238,178),
             31:(122,69), 32:(231,80), 34:(242,174), 36:(112,177), 38:(216,64)}
high_knots = {3,9,14,16,21,25,27,29,41}
# Rigid teeth need a wider, deeper lock than a ribbon tied round a ponytail.
# A pin enters the base of an open loop; the loop itself must remain open.
rigid_targets = {
    8: {"pin": (237,80), "pair": ((124,84),(239,86)), "comb": (232,92)},
    10: {"pin": (236,80), "pair": ((123,84),(239,86)), "comb": (227,89)},
    13: {"pin": (230,78), "pair": ((120,86),(239,87)), "comb": (238,99)},
    14: {"pin": (198,66), "pair": ((136,83),(225,83))},
    15: {"pin": (232,78), "pair": ((126,84),(235,85)), "comb": (227,89)},
    21: {"pin": (198,66)},
    22: {"pin": (235,94), "pair": ((124,101),(239,101)), "comb": (226,85)},
    24: {"comb": (222,72)},
    25: {"pin": (198,61)},
    29: {"pin": (198,63)},
    34: {"pin": (249,103), "pair": ((98,178),(262,174)), "comb": (236,104)},
    36: {"pin": (97,188), "comb": (110,193)},
    39: {"comb": (222,74)},
}
hair = []
head_bounds = []
rigid_sockets = {}
for i,(path, mask_path, (lx, ly, rx, ry, x, y)) in enumerate(zip(media["hair"], media["headMasks"], sites, strict=True)):
    head = alpha(path)
    yy,xx = np.where(head > 16)
    head_bounds.append([int(xx.min()),int(yy.min()),int(xx.max())+1,int(yy.max())+1])
    mask = (head > 155) & (alpha(mask_path) > 140)
    if i in rigid_targets:
        rigid_sockets[i] = {kind: [hair_socket(mask,p,teeth=True) for p in target] if kind=="pair"
                            else hair_socket(mask,target,teeth=kind=="comb")
                            for kind,target in rigid_targets[i].items()}
    lx,ly,rx,ry = pair_roots.get(i,(lx,ly,rx,ry))
    x,y = pin_roots.get(i,(x,y))
    if i in high_knots:
        x,y = 198,y+6
    # Read the continuous cap beneath a topknot or the empty centre of a loop.
    crown = next(row+10 for row in range(32,100)
                 if mask[row:row+17,146:216].mean()>.95 and mask[row+12,137:225].mean()>.93)
    comb_target = (184, y+7) if i in high_knots else (round(x+(181-x)*.18), y-4)
    # A wreath follows the scalp. A loop or side bun beyond a gap adds no width.
    cap=mask[crown+6:crown+13].mean(axis=0)>.50
    def cap_edge(step):
        empty=0
        for col in range(181,181+step*105,step):
            empty=0 if cap[col] else empty+1
            if empty==4: return col-step*4
        return 181+step*90
    band_width=int(np.clip(cap_edge(1)-cap_edge(-1),108,145))
    sides = np.flatnonzero(mask[110])
    width = int(np.clip(sides[-1]-sides[0], 139, 157))
    fringe = np.flatnonzero(mask[55:140, 181])
    hair_top=int(np.flatnonzero(mask[:145,63:299].sum(axis=1)>2)[0])
    hair.append([*hair_socket(mask,(lx,ly)),*hair_socket(mask,(rx,ry)),*hair_socket(mask,(x,y)),
                 crown, width, int(np.clip(55+fringe[-1],83,114)), *hair_socket(mask,comb_target,teeth=True),band_width,hair_top])

shoulders = []
sleeve_edges = []
for path in [media["baseGarment"], *media["garments"]]:
    a = alpha(path)
    shoulders.append([int(np.flatnonzero(a[196:335, x]>135)[0])+196 for x in (116,139,158,204,223,246)])
    sleeve_edges.append([[int(np.percentile([np.flatnonzero(side[y+dy,:181]>120)[0]
                          for dy in (-1,0,1)],50)) for y in range(240,433,8)]
                         for side in (a,a[:,::-1])])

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
    halves = np.split(a,[cut],axis=axis)
    boxes = []
    for k,part in enumerate(halves):
        yy,xx = np.where(part>12)
        if k and axis==0: yy=yy+cut
        if k and axis==1: xx=xx+cut
        x0,x1=int(xx.min()),int(xx.max())+1
        y0,y1=int(yy.min()),int(yy.max())+1
        boxes.append([round(x0/a.shape[1],5),round(y0/a.shape[0],5),
                      round((x1-x0)/a.shape[1],5),round((y1-y0)/a.shape[0],5)])
    pairs[i] = boxes

# The painted hinge and shaft are separate from flowers, feathers and tassels.
# Measure the narrow shaft near its free tip before ornamentation branches off.
shafts = {}
rings = {}
aspects = [0]
for i in range(1,52):
    a=alpha(f"assets/v4.12/adornments/headwear-{i}.webp")
    h,w=a.shape
    aspects.append(round(h/w,4))
    if i in (6,7,8,9,12,13,14,15,16,22,23,27,30,31,34,35,37,43,45,48,51):
        boxes=pairs.get(i,[[0,0,1,1]])
        shafts[i]=[]
        for x,y,width,height in boxes:
            part=a[round(y*h):round((y+height)*h),round(x*w):round((x+width)*w)]
            ph,pw=part.shape
            bands=[]
            for u in (.08,.26):
                col=np.flatnonzero(part[:,round(pw*u)]>64)/ph
                bands.append((np.min(col),np.max(col)))
            ends=[]
            for u in (0,.60):
                t=(u-.08)/.18
                lo,hi=sorted(bands[0][j]+t*(bands[1][j]-bands[0][j]) for j in range(2))
                ends.extend([round(float(lo)-.045,3),round(float(hi)+.045,3)])
            shafts[i].append(ends)
    if i in (2,46,50):
        curve=[]
        for x in np.linspace(0,w-1,33).astype(int):
            ink=np.flatnonzero(a[:,x]>95)
            cut=.52
            if len(ink)>1:
                gaps=np.diff(ink);j=int(np.argmax(gaps))
                if gaps[j]>h*.09: cut=(ink[j]+ink[j+1])/(2*h)
            curve.append(round(float(cut),3))
        rings[i]=curve

data = {"hair":hair, "headBounds":head_bounds, "rigidSockets":rigid_sockets,
        "shoulders":shoulders, "sleeves":sleeve_edges, "silks":silks,
        "silkTops":silk_tops, "aspects":aspects, "pairs":pairs, "shafts":shafts, "rings":rings}
out = ["/* Measured by scripts/measure-wearables.py from the shipped character and silk images. */",
       "window.PrincessWearableLandmarks={"]
for key, rows in data.items():
    if isinstance(rows,list):
        lines = [",".join(json.dumps(row,separators=(",",":")) for row in rows[j:j+4]) for j in range(0,len(rows),4)]
        out += [f"  {key}:[", "    "+",\n    ".join(lines), "  ],"]
    else:
        out.append(f"  {key}:"+json.dumps(rows,separators=(",",":"))+",")
out.append("};\n")
(ROOT/"wearable-landmarks.js").write_text("\n".join(out),encoding="utf-8",newline="\n")
