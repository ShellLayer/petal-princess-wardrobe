"""Trace the inner sleeve on each painted garment; register its sash and hands."""
from pathlib import Path
import json

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d, median_filter
from PIL import Image

root = Path(__file__).resolve().parents[1]
media = json.loads((root/'asset-manifest.json').read_text('utf8'))
# The actual lower tips of wide hanging sleeves. Other cuffs finish near the hand.
ends = {6:450,7:448,8:553,9:456,10:462,13:503,14:554,15:559,21:559,
        24:438,25:438,27:437,30:440,31:439,32:439,34:445,35:441,
        38:500,42:437,45:436,51:439,53:546,54:505}
wide_edges={
    8: [140,135,127,119,109,101,81,60], 13:[139,137,135,126,116,97,72,65],
    14:[139,140,138,132,117,108,97,79], 15:[142,137,129,123,113,96,78,54],
    21:[143,136,133,124,115,107,96,89], 38:[140,134,130,122,111,95,69,62],
    53:[139,134,128,118,109,97,73,57], 54:[139,138,132,128,120,103,71,66]
}
# Left and right loop (drawing x) and height (y) of the visible belt, waist
# seam or frog fastening. Open coats use the visible strip of the inner sash.
waists = [
    (135,144,333),(144,215,322),(145,215,322),(145,214,322),(144,215,322),
    (145,213,324),(146,215,322),(139,220,321),(139,220,326),(142,219,325),
    (138,222,339),(143,215,330),(139,216,329),(137,221,328),(138,218,329),
    (141,216,303),(142,215,294),(140,218,333),(137,219,326),(140,217,326),
    (143,217,326),(140,216,308),(161,198,306),(163,197,326),(142,219,326),
    (164,198,328),(164,198,330),(139,222,348),(140,219,337),(141,218,332),
    (138,222,332),(139,149,322),(174,187,347),(174,188,333),(140,149,335),
    (140,150,326),(141,219,327),(139,219,329),(138,218,326),(141,218,324),
    (140,219,339),(139,219,325),(141,218,343),(165,197,324),(141,219,338),
    (173,188,325),(140,150,278),(173,188,302),(137,149,329),(140,219,331),
    (138,219,325),(147,216,327),(169,193,379),(172,188,325),(140,219,329),
    (143,219,327),(144,217,311),(140,220,337)]
sample_y = np.arange(230, 567, 6)

def inner_seam(rgba, end, dress):
    alpha = rgba[:,:,3]
    rgb = cv2.GaussianBlur(rgba[:,:,:3], (3,3), .7).astype(float)
    edges = np.linalg.norm(rgb[:,2:]-rgb[:,:-2],axis=2)
    edges = np.pad(edges, ((0,0),(1,1)))
    xs = np.arange(166)
    ys = np.arange(230,end+1)
    aim = np.interp(ys,[230,253,280,315,350,380,409,440,500,565],
                    [145,136,130,123,113,104,94,83,60,43])
    cost = np.empty((len(ys),len(xs)))
    for j,y in enumerate(ys):
        distance = abs(xs-aim[j])
        cost[j] = .11*distance + .014*np.maximum(0,distance-14)**2
        cost[j] -= np.minimum(edges[y,xs],70)*.071
        if y>285:
            empty=alpha[y,xs]<30
            # Reward an internal gap but not the air outside the sleeve.
            internal=empty & (np.cumsum(alpha[y,xs]>100)>3)
            cost[j] -= internal*8
    previous=cost[0].copy(); parents=np.zeros(cost.shape,np.int16)
    for j in range(1,len(ys)):
        candidates=[]
        for step in (-2,-1,0,1,2):
            shifted=np.roll(previous,step)+abs(step)*.6
            if step>0: shifted[:step]=1e7
            if step<0: shifted[step:]=1e7
            candidates.append(shifted)
        hops=np.argmin(candidates,axis=0)-2
        parents[j]=xs-hops
        previous=cost[j]+np.min(candidates,axis=0)
    trace=[int(np.argmin(previous))]
    for j in range(len(ys)-1,0,-1):
        trace.append(parents[j,trace[-1]])
    trace=np.asarray(trace[::-1],float)
    if dress in wide_edges:
        traced=np.interp(ys,[260,300,340,380,420,460,500,540],wide_edges[dress])
        weight=np.clip((ys-243)/24,0,1)
        trace=trace*(1-weight)+traced*weight
    outline=[]
    for y in range(230,567):
        row=alpha[y,:181]>65
        # Find the skirt half connected to the centre, ignoring a narrow
        # painted stitch. A genuine open gap separates its edge from the cuff.
        broad=cv2.morphologyEx(row[None,:].astype('uint8'),cv2.MORPH_CLOSE,np.ones((1,5),np.uint8))[0]
        blank=np.flatnonzero(~broad[:165].astype(bool))
        edge=int(blank[-1]+1) if len(blank) else 0
        j=min(y-230,len(trace)-1)
        if y<end:
            if edge>0 and row[:max(0,edge-5)].sum()>5 and abs(edge-trace[j])<39:
                trace[j]=min(trace[j],edge-2)
            estimate=max(edge,trace[j]-6)
            shoulder=np.clip((y-247)/37,0,1)
            estimate=edge*(1-shoulder)+estimate*shoulder
        else:estimate=edge
        outline.append(estimate)
    outline=gaussian_filter1d(median_filter(np.array(outline),size=13),3)
    # Meet the lower edge of the sleeve in clear air instead of picking up a
    # thin slice of skirt beyond the cuff.
    for j,y in enumerate(ys):
        if y<end-12:continue
        opaque=np.flatnonzero(alpha[y,:165]>72)
        if opaque.size:
            t=np.clip((y-end+12)/12,0,1)
            trace[j] += min(0,opaque[0]-3-trace[j])*t
    seam=[int(round(np.interp(y,ys,trace))) if y<=end else 0 for y in sample_y]
    return seam,[int(round(outline[y-230])) for y in sample_y]

