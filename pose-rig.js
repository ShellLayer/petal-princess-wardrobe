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
  const wear=window.PrincessWearableFit;
  const articulated=look=>normalize(look.pose)!=='stand'||!!look._poseFrom||!!window.PrincessPropActions[look.accessory];
  const grip=(look,side)=>{
    const [dx,dy]=window.PrincessData.handOffsetFor(look.dress);
    if(side==='left')return window.PrincessCostumeFit[look.dress+1].slice(3,5);
    const g=wear.grip(look.accessory);
    return [(g?.x??315)+dx,(g?.y??405)+dy];
  };
  const wrap=a=>((a+540)%360)-180;
  function unpoint(m,x,y){
    const det=m[0]*m[3]-m[1]*m[2],dx=x-m[4],dy=y-m[5];
    return [(m[3]*dx-m[2]*dy)/det,(-m[1]*dx+m[0]*dy)/det];
  }
  function aim(right,palm,target,lowerElbow){
    const sx=right?241:121,ex=right?279:83,sign=right?1:-1;
    const x=target[0]-sx,y=target[1]-254;
    // An arm reaching forwards also moves in depth. Shorten its projected
    // length near the chest or face, while retaining the width of the sleeve.
    const reach=Math.hypot(x,y),scale=.68+.32*smooth(40,148,reach);
    const l1=Math.hypot(ex-sx,73)*scale,l2=Math.hypot(palm[0]-ex,palm[1]-327)*scale;
    const dist=Math.max(Math.abs(l1-l2)+.1,Math.min(l1+l2-.1,Math.hypot(x,y)));
    const direction=Math.atan2(y,x),spread=Math.acos(Math.max(-1,Math.min(1,(l1*l1+dist*dist-l2*l2)/(2*l1*dist))));
    const a=direction-spread,b=direction+spread;
    const score=t=>Math.cos(t)*sign*(lowerElbow?.24:.86)+Math.sin(t)*(lowerElbow?1.05:.76);
    const upper=score(a)>score(b)?a:b;
    const fore=Math.atan2(dist*Math.sin(direction)-l1*Math.sin(upper),dist*Math.cos(direction)-l1*Math.cos(upper));
    return [wrap((upper-Math.atan2(73,ex-sx))/radians),wrap((fore-Math.atan2(palm[1]-327,palm[0]-ex))/radians),scale];
  }
  function projectBone(x,y,dx,dy,angle,scale){
    const t=(scale-1)/(dx*dx+dy*dy),a=1+t*dx*dx,b=t*dx*dy,d=1+t*dy*dy;
    return times(around(x,y,angle),[a,b,b,d,x-a*x-b*y,y-b*x-d*y]);
  }
  // Inclusive outer bounds of the original 58 costumes, sampled in 16-pixel
  // horizontal bands. Include the widest hem and cuff when framing a pose.
  const clothBands=[[145,217],[120,240],[103,256],[89,271],[79,280],[77,282],[69,295],[56,310],[43,323],[31,335],[21,344],[18,347],[19,346],[18,344],[20,342],[34,329],[23,339],[21,343],[18,343],[11,350],[9,355],[6,357],[5,356],[3,358],[9,355],[19,349],[30,334],[72,278]];

  function skeleton(look){
    const id=normalize(look.pose),m=blended(look,id);
    const trunk=m.body?around(181,421,...m.body):identity;
    const action=window.PrincessPropActions[look.accessory];
    const kiteMix=look._poseFrom?mix(look._poseFrom==='kite'?1:0,id==='kite'?1:0,look._poseT):Number(id==='kite');
    const chosenHead=m.head?around(181,221,...m.head):identity;
    const head=times(trunk,times(chosenHead,around(181,216,(action?.head||0)*(1-kiteMix*.75))));
    const feet=(m.feet||defaults).map(([dx,dy,angle],i)=>around(i?201:161,650,angle,dx,dy));
    const arms={};
    let prop=null,secondary=null,beltLoop=null,angle=action?.tilt||0;
    const belt=action?.belt&&wear.beltPoint(look.accessory,look.dress);
    function makeArm(side,target,twist=0){
      const right=side==='right',shoulderX=right?241:121,elbowX=right?279:83;
      const palm=grip(look,side),[upper,fore,scale=1]=target?aim(right,palm,unpoint(trunk,...target),!!action?.mouth||(!right&&!!action?.support)):m[side]||[0,0];
      const shoulder=projectBone(shoulderX,254,elbowX-shoulderX,73,upper,scale);
      const elbow=point(shoulder,elbowX,327);
      const distal=projectBone(elbowX,327,palm[0]-elbowX,palm[1]-327,fore,scale);
      distal[4]+=elbow[0]-elbowX;distal[5]+=elbow[1]-327;
      const forearm=times(trunk,distal),wrist=times(forearm,around(...palm,twist));
      const upperMap=(x,y)=>{
        const swung=point(shoulder,x,y);
        const joint=smooth(229,263,y);
        return point(trunk,mix(x,swung[0],joint),mix(y,swung[1],joint));
      };
      const foreMap=(x,y)=>{
        const finger=smooth(palm[1]-28,palm[1]-9,y);
        const turned=twist?point(around(...palm,twist*finger),x,y):[x,y];
        return point(forearm,...turned);
      };
      const map=(x,y)=>{
        const distance=(x-elbowX)*(right?.43:-.43)+(y-327)*.90;
        const t=smooth(-16,17,distance);
        if(!t)return upperMap(x,y);if(t===1)return foreMap(x,y);
        const a=upperMap(x,y),b=foreMap(x,y);return [mix(a[0],b[0],t),mix(a[1],b[1],t)];
      };
      // Silk below the wrist follows its cuff and hangs under its own weight.
      function sleeve(x,y){
        if(y<425)return map(x,y);
        const atCuff=map(x,425),held=map(x,Math.min(y,450));
        const t=smooth(427,461,y);
        return [mix(held[0],atCuff[0],t),mix(held[1],atCuff[1]+y-425,t)];
      }
      return {wrist,map,sleeve,upper:upperMap,fore:(x,y)=>y>425?sleeve(x,y):foreMap(x,y)};
    }
    const originalR=makeArm('right'),originalL=makeArm('left');
    const palm=grip(look,'right'),leftPalm=grip(look,'left');
    arms.right=originalR;arms.left=originalL;
    if(action){
      const motion=action.motion,turn=Math.atan2(trunk[1],trunk[0])/radians;
      if(belt){
        beltLoop=point(trunk,belt[0],belt[1]-7);
        const clearance=p=>window.PrincessPendantClearance?.[[look.dress,p,look.accessory].join('/')]||[0,0];
        const extra=clearance(id),from=clearance(look._poseFrom||id);
        const cord=action.cord.map((n,j)=>n+mix(from[j],extra[j],look._poseT??1));
        prop=wear.propAt(look.accessory,[beltLoop[0]+cord[0],beltLoop[1]+cord[1]],0);
        const side=belt[0]<181?'left':'right',sign=side==='left'?-1:1;
        const touch=point(trunk,belt[0]+sign*35,belt[1]-21);
        const away=point(arms[side].wrist,...grip(look,side));
        const freedom=side==='left'?kiteMix:.16;
        if(freedom<1)arms[side]=makeArm(side,touch.map((v,i)=>mix(v,away[i],freedom)));
      }else{
        const moved=unpoint(trunk,...point(originalR.wrist,...palm));
        let desired=point(trunk,action.x+(moved[0]-palm[0])*motion,action.y+(moved[1]-palm[1])*motion);
        if(wear.grip(look.accessory).type!=='suspended')angle+=turn*.65+(m.right?.[1]||0)*motion*.19;
        if(action.mouth){
          const mouth=point(head,181,190);
          angle=mix(action.tilt+Math.atan2(head[1],head[0])/radians,126,kiteMix);
          const offset=wear.onTexture(wear.propAt(look.accessory,[0,0],angle),action.mouth);
          const lowered=point(trunk,235,286);
          desired=mouth.map((v,i)=>mix(v-offset[i],lowered[i],kiteMix));
        }
        arms.right=makeArm('right',desired,action.wrist||0);
        prop=wear.propAt(look.accessory,point(arms.right.wrist,...palm),angle);
        if(action.support){
          const contact=wear.onTexture(prop,action.support);
          const free=point(originalL.wrist,...leftPalm);
          arms.left=kiteMix===1?originalL:makeArm('left',contact.map((v,i)=>mix(v,free[i],kiteMix)));
          secondary=kiteMix<.02?contact:null;
        }
      }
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
      for(const piece of wear.headMounts(look.headwear,look.hair)){
        for(const p of piece.bounds)bounds.push(point(head,...p));
      }
      if(look.wings>5){
        const silk=window.PrincessShoulderwear.geometry(look.wings,look.dress,{arms,body,cloth});
        for(const v of [.25,.48,.66,.84,.97])for(const u of [.06,.22,.78,.94])bounds.push(silk.posed(u,v));
      }else rectangularBounds(window.PrincessAdornmentLayout.wings[look.wings],trunk);
      if(prop)bounds.push(...prop.bounds);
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
    return {id,trunk,head,feet,arms,body,cloth,fit,prop,secondary,beltLoop};
  }
  function hand(look,id=look.pose,side='right'){
    const r=skeleton({...look,pose:id}),p=point(r.arms[side].wrist,...grip(look,side));
    const [x,y]=point(r.fit,...p);return {x,y};
  }
  function detailPoint(look){
    const r=skeleton(look);
    if(!r.prop)return hand(look);
    const [x,y]=point(r.fit,...wear.onTexture(r.prop,[.5,.5]));
    return {x,y};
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
  function innerEdge(trace,y){
    const k=Math.max(0,Math.min(trace.length-1,(y-230)/6)),i=Math.floor(k);
    return mix(trace[i],trace[Math.min(i+1,trace.length-1)],k-i);
  }
  // The source artist drew each sleeve over a different skirt or pair of
  // trousers. Split at that painted seam before turning the arms. Project
  // only the fabric hidden just beneath the sleeve onto the bodice underneath.
  function splitCostume(paint,dress){
    const mark=window.PrincessCostumeFit[dress+1],end=mark[5];
    const body=new Uint8ClampedArray(paint);
    for(const [start,edge] of window.PrincessHemSkin[dress+1]){
      for(let x=start;x<=start+2*(edge.length-1);x++){
        const k=(x-start)/2,top=mix(edge[Math.floor(k)],edge[Math.ceil(k)],k%1);
        for(let y=Math.ceil(top);y<=640;y++)body[4*(y*W+x)+3]=0;
      }
    }
    const arms=[0,1].map(()=>({upper:new Uint8ClampedArray(paint.length),fore:new Uint8ClampedArray(paint.length)}));
    for(let y=228;y<end+3;y++){
      for(let s=0;s<2;s++){
        const seam=innerEdge(mark[6+s],y),border=innerEdge(mark[8+s],y);
        const index=x=>4*(y*W+(s?W-1-x:x));
        const cap=smooth(229,249,y);
        let safe=Math.min(179,Math.max(Math.ceil(seam+2),Math.ceil(border+2)));
        while(safe<178&&paint[index(safe)+3]<160)safe++;
        for(let x=0;x<Math.min(180,Math.ceil(Math.max(seam,border,safe)+2));x++){
          const p=index(x),a=paint[p+3];
          if(y<=end&&a&&x<seam+1){
            const sleeveAlpha=a*cap*Math.min(1,Math.max(0,seam+1-x));
            const along=(83-x)*.43+(y-327)*.90;
            const across=(x-83)*.90+(y-327)*.43;
            const round=Math.sqrt(Math.max(0,1-Math.min(1,(across/36)**2)));
            const capLength=3+17*round;
            const upper=sleeveAlpha*(1-smooth(capLength-5,capLength+2,along)),fore=sleeveAlpha*smooth(-capLength-2,5-capLength,along);
            for(let c=0;c<3;c++){arms[s].upper[p+c]=paint[p+c];arms[s].fore[p+c]=paint[p+c];}
            arms[s].upper[p+3]=upper;arms[s].fore[p+3]=fore;
          }
          if(x<border-1){body[p+3]=a*(1-cap);continue;}
          if(!cap||x>safe)continue;
          const sample=index(Math.min(179,safe+Math.max(0,Math.floor((safe-x)*.72))));
          if(paint[sample+3]<100)continue;
          const keep=smooth(seam+1,seam+5,x)*smooth(45,190,a);
          const shade=.96+.04*smooth(border,safe,x);
          for(let c=0;c<3;c++)body[p+c]=mix(paint[sample+c]*shade,paint[p+c],keep);
          body[p+3]=mix(a,paint[sample+3]*smooth(border-1,border+1,x),cap);
        }
      }
    }
    return {body,arms,end};
  }
  const partitions=new Map();
  async function garment(look,source,load){
    const palette=look.colors?.dress||0;
    const key=[look.dress,look.pose,palette,look._poseFrom||'',look._poseT||0,look.accessory].join('/');
    if(garmentCache.has(key))return garmentCache.get(key);
    const pk=look.dress+'/'+palette;
    let parts=partitions.get(pk);
    if(!parts){
      parts=splitCostume(pixelsOf(await load(source)),look.dress);
      save(partitions,pk,parts,3);
    }
    const r=skeleton(look),wide=()=>{const c=canvas();c.width=W+2*pad;return c;};
    const body=wide(),sleeves=wide(),bc=body.getContext('2d'),sc=sleeves.getContext('2d');
    if(look.dress===-1||look.dress===49){
      // The two trouser legs have their own meshes. A crossing step must never
      // stretch one triangle from the hem of one leg to the other ankle.
      const middle=look.dress===-1?178:180,top=look.dress===-1?416:424;
      paintMesh(bc,parts.body,[0,207,W,top],r.body,8);
      for(let i=0;i<2;i++){
        const map=(x,y)=>{
          const torso=r.body(x,y),leg=point(r.feet[i],x,y),t=smooth(top+10,614,y);
          return [mix(torso[0],leg[0],t),mix(torso[1],leg[1],t)];
        };
        paintMesh(bc,parts.body,[i?middle:0,top,i?W:middle,646],map,6,true);
      }
    }else paintMesh(bc,parts.body,[0,207,W,645],r.body,7);
    for(let i=0;i<2;i++){
      const arm=r.arms[i?'right':'left'];
      const left=i?180:0,right=i?W:182;
      paintMesh(sc,parts.arms[i].upper,[left,226,right,385],arm.upper,6,!!i);
      paintMesh(sc,parts.arms[i].fore,[left,278,right,parts.end+2],arm.fore,5.5,true);
    }
    const result={posedBody:body.toDataURL('image/png'),posedSleeves:sleeves.toDataURL('image/png')};
    if(r.secondary){
      const left=grip(look,'left'),out=canvas(),ctx=out.getContext('2d');
      const original=parts.arms[0].fore,frame=ctx.createImageData(W,H);
      for(let y=373;y<437;y++)for(let x=12;x<89;x++){
        const p=4*(y*W+x),red=original[p],green=original[p+1],blue=original[p+2];
        if(!original[p+3]||red<106||red-green<13||green-blue<7)continue;
        const dx=x-left[0],dy=y-left[1];
        if(dy<-3+dx*.26||dx>15)continue;
        for(let n=0;n<4;n++)frame.data[p+n]=original[p+n];
      }
      ctx.putImageData(frame,0,0);result.supportHand=out.toDataURL('image/png');
    }
    return save(garmentCache,key,result,7);
  }
  window.PrincessPoses=Object.freeze({moves,normalize,articulated,skeleton,hand,detailPoint,garment,matrix,pad,paintMesh});
})();
