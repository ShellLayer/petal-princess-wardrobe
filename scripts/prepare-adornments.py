"""Prepare the painted hair ornaments, masks, shoulderwear and handheld objects.

The game uses only the small WebPs and the registered coordinates. To rebuild from
the collection sheets, use Python with Pillow, NumPy and SciPy installed.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage


ROOT = Path(__file__).resolve().parents[1]
DIR = ROOT / "assets/v4.12/adornments"
SHEETS = {
    "hold": ("accessory", 4, [42,43,44,45,46,47,48,49,50,51,12,14]),
    "hold-b": ("accessory", 4, [1,2,3,4,5,6,7,8,9,10,11,13]),
    "hold-c": ("accessory", 4, list(range(15,27))),
    "hold-d": ("accessory", 5, list(range(27,42))),
    "head": ("headwear", 4, [48,49,50,51,6,7,8,9,21,22,17,25]),
    "head-b": ("headwear", 4, [1,2,3,4,5,10,11,12,13,14,15,16]),
    "head-c": ("headwear", 4, [18,19,20,23,24,26,27,28,29,30,31,32]),
    "head-d": ("headwear", 5, list(range(33,48))),
    "mask": ("mask", 4, [30,31,32,33,1,2,4,6,8,10,11,16]),
    "mask-b": ("mask", 4, [3,5,7,9,12,13,14,15,17,18,19,20]),
    "mask-c": ("mask", 3, list(range(21,30))),
    "cloth": ("wings", 4, [36,37,38,39,6,7,14,15,18,19,31,35]),
    "cloth-b": ("wings", 4, [1,2,3,4,5,8,9,10,11,12,13,16]),
    "cloth-c": ("wings", 5, [17,20,21,22,23,24,25,26,27,28,29,30,32,33,34]),
    "hold-e": ("accessory", 3, [52,53,54,55,56,57]),
}
COUNTS = {"headwear":51, "mask":33, "wings":39, "accessory":57}
FANS = {6,7,8,9,10,30,31,42,48,52,55}
HANGING = {11,12,13,21,26,29,32,33,36,41,44,45,46,49,50,51,53,54,56,57}
SUPPORTED = {22,28,37}
HEAD_CAPS = {17,25}
HEAD_BANDS = {1,2,3,5,10,11,19,20,21,24,26,28,29,36,38,40,41,46,50}
HEAD_COMBS = {32,39,42,49}
HEAD_SMALL = {4,14,16,18,27,33,47}
CLOTH_COLLARS = {18,19,20,21,25,27,31,34,37}
CLOTH_CAPES = {14,15,16,17,23,29,33,38}
CLOTH_LONG_PANELS = {32,35,39}


def gutters(coverage, count):
    length=len(coverage)
    step=length/count
    smooth=ndimage.gaussian_filter1d(coverage.astype(float),1.8)
    edges=[0]
    for i in range(1,count):
        target=i*step
        options=np.arange(round(target-.30*step),round(target+.30*step)+1)
        distance=(options-target)/step
        score=smooth[options]+.085*distance**2
        edges.append(int(options[np.argmin(score)]))
    return [*edges,length]


def cells(sheet, columns, rows):
    # Grid spacing in a painted sheet varies. Split at the transparent gutters
    # between adjacent rows and columns. Keep detached beads and ribbons, but
    # drop tiny fragments of a neighbour that touch a cell boundary.
    rgba=np.asarray(sheet.convert("RGBA"))
    alpha=rgba[:,:,3]
    ys=gutters((alpha>35).mean(axis=1),rows)
    for top,bottom in zip(ys,ys[1:]):
        xs=gutters((alpha[top:bottom]>35).mean(axis=0),columns)
        for left,right in zip(xs,xs[1:]):
            tile=rgba[top:bottom,left:right].copy()
            ink=tile[:,:,3]>18
            labels,count=ndimage.label(ink,np.ones((3,3),bool))
            sizes=np.bincount(labels.ravel(),minlength=count+1)
            if not count:
                raise ValueError(f"Empty cell at x={left}, y={top}")
            central=sizes[1:].max()
            keep=sizes>=max(6,central*.00026)
            boundary=np.unique(np.r_[labels[0],labels[-1],labels[:,0],labels[:,-1]])
            keep[boundary]&=sizes[boundary]>=central*.07
            keep[0]=False
            selection=keep[labels]
            tile[:,:,3]*=ndimage.binary_dilation(selection,iterations=2)
            image=Image.fromarray(tile)
            yield image.crop(image.getbbox())


def pupil_centres(image):
    a = np.asarray(image)[:,:,3]
    height,width = a.shape
    labels,count = ndimage.label(a < 96)
    regions = ndimage.find_objects(labels)
    holes = []
    for i, region in enumerate(regions,1):
        if region is None:
            continue
        y,x = region
        if x.start==0 or y.start==0 or x.stop==width or y.stop==height:
            continue
        pixels = labels[region] == i
        if pixels.sum() < .009*width*height:
            continue
        yy,xx = np.nonzero(pixels)
        cx,cy = x.start+xx.mean(),y.start+yy.mean()
        if .08*width<cx<.92*width and .16*height<cy<.86*height:
            holes.append((cx,cy,pixels.sum(),x.stop-x.start,y.stop-y.start))
    candidates = []
    for left in holes:
        for right in holes:
            gap = (right[0]-left[0])/width
            if not (.25<gap<.70 and left[0]<.48*width and right[0]>.52*width):
                continue
            if min(left[3]/left[4],right[3]/right[4])<.80:
                continue
            score = min(left[2],right[2])/(1+8*abs(left[1]-right[1])/height)
            candidates.append((score,left[:2],right[:2]))
    if not candidates:
        raise ValueError("Two matching transparent eye openings were not found")
    _,left,right=max(candidates)
    return left,right


def axis_at(image, y, default=.5):
    a = np.asarray(image)[:,:,3]
    h,w = a.shape
    row = round(y*(h-1))
    yy,xx = np.where(a[max(0,row-2):min(h,row+3)]>110)
    return float(np.median(xx)/w) if len(xx) else default


def prop_box(index,image):
    w,h=image.size
    hand_x,hand_y=314,400
    if index in FANS:
        height=min(139,104*h/w)
        # Folding fans rest on their rib pivot. Long-handled fans pass across
        # the palm and can show a little of their handle below the fingers.
        anchor_y=.83 if index in (9,10,31) else .805
        hand_x,hand_y=316,406
    elif index in HANGING:
        height=min(108,77*h/w)
        anchor_y=.05
        hand_y=408
    elif index in SUPPORTED:
        height=min(78,64*h/w)
        anchor_y=.73
    elif index in (14,34):
        height=min(188,146*h/w)
        anchor_y=.90
    else:
        height=min(136,96*h/w)
        anchor_y=.88
        if index==25:
            height=min(90,66*h/w)
            anchor_y=.69
    width=height*w/h
    grip_x=axis_at(image,anchor_y)
    if index in SUPPORTED:
        grip_x=.40
    x,y=hand_x-grip_x*width,hand_y-anchor_y*height
    # The shared hand sits close to the frame edge. Fit the actual painted
    # outline after its fan/parasol tilt, scaling around the grip point.
    ys,xs=np.where(np.asarray(image)[:,:,3]>25)
    world_x=x+width*(xs+.5)/w
    world_y=y+height*(ys+.5)/h
    angle=-13 if index in FANS else -16 if index in (14,34) else 0
    radians=np.radians(angle)
    outer=(np.cos(radians)*(world_x-hand_x)-np.sin(radians)*(world_y-hand_y)).max()
    scale=min(1,(359-hand_x)/outer) if outer>0 else 1
    return [hand_x+(x-hand_x)*scale,hand_y+(y-hand_y)*scale,width*scale,height*scale]


def prop_right_edge(index,image,box):
    x,y,w,h=box
    yy,xx=np.where(np.asarray(image)[:,:,3]>20)
    px=x+(xx+.5)*w/image.width
    py=y+(yy+.5)*h/image.height
    angle=np.radians(-13 if index in FANS else -16 if index in (14,34) else 0)
    rotated_x=314+np.cos(angle)*(px-314)-np.sin(angle)*(py-400)
    return int(np.ceil(rotated_x.max()+1))


def head_box(index,image):
    w,h=image.size
    if index in HEAD_CAPS:
        return [100,130-min(112,162*h/w),162,min(112,162*h/w)]
    if index in HEAD_BANDS:
        width = 128 if index in (2,5,11,19,20,28,29,40,46,50) else 111
        height = min(70,width*h/w)
        base = 119 if index in (11,20,28) else 100
        return [181-width/2,base-height,width,height]
    if index in HEAD_COMBS:
        width=69
        height=min(47,width*h/w)
        return [202,102-height,width,height]
    if index in HEAD_SMALL:
        width=min(59,54*w/h)
        return [209,93-width*h/w,width,width*h/w]
    width=min(112,76*w/h)
    height=width*h/w
    # Pins enter the right side of the bun at a consistent height. Long
    # pendants fall next to the ear instead of into the eye.
    hanging_pins={8,9,22,23,37,44,45,51}
    return [253-width,79-(.23 if index in hanging_pins else .54)*height,width,height]


def cloth_box(index,image):
    w,h=image.size
    if index <= 5:
        width=279
        height=min(212,width*h/w)
        return [181-width/2,244-height*.26,width,height]
    if index in CLOTH_COLLARS:
        width=155 if index in (18,19,20,21,37) else 170
        height=min(87,width*h/w)
    elif index in CLOTH_CAPES:
        width=218
        height=min(221,width*h/w)
    elif index in CLOTH_LONG_PANELS:
        width=122 if index!=35 else 161
        height=min(235,width*h/w)
    else:
        width=232
        height=min(222,width*h/w)
    return [181-width/2,219,width,height]


def prepare_mask(image):
    left,right=pupil_centres(image)
    # Level both embroidered openings, then register their centres to the
    # doll's fixed pupils. Keep the artwork's eye-rim shading intact.
    dx,dy=right[0]-left[0],right[1]-left[1]
    if abs(dy/dx)>.009:
        image=image.rotate(np.degrees(np.arctan2(dy,dx)),resample=Image.Resampling.BICUBIC,expand=True)
        image=image.crop(image.getbbox())
        left,right=pupil_centres(image)
    scale=57/(right[0]-left[0])
    box=[151-left[0]*scale,156-(left[1]+right[1])*.5*scale,image.width*scale,image.height*scale]
    # Eye openings must admit the pupil and eyelid even on the most decorated
    # masks. The soft cut affects only pixels inside the two guaranteed windows.
    rgba=np.array(image)
    yy,xx=np.indices(rgba.shape[:2])
    world_x=box[0]+xx*scale
    world_y=box[1]+yy*scale
    for centre in (151,208):
        ellipse=((world_x-centre)/15.4)**2+((world_y-156)/8.1)**2
        rgba[:,:,3]=np.rint(rgba[:,:,3]*np.clip((ellipse-.96)/.08,0,1)).astype(np.uint8)
    return Image.fromarray(rgba),box


def dye_mask(image,kind,index):
    rgba=np.asarray(image)
    rgb=rgba[:,:,:3].astype(float)/255
    a=rgba[:,:,3]/255
    hsv=np.asarray(image.convert("RGB").convert("HSV")).astype(float)/255
    hue,sat,val=hsv.transpose(2,0,1)
    # Per-item hue selection: choose colored silk, lacquer or stone; reserve
    # small gold, ivory and dark stitched details. Metal or pearl pieces with
    # a largely neutral palette accept colour in the body, retaining glints.
    visible=(a>.85)&(val>.19)
    if not np.any(visible):
        return Image.new("RGBA",image.size)
    chroma=visible&(sat>.19)
    golden=(hue>.075)&(hue<.157)&(sat>.25)
    chromatic=chroma&~golden
    if chromatic.sum() > .11*visible.sum():
        voters=chromatic
    else:
        voters=chroma
    if voters.sum() > .075*visible.sum():
        bins=36
        hist=np.bincount((hue[voters]*bins).astype(int)%bins,weights=.25+sat[voters],minlength=bins)
        smooth=sum(np.roll(hist,j)*weight for j,weight in [(-2,.17),(-1,.60),(0,1),(1,.60),(2,.17)])
        primary=(int(np.argmax(smooth))+.5)/bins
        distance=np.abs((hue-primary+.5)%1-.5)
        weight=np.clip(1.1-distance/.18,0,1)*np.clip((sat-.035)/.21,0,1)
        # A cream silk fan may be mainly pale silk around much smaller
        # embroidered motifs. Allow the ivory mid-tones to take a wash.
        if kind in ("mask","wings","accessory") and (visible&(sat<.28)).sum()>.46*visible.sum():
            weight=np.maximum(weight,.70*np.clip((.34-sat)/.17,0,1))
    else:
        weight=np.ones_like(a)*.88
    if kind=="accessory" and index in (52,53,54,55,56,57):
        y=np.arange(image.height)[:,None]/image.height
        if index==54:
            # Only the lower wickerwork takes a light wash. Keep the berries red.
            weight=.56*np.clip((y-.69)/.05,0,1)*visible
        if index==57:
            # The blue lining and bow can change colour without tinting the pears.
            weight=np.clip((sat-.08)/.25,0,1)*((hue>.48)&(hue<.78)|(hue<.04)|(hue>.95))
        if index in (52,55):
            weight*=np.clip((.67-y)/.06,0,1)*np.clip((.65-sat)/.3,0,1)
        if index in (53,56):
            weight*=.78*np.clip((y-.18)/.15,0,1)
    lum=.2126*rgb[:,:,0]+.7152*rgb[:,:,1]+.0722*rgb[:,:,2]
    weight*=np.clip((lum-.065)/.17,0,1)*np.clip((1.02-lum)/.17,0,1)
    weight*=np.clip((a-.62)/.33,0,1)
    alpha=Image.fromarray(np.rint(255*np.clip(weight,0,1)).astype(np.uint8))
    alpha.thumbnail((144,144),Image.Resampling.LANCZOS)
    levels=np.rint(np.asarray(alpha)/8).clip(0,31)*255/31
    result=Image.new("RGBA",alpha.size,(255,255,255,255))
    result.putalpha(Image.fromarray(np.rint(levels).astype(np.uint8)))
    return result


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--partial",action="store_true",help="Build just the sheets already present for art review")
    args=parser.parse_args()
    layout={kind:[None]*(count+1) for kind,count in COUNTS.items()}
    right_edges=[None]*(COUNTS["accessory"]+1)
    files=[]
    for name,(kind,cols,ids) in SHEETS.items():
        path=DIR/(name+"-original.png")
        if args.partial and not path.exists():
            continue
        with Image.open(path) as sheet:
            pieces=list(cells(sheet,cols,len(ids)//cols))
        for index,image in zip(ids,pieces,strict=True):
            if kind=="mask":
                try:
                    image,box=prepare_mask(image)
                except ValueError as e:
                    raise ValueError(f"{name} mask {index}: {e}") from e
            else:
                box={"headwear":head_box,"accessory":prop_box,"wings":cloth_box}[kind](index,image)
                if kind=="accessory":
                    right_edges[index]=prop_right_edge(index,image,box)
            # Two output pixels per rig unit keep close-ups sharp on mobile.
            target=max(144,round(max(box[2:])*2.25))
            image.thumbnail((target,target),Image.Resampling.LANCZOS)
            prefix=f"{kind}-{index}"
            slot=len(files)
            for suffix,picture in [("",image),("-dye",dye_mask(image,kind,index))]:
                filename=prefix+suffix+".webp"
                picture.save(DIR/filename,format="WEBP",quality=85,method=4,exact=True)
                files.append((DIR/filename).relative_to(ROOT).as_posix())
            layout[kind][index]=[slot,*[round(n,3) for n in box]]
    if not args.partial and any(None in arr[1:] for arr in layout.values()):
        raise ValueError("The art sheets do not cover every wearable")
    (DIR/"media.json").write_text(json.dumps({"adornmentPieces":files},indent=2)+"\n",encoding="utf8")
    (ROOT/"adornment-layout.js").write_text(
        "/* Generated by scripts/prepare-adornments.py. Each row stores the asset index and rig rectangle. */\n"
        +"window.PrincessAdornmentLayout = "+json.dumps(layout,separators=(",",":"))+";\n"
        +"window.PrincessAdornmentRightEdges = "+json.dumps(right_edges,separators=(",",":"))+";\n",encoding="utf8")
    print(f"Prepared {len(files)//2} painted pieces and their selective colour masks.",flush=True)


if __name__=="__main__":
    main()