def left_grip(rgba):
    p=rgba[389:433,10:77].astype(float)
    skin=(p[:,:,3]>160)&(p[:,:,0]>130)&(p[:,:,0]-p[:,:,1]>19)&(p[:,:,1]-p[:,:,2]>12)
    yy,xx=np.where(skin)
    # The pinch is above the lowest fingertips and inward of the outer pinky.
    return [round(float(np.percentile(xx,13)))+10+8,round(float(np.percentile(yy,96)))+389-13]

# Lower edges of the original embroidered hems, read at ankle height.
# The first six have scallops and a rear underskirt. The remainder have a
# shallow woven border which can be followed locally within a narrow band.
hem_levels=[620,619,620,618,619,620,630,630,634,628,633,633,632,634,634,632,
            632,634,632,633,637,635,636,636,632,633,630,634,634,634,632,631,
            632,632,634,632,630,630,633,630,631,629,634,631,634,633,634,636]
lace_edges=[
    [630,610,611,616,620,619,615,610,630],
    [631,609,612,616,618,619,616,613,630],
    [630,606,609,614,618,619,617,615,630],
    [630,607,612,616,618,616,611,606,630],
    [631,608,610,615,619,616,610,606,630],
    [630,616,611,615,619,619,616,614,630],
]
def hem_skin(rgba,dress):
    rgb=rgba[:,:,:3].astype(float)
    cols=np.arange(135,230);ys=np.arange(585,641)
    expected=(np.interp(cols,[135,148,155,165,179,190,202,214,229],lace_edges[dress])
              if dress<6 else np.full(len(cols),hem_levels[dress]))
    costs=[]
    for x,centre in zip(cols,expected):
        edge=np.linalg.norm(rgb[np.minimum(639,ys+1),x]-rgb[ys-2,x],axis=1)
        cost=np.minimum(np.abs(ys-centre),50)**1.65*1.65-.21*np.minimum(edge,125)
        costs.append(cost)
    total=costs[0];backs=[]
    for cost in costs[1:]:
        transitions=total[:,None]+np.abs(ys[:,None]-ys[None,:])*1.9
        parent=np.argmin(transitions,axis=0);backs.append(parent)
        total=cost+transitions[parent,np.arange(len(ys))]
    k=int(np.argmin(total));line=[int(ys[k])+1]
    for parent in reversed(backs):
        k=parent[k];line.append(int(ys[k])+1)
    return [[int(cols[0]),[int(y) for y in median_filter(line[::-1],size=3)[::2]]]]

rows=[]
hems=[]
for i, path in enumerate([media['baseGarment'],*media['garments']],-1):
    im=np.asarray(Image.open(root/path).convert('RGBA'))
    end=ends.get(i,432)
    left,body_l=inner_seam(im,end,i)
    right,body_r=inner_seam(im[:,::-1],end,i)
    rows.append([*waists[i+1],*left_grip(im),end,left,right,body_l,body_r])
    hems.append(hem_skin(im,i) if 0<=i<48 else [])
assert len(rows)==len(waists)==58
lines=['/* Source contours and fastening points measured by scripts/measure-costumes.py. */',
       'window.PrincessCostumeFit=[']
lines += ['  '+json.dumps(r,separators=(',',':'))+(',' if i+1<len(rows) else '') for i,r in enumerate(rows)]
lines+= ['];','window.PrincessHemSkin=[']
lines+=['  '+json.dumps(h,separators=(',',':'))+(',' if i+1<len(hems) else '') for i,h in enumerate(hems)]
(root/'costume-landmarks.js').write_text('\n'.join([*lines,'];','']),encoding='utf8',newline='\n')
