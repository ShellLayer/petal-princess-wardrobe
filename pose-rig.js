/* The costume is painted on a 362 × 724 paper doll. Poses share its joints,
   actual sleeve edges and original hand pixels across the wardrobe and stage. */
(() => {
  'use strict';

  const W=362,H=724,pad=100,radians=Math.PI/180;
  const moves = [
    {id:'stand',name:'站好'},
    {id:'bow',name:'行礼',body:[3,0,9,.98,.95],head:[9,0,4,.97,.92],left:[-11,-69],right:[8,67],feet:[[-3,0,-4],[1,0,2]]},
    {id:'sleeves',name:'舒袖',body:[-3,0,0,1,1],head:[-6,0,0,1,1],left:[2,78],right:[-8,47],feet:[[-5,0,-7],[4,0,6]]},
    {id:'step',name:'踏歌',body:[-4,-6,0,1,1],head:[3,0,0,1,1],left:[2,-45],right:[1,35],feet:[[-8,0,-9],[18,-22,16]]},
    {id:'kite',name:'牵纸鸢',body:[2,0,-1,1,1],head:[-10,0,0,1,1],left:[-13,107],right:[12,43],feet:[[-13,0,-8],[11,-5,9]]},
    {id:'turn',name:'侧身回望',body:[6,1,0,.88,1],head:[-13,1,0,.91,1],left:[-17,-48],right:[8,70],feet:[[12,-7,7],[-7,0,-12]]}
  ];
  const catalog=Object.fromEntries(moves.map(move=>[move.id,move]));
  const normalize=id=>Object.hasOwn(catalog,id)?id:'stand';
  const identity=[1,0,0,1,0,0];
  const point=(m,x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
  function around(cx,cy,angle,dx=0,dy=0,sx=1,sy=1){
    const cs=Math.cos(angle*radians),sn=Math.sin(angle*radians);
    const a=cs*sx,b=sn*sx,c=-sn*sy,d=cs*sy;
    return [a,b,c,d,cx+dx-a*cx-c*cy,cy+dy-b*cx-d*cy];
  }
  function times(a,b){
    const [e,f]=point(a,b[4],b[5]);
    return [a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],
      a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],e,f];
  }
  const mix=(a,b,t)=>a+(b-a)*t;
  const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  const matrix=m=>'matrix('+m.map(x=>Number(x.toFixed(5))).join(' ')+')';
  const defaults=[[0,0,0],[0,0,0]];
  function blended(look,id){
    if(!look._poseFrom)return catalog[id];
    const from=catalog[normalize(look._poseFrom)],to=catalog[id],t=look._poseT;
    const values=(a,b,base)=>base.map((v,i)=>mix(a?.[i]??v,b?.[i]??v,t));
    return {
      body:values(from.body,to.body,[0,0,0,1,1]),head:values(from.head,to.head,[0,0,0,1,1]),
      left:values(from.left,to.left,[0,0]),right:values(from.right,to.right,[0,0]),
      feet:defaults.map((base,i)=>values(from.feet?.[i],to.feet?.[i],base))
    };
  }
  const articulated=look=>normalize(look.pose)!=='stand'||!!look._poseFrom;
  const fans=new Set([6,7,8,9,10,30,31,42,48]);
  const grip=(look,side)=>{
    const [dx,dy]=window.PrincessData.handOffsetFor(look.dress);
    return [side==='left'?47-dx:315+dx,405+dy];
  };
  // Inclusive outer bounds of the original 58 costumes, sampled in 16-pixel
  // horizontal bands. Include the widest hem and cuff when framing a pose.
  const clothBands=[[145,217],[120,240],[103,256],[89,271],[79,280],[77,282],[69,295],[56,310],[43,323],[31,335],[21,344],[18,347],[19,346],[18,344],[20,342],[34,329],[23,339],[21,343],[18,343],[11,350],[9,355],[6,357],[5,356],[3,358],[9,355],[19,349],[30,334],[72,278]];

  function skeleton(look){
    const id=normalize(look.pose),m=blended(look,id);
    const trunk=m.body?around(181,421,...m.body):identity;
    const head=m.head?times(trunk,around(181,221,...m.head)):identity;
    const feet=(m.feet||defaults).map(([dx,dy,angle],i)=>around(i?201:161,650,angle,dx,dy));
    const arms={};
    for(const side of ['left','right']){
      const right=side==='right',shoulderX=right?241:121,elbowX=right?279:83;
      const [upper,fore]=m[side]||[0,0];
      const shoulder=around(shoulderX,254,upper);
      const wrist=times(trunk,times(shoulder,around(elbowX,327,fore-upper)));
      arms[side]={wrist,map(x,y){
        // The elbow bends over a strip of fabric, the fingers keep one rigid transform.
        const distance=(x-elbowX)*(right?.43:-.43)+(y-327)*.90;
        const bend=smooth(-29,27,distance);
        const bent=point(around(elbowX,327,(fore-upper)*bend),x,y);
        const swung=point(shoulder,...bent);
        const joint=smooth(229,286,y);
        return point(trunk,mix(x,swung[0],joint),mix(y,swung[1],joint));
      }};
    }
    function body(x,y){
      const top=point(trunk,x,y);
      const foot=point(feet[x<181?0:1],x,y);
      const legs=smooth(539,649,y),waist=1-smooth(395,587,y);
      // The two trouser legs part at the hem. Blend through the centre of a full skirt.
      const across=smooth(159,203,x);
      const hemLeft=point(feet[0],x,y),hemRight=point(feet[1],x,y);
      const separate=look.dress===-1?smooth(542,612,y):0;
      const hx=mix(mix(hemLeft[0],hemRight[0],across),foot[0],separate);
      const hy=mix(mix(hemLeft[1],hemRight[1],across),foot[1],separate);
      return [x+(top[0]-x)*waist+(hx-x)*legs,y+(top[1]-y)*waist+(hy-y)*legs];
    }
    function cloth(x,y){
      const torso=body(x,y),arm=arms[x<181?'left':'right'];
      const inner=Math.min(x,W-x);
      const palm=smooth(358,387,y)*(1-smooth(434,476,y));
      // The base outfit has separate trousers below its short tunic.
      const trousers=look.dress===-1?smooth(373,409,y):0;
      const span=1-smooth(66+17*palm,mix(142,102,trousers),inner);
      const weight=span*(1-smooth(433,mix(550,445,trousers),y));
      if(!weight)return torso;
      const cuff=Math.min(432,y),p=arm.map(x,cuff);
      return [mix(torso[0],p[0],weight),mix(torso[1],p[1]+y-cuff,weight)];
    }
    let fit=identity;
    if(articulated(look)){
      // Leave room for a raised elbow and for a long fan or parasol turned with the hand.
      const bounds=[[153,12],[205,12],[70,32],[271,32],[56,80],[287,80],[92,277],[264,277]].map(p=>point(head,...p));
      clothBands.forEach(([lo,hi],i)=>{
        for(const y of [200+i*16,208+i*16,216+i*16]){
          for(const x of [lo-2,lo+12,lo+26,hi-26,hi-12,hi+2])bounds.push(cloth(x,y));
        }
      });
      function rectangularBounds(row,matrix){
        if(!row)return;
        const [,x,y,w,h]=row;
        for(const xx of [x,x+w])for(const yy of [y,y+h])bounds.push(point(matrix,xx,yy));
      }
      rectangularBounds(window.PrincessAdornmentLayout?.headwear?.[look.headwear],head);
      rectangularBounds(window.PrincessAdornmentLayout?.wings?.[look.wings],trunk);
      const row=window.PrincessAdornmentLayout?.accessory?.[look.accessory];
      if(row){
        const [,x,y,w,h]=row;
        const gripAdjustment=window.PrincessData.handheldTransform(look.accessory,look.dress);
        const slide=gripAdjustment?.match(/^translate\(([-.\d]+) ([-.\d]+)\)/);
        const local=around(314,400,fans.has(look.accessory)?-13:[14,34].includes(look.accessory)?-16:0);
        const transform=times(arms.right.wrist,times(around(0,0,0,slide?+slide[1]:0,slide?+slide[2]:0),local));
        for(const xx of [x,x+w])for(const yy of [y,y+h])bounds.push(point(transform,xx,yy));
      }
      for(const side of ['left','right']){
        const sign=side==='left'?-1:1;
        for(const y of [283,322,351,380,403,425]){
          const x=181+sign*(y<300?95:y<350?112:147);
          bounds.push(arms[side].map(x,y));
        }
      }
      const left=Math.min(13,...bounds.map(p=>p[0])),right=Math.max(349,...bounds.map(p=>p[0]));
      const scale=Math.min(1,354/(right-left));
      const dx=Math.max(3-scale*left,Math.min(359-scale*right,181*(1-scale)));
      const top=Math.min(...bounds.map(p=>p[1]));
      const dy=Math.max(2-scale*top,682*(1-scale));
      fit=[scale,0,0,scale,dx,dy];
    }
    return {id,trunk,head,feet,arms,body,cloth,fit};
  }
  function hand(look,id=look.pose,side='right'){
    const r=skeleton({...look,pose:id}),p=point(r.arms[side].wrist,...grip(look,side));
    const [x,y]=point(r.fit,...p);return {x,y};
  }

  const garmentCache=new Map();
  function save(cache,key,value,max){
    cache.set(key,value);
    if(cache.size>max)cache.delete(cache.keys().next().value);
    return value;
  }
  const canvas=()=>Object.assign(document.createElement('canvas'),{width:W,height:H});
  function pixelsOf(img){
    const c=canvas(),ctx=c.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(img,0,0,W,H);
    return ctx.getImageData(0,0,W,H).data;
  }
  // Rasterize each continuous triangle onto a transparent canvas. Inverse
  // sampling avoids pale lines between mesh cells when a thin cuff bends.
  function paintMesh(ctx,src,box,map,spacing,over=false){
    const outWidth=ctx.canvas.width;
    const frame=ctx.createImageData(outWidth,H),dest=frame.data;
    const [xl,yt,xr,yb]=box;
    function tri(s0,s1,s2){
      const [[x0,y0],[x1,y1],[x2,y2]]=[s0[2],s1[2],s2[2]];
      const ax=x1-x0,ay=y1-y0,bx=x2-x0,by=y2-y0,det=ax*by-ay*bx;
      if(Math.abs(det)<.001)return;
      const loY=Math.max(0,Math.floor(Math.min(y0,y1,y2))),hiY=Math.min(H-1,Math.ceil(Math.max(y0,y1,y2)));
      const loX=Math.max(-pad,Math.floor(Math.min(x0,x1,x2))),hiX=Math.min(outWidth-pad-1,Math.ceil(Math.max(x0,x1,x2)));
      for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){
        const u=((x+.5-x0)*by-(y+.5-y0)*bx)/det,v=(ax*(y+.5-y0)-ay*(x+.5-x0))/det;
        if(u<-.00001||v<-.00001||u+v>1.00001)continue;
        const sx=s0[0]+(s1[0]-s0[0])*u+(s2[0]-s0[0])*v-.5,sy=s0[1]+(s1[1]-s0[1])*u+(s2[1]-s0[1])*v-.5;
        const xx=Math.min(W-2,Math.max(0,Math.floor(sx))),yy=Math.min(H-2,Math.max(0,Math.floor(sy)));
        const fx=Math.max(0,Math.min(1,sx-xx)),fy=Math.max(0,Math.min(1,sy-yy)),p=4*(yy*W+xx),q=p+4*W;
        const a0=(1-fx)*(1-fy)*src[p+3],a1=fx*(1-fy)*src[p+7],a2=(1-fx)*fy*src[q+3],a3=fx*fy*src[q+7],alpha=a0+a1+a2+a3;
        if(alpha<.75)continue;
        const off=4*(y*outWidth+x+pad);
        for(let c=0;c<3;c++)dest[off+c]=(src[p+c]*a0+src[p+4+c]*a1+src[q+c]*a2+src[q+4+c]*a3)/alpha;
        dest[off+3]=alpha;
      }
    }
    let old;
    for(let y=yt;;y=Math.min(y+spacing,yb)){
      const row=[];
      for(let x=xl;;x=Math.min(x+spacing,xr)){row.push([x,y,map(x,y)]);if(x===xr)break;}
      if(old)for(let i=1;i<row.length;i++){
        tri(old[i-1],old[i],row[i-1]);tri(old[i],row[i],row[i-1]);
      }
      old=row;if(y===yb)break;
    }
    if(over){
      const layer=canvas();layer.width=outWidth;
      layer.getContext('2d').putImageData(frame,0,0);ctx.drawImage(layer,0,0);
    }else ctx.putImageData(frame,0,0);
  }
  function skirtBehindSleeves(pixels){
    // Trace each side of the unobstructed skirt below the hands. This piece
    // of the original brocade stays behind the draped sleeve as it swings.
    const skirt=new Uint8ClampedArray(pixels.length);
    function insideEdge(right){
      const edges=[];
      for(let y=523;y<=555;y+=4){
        let edge=180,gap=0;
        for(let x=180;x>1;x--){
          const a=pixels[4*(W*y+(right?361-x:x))+3];
          if(a>90){gap=0;edge=x;}else if(++gap>5)break;
        }
        edges.push(edge);
      }
      return edges.sort((a,b)=>a-b)[4];
    }
    const hem=[insideEdge(false),insideEdge(true)];
    for(let y=343;y<552;y++){
      const t=Math.max(0,Math.min(1,(y-347)/192));
      const edges=hem.map(x=>mix(129,x+4,t));
      for(let x=Math.floor(edges[0]);x<W-Math.floor(edges[1]);x++){
        const i=4*(y*W+x),edge=Math.min(x-edges[0],361-x-edges[1]);
        if(!pixels[i+3]||edge<0)continue;
        skirt[i]=pixels[i];skirt[i+1]=pixels[i+1];skirt[i+2]=pixels[i+2];
        skirt[i+3]=pixels[i+3]*smooth(0,2,edge);
      }
    }
    return skirt;
  }
  async function garment(look,source,handSource,load){
    const key=[look.dress,look.pose,look.colors?.dress||0,look._poseFrom||'',look._poseT||0].join('/');
    if(garmentCache.has(key))return garmentCache.get(key);
    const [img,handMask]=await Promise.all([load(source),load(handSource)]);
    const r=skeleton(look),out=canvas();out.width=W+2*pad;
    // The sleeve, cuff and its falling silk remain one continuous surface.
    // Across the chest motion fades into the bodice. Below the fingertips
    // dangling material follows the hand while gravity keeps its hem down.
    const ctx=out.getContext('2d'),paint=pixelsOf(img);
    if(look.dress!==-1)paintMesh(ctx,skirtBehindSleeves(paint),[0,341,W,553],r.body,14);
    paintMesh(ctx,paint,[0,190,W,650],r.cloth,8,look.dress!==-1);
    // Under a deep bend the other side of the skirt can fold over the hand in
    // a flat drawing. Return the actual painted fingertips to the front.
    const mask=pixelsOf(handMask);
    for(const side of ['left','right']){
      const x0=side==='left'?8:270,y0=367,w=84,h=71;
      const tile=document.createElement('canvas');tile.width=w;tile.height=h;
      const tc=tile.getContext('2d'),patch=tc.createImageData(w,h),rgba=patch.data;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const px=x+x0,py=y+y0,p=4*(py*W+px),o=4*(y*w+x);
        const alpha=mask[4*(py*W+(side==='left'?361-px:px))+3];
        const red=paint[p],green=paint[p+1],blue=paint[p+2];
        if(!alpha||red<90||red-green<10||green-blue<6)continue;
        rgba[o]=red;rgba[o+1]=green;rgba[o+2]=blue;rgba[o+3]=paint[p+3]*alpha/255;
      }
      tc.putImageData(patch,0,0);
      ctx.save();ctx.translate(pad,0);ctx.transform(...r.arms[side].wrist);
      ctx.drawImage(tile,x0,y0);ctx.restore();
    }
    return save(garmentCache,key,out.toDataURL('image/png'),7);
  }
  window.PrincessPoses=Object.freeze({moves,normalize,articulated,skeleton,hand,garment,matrix,pad});
})();
