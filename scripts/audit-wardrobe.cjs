// Start the game with npm start. Run node scripts/audit-wardrobe.cjs [face|clothing|props|views|belts].
// Each section emits JSON. Failures include the outfit, item and pose to reproduce.
const {chromium}=require('@playwright/test');
const fs=require('node:fs');
const config=require('../playwright.config.cjs');

async function check(section){
  const D=window.PrincessData,P=window.PrincessPoses,F=window.PrincessWearableFit,R=window.PrincessRenderer;
  const A=window.PrincessPropActions,base={...D.defaultLook,headwear:0,mask:0,makeup:0,wings:0,accessory:0,colors:D.defaultColors};
  const counts={},failures=[],stats={};
  const failuresByKind={};
  const point=(m,x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const tally=group=>counts[group]=(counts[group]||0)+1;
  function issue(name,...where){
    failuresByKind[name]=(failuresByKind[name]||0)+1;
    if(failures.filter(r=>r[0]===name).length<14)failures.push([name,...where]);
  }
  function record(key,value){
    stats[key]??={min:Infinity,max:-Infinity};
    stats[key].min=Math.min(stats[key].min,value);stats[key].max=Math.max(stats[key].max,value);
  }
  const cv=document.createElement('canvas');cv.width=362;cv.height=724;
  const ctx=cv.getContext('2d',{willReadFrequently:true});
  const svg=text=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(text);
  async function imagePixels(layers,height=724){
    ctx.resetTransform();ctx.clearRect(0,0,362,724);
    for(const [url,x=0,y=0] of layers)if(url)ctx.drawImage(await R.loadImage(url),x,y);
    return ctx.getImageData(0,0,362,height).data;
  }
  const alpha=(data,x,y)=>data[4*(Math.round(y)*362+Math.round(x))+3]||0;
  const inner=s=>s.replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'');
  const view=s=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 362 724">'+s+'</svg>';
  if(section==='face'){
    const faces=[],heights=260;
    const facial={mask:[],makeup:[]};
    for(const kind of Object.keys(facial))for(let i=1;i<D[kind].length;i++){
      const look={...base,[kind]:i},src=await R.forPhoto(look);
      const art=await imagePixels([[svg(D.renderLayer(kind,i,false,undefined,src,null,look))]],heights);
      const samples=[];let pupil=0;
      for(let y=95;y<=207;y++)for(let x=101;x<=257;x++){
        if(!alpha(art,x,y))continue;
        if(Math.min(Math.abs(x-151),Math.abs(x-208))<=4&&Math.abs(y-156)<=3)pupil=Math.max(pupil,alpha(art,x,y));
        if(alpha(art,x,y)>40)samples.push([x,y]);
      }
      facial[kind].push({samples,pupil});
    }
    const ornaments=[];
    for(let i=1;i<D.headwear.length;i++)ornaments[i]=await R.forPhoto({...base,headwear:i});
    for(let hair=0;hair<D.hair.length;hair++){
      const face=(await R.prepare({...base,hair})).avatar;
      faces[hair]=await imagePixels([[face]],heights);
      for(const [kind,items] of Object.entries(facial))items.forEach(({samples,pupil},k)=>{
        tally(kind+'Hair');const onFace=samples.filter(([x,y])=>alpha(faces[hair],x,y)>170).length;
        record(kind+'OnFacePixels',onFace);
        if(onFace<8||pupil>20)issue(kind+' face contact/pupil',hair,k+1,onFace,pupil);
      });
      for(let i=1;i<D.headwear.length;i++){
        const look={...base,hair,headwear:i},sources=ornaments[i];
        const head=D.hatFor(i)?await imagePixels([[(await R.prepare(look)).avatar]],heights):faces[hair];
        const front=inner(D.renderLayer('headwear',i,false,'front',sources,null,look));
        const back=inner(D.renderLayer('headwear',i,false,'back',sources,null,look));
        const worn=await imagePixels([[svg(view(back+front))]],heights);
        const shown=await imagePixels([[svg(view(front))]],heights);
        let contact=0,visible=0,pupil=0;
        for(let y=0;y<230;y++)for(let x=15;x<347;x++){
          const off=4*(y*362+x)+3;
          if(worn[off]>65&&head[off]>80)contact++;
          if(shown[off]>65||(worn[off]>80&&head[off]<128))visible++;
          if(Math.min(Math.abs(x-151),Math.abs(x-208))<=4&&Math.abs(y-156)<=3)pupil=Math.max(pupil,shown[off]);
        }
        let clipped=0;
        for(let x=0;x<362;x++)if(alpha(shown,x,0)>65)clipped++;
        if(clipped>2)issue('headdress cut by top',hair,i,clipped);
        record('headContactPixels',contact);record('headVisiblePixels',visible);
        if(contact<6||visible<30||pupil>32)issue('headdress contact/eyes',hair,i,contact,visible,pupil);
        tally('headdressHair');
      }
    }
  }
  if(section==='clothing'){
    // The foot matrices depend on the pose alone. Rasterize each actual shoe
    // once per pose and combine its pixels with every separately rendered hem.
    const faces=[];
    for(let h=0;h<D.hair.length;h++){
      const src=await R.prepare({...base,hair:h});
      faces.push(await imagePixels([[src.avatar]],260));
    }
    const silks=[];
    for(let i=6;i<D.wings.length;i++){
      const art=await R.loadImage(D.layerAssets('wings',i).paintedShoulderwear);
      ctx.clearRect(0,0,362,724);ctx.drawImage(art,0,0,64,64);
      const buf=ctx.getImageData(0,0,64,64).data;silks[i]=[];
      for(let y=0;y<64;y+=2)for(let x=0;x<64;x+=2)if(buf[4*(y*64+x)+3]>95)silks[i].push([(x+.5)/64,(y+.5)/64]);
    }
    const wingSamples=[];
    for(let i=1;i<=5;i++){
      const look={...base,wings:i},src=await R.forPhoto(look);
      const px=await imagePixels([[svg(D.renderLayer('wings',i,false,'back',src,null,look))]]);
      wingSamples[i]=[];
      for(let y=180;y<580;y+=5)for(let x=0;x<362;x+=5)if(alpha(px,x,y)>95)wingSamples[i].push([x,y]);
    }
    for(const {id:pose} of P.moves){
      const shoes=[];
      for(let id=-1;id<D.shoes.length;id++){
        const look={...base,pose,shoes:id},src=await R.forPhoto(look);
        const doc=new DOMParser().parseFromString(R.render(look,src),'image/svg+xml');
        const shoe=doc.getElementById('shoes-layer').outerHTML,skin=doc.getElementById('neck-layer').outerHTML;
        const defs=['bare-shin','ankle-blend','bare-join'].map(id=>doc.getElementById(id)?.outerHTML||'').join('');
        shoes.push({shoe:await imagePixels([[svg(view('<defs>'+defs+'</defs>'+shoe))]]),leg:await imagePixels([[svg(view('<defs>'+defs+'</defs>'+skin+shoe))]])});
      }
      for(let dress=-1;dress<D.dress.length;dress++){
        const look={...base,pose,dress},src=await R.prepare(look),r=P.skeleton(look);
        let cloth;
        if(src.posedBody)cloth=await imagePixels([[src.posedBody,-P.pad],[src.posedSleeves,-P.pad]]);
        else{
          const doc=new DOMParser().parseFromString(R.render(look,await R.forPhoto(look)),'image/svg+xml');
          const hem=doc.getElementById('cloth-hem')?.outerHTML||'';
          cloth=await imagePixels([[svg(view('<defs>'+hem+'</defs>'+doc.getElementById('princess-sprite').outerHTML))]]);
        }
        let collar=0;
        for(let y=215;y<=255;y++)for(let x=159;x<=201;x+=2)if(alpha(cloth,...point(r.trunk,x,y))>155)collar++;
        record('collarOnNeckPixels',collar);if(collar<12)issue('neckline detached',dress,pose,collar);
        tally('garmentPose');
        for(const [hair,face] of faces.entries()){
          const inverse=new DOMMatrix(r.head).inverse();let holes=0;
          for(let y=196;y<250;y++){
            const [wx,wy]=point(r.trunk,181,y);
            const local=new DOMPoint(wx,wy).matrixTransform(inverse);
            if(Math.max(alpha(face,local.x,local.y),alpha(shoes[0].leg,wx,wy),alpha(cloth,wx,wy))<100)holes++;
          }
          if(holes)issue('chin/neck/collar gap',hair,dress,pose,holes);
          tally('hairOutfitPose');
        }
        for(const [index,{shoe,leg}] of shoes.entries()){
          for(let side=0;side<2;side++){
            const m=r.feet[side],cx=side?201:161;
            let gap=0,maxGap=0,toe=0;
            for(let y=580;y<=662;y++){
              let covered=false;
              for(let dx=-4;dx<=4&&!covered;dx+=2){
                const p=point(m,cx+dx,y);
                covered=Math.max(alpha(cloth,...p),alpha(leg,...p))>85;
              }
              gap=covered?0:gap+1;maxGap=Math.max(gap,maxGap);
            }
            for(let y=655;y<685;y+=2)for(let x=cx-18;x<=cx+18;x+=2){
              const p=point(m,x,y);
              if(alpha(shoe,...p)>100&&alpha(cloth,...p)<80)toe++;
            }
            record('ankleGapRows',maxGap);record('visibleToeSamples',toe);
            if(maxGap>1||toe<8)issue('ankle/toe',dress,pose,index-1,side,maxGap,toe);
          }
          tally('footwearOutfitPose');
        }
        for(let i=1;i<D.wings.length;i++){
          let left=0,right=0,front=0,back=0;
          if(i<=5){
            let visible=0;
            for(const [x,y] of wingSamples[i]){
              const p=point(r.trunk,x,y),a=alpha(cloth,...p);
              if(a<64)visible++;else if(a>140){if(x<181)left++;else right++;}
            }
            if(!left||!right||visible<3)issue('wings detached/hidden',dress,pose,i,left,right,visible);
            tally('wingOutfitPose');continue;
          }
          const g=window.PrincessShoulderwear.geometry(i,dress,pose==='stand'?null:r);
          for(const [u,v] of silks[i]){
            const n=g.neutral(u,v),p=g.posed(u,v);
            if(g.inFront(u,v,...n))front++;else back++;
            if(n[1]>283||alpha(cloth,...p)<95)continue;
            if(n[0]<170)left++;if(n[0]>192)right++;
          }
          record('bilateralSilkContactSamples',Math.min(left,right));
          if(!left||!right||!front||!back)issue('silk shoulder/depth',dress,pose,i,left,right,front,back);
          tally('silkOutfitPose');
        }
      }
    }
  }
  if(section==='props'){
    const snapshots=[];
    for(let i=1;i<D.accessory.length;i++){
      const look={...base,accessory:i},r=P.skeleton(look),src=await R.forPhoto(look);
      const art=await imagePixels([[svg(D.renderLayer('accessory',i,false,undefined,src,null,look,r))]]);
      snapshots[i]=art;
    }
    for(let dress=-1;dress<D.dress.length;dress++)for(const {id:pose} of P.moves)for(let i=1;i<D.accessory.length;i++){
      const look={...base,dress,pose,accessory:i},r=P.skeleton(look),action=A[i],grip=D.gripFor(i);
      const box=r.prop.bounds.map(p=>point(r.fit,...p)),corners=box.flat();
      if(!corners.every(Number.isFinite)||box.some(([x,y])=>x<.3||x>361.7||y<.3||y>723.7))issue('framing',dress,pose,i);
      const anchor=action.belt?F.onTexture(r.prop,[.50,.05]):(()=>{
        const [dx,dy]=D.handOffsetFor(dress);return point(r.arms.right.wrist,grip.x+dx,grip.y+dy);
      })();
      const matrix=new DOMMatrix(r.prop.matrix).inverse(),origin=new DOMPoint(...anchor).matrixTransform(matrix);
      function inkNear(x,y){
        for(let yy=-4;yy<=4;yy++)for(let xx=-4;xx<=4;xx++)if(alpha(snapshots[i],x+xx,y+yy)>58)return true;
        return false;
      }
      if(!inkNear(origin.x,origin.y))issue('no paint at fastening/grip',dress,pose,i);
      if(grip.type==='suspended'||action.belt){
        const tilt=Math.abs(Math.atan2(r.prop.matrix[1],r.prop.matrix[0])*180/Math.PI);
        record('suspendedTiltDegrees',tilt);if(tilt>.1)issue('gravity',dress,pose,i,tilt);
      }
      if(action.support&&pose!=='kite'){
        const at=F.onTexture(r.prop,action.support),actual=point(r.arms.left.wrist,...window.PrincessCostumeFit[dress+1].slice(3,5));
        const error=dist(at,actual),[x,y,w,h]=r.prop.box;
        record('supportHandErrorPx',error);
        if(error>2||!inkNear(x+w*action.support[0],y+h*action.support[1]))issue('second hand',dress,pose,i,+error.toFixed(2));
        tally('secondHand');
      }
      if(action.mouth&&pose!=='kite'){
        const error=dist(F.onTexture(r.prop,action.mouth),point(r.head,181,190));
        record('fluteLipErrorPx',error);if(error>1)issue('flute lip',dress,pose,i,error);
        tally('fluteLip');
      }
      if(action.belt)tally('waist');
      tally('itemOutfitPose');
    }
  }
  if(section==='views'){
    // Render complete sport, photo and wardrobe looks, then remove just the
    // object from the same posed image to measure what is actually visible.
    for(let i=1;i<D.accessory.length;i++)for(const [k,{id:pose}] of P.moves.entries()){
      const dress=(i*17+k*9)%58-1,hair=(i*7+k)%D.hair.length;
      const look={...base,pose,dress,hair,accessory:i,headwear:1+(i+k)%51,wings:1+(i+3*k)%39,mask:(i+k)%3?0:1+(i+k)%33};
      const r=P.skeleton(look),src=await R.forPhoto(look),xml=R.render(look,src);
      const doc=new DOMParser().parseFromString(xml,'image/svg+xml');
      const item=doc.getElementById('accessory-layer');
      if(!item?.childElementCount){issue('missing worn object',i,dress,pose);continue;}
      item.remove();
      const full=await imagePixels([[svg(xml)]]),without=await imagePixels([[svg(new XMLSerializer().serializeToString(doc))]]);
      let visible=0,border=0,eye=0;
      for(let y=0;y<724;y++)for(let x=0;x<362;x++){
        const j=4*(y*362+x);
        if((x===0||x===361||y===0||y===723)&&full[j+3]>90)border++;
        if(Math.abs(full[j+3]-without[j+3])>40||full[j+3]>100&&Math.abs(full[j]-without[j])+Math.abs(full[j+1]-without[j+1])+Math.abs(full[j+2]-without[j+2])>48)visible++;
      }
      for(const cx of [151,208])for(let y=153;y<=159;y++)for(let x=cx-4;x<=cx+4;x++){
        const [xx,yy]=point(r.fit,...point(r.head,x,y)),j=4*(Math.round(yy)*362+Math.round(xx));
        if(Math.abs(full[j]-without[j])+Math.abs(full[j+1]-without[j+1])+Math.abs(full[j+2]-without[j+2])>50)eye++;
      }
      record('visibleObjectPixels',visible);record('itemChangedPupilPixels',eye);record('figureBorderPixels',border);
      if(visible<25||eye>2||border>2)issue('photo visibility/eyes/border',i,dress,pose,visible,eye,border);
      tally('fullPhoto');
    }
  }
  const adjustments={};
  if(section==='belts'||section==='measure-belts'){
    if(section==='measure-belts')window.PrincessPendantClearance={};
    const ornaments=[];
    for(let i=1;i<A.length;i++)if(A[i].belt){
      const art=await R.loadImage(D.layerAssets('accessory',i).paintedProp);
      ctx.clearRect(0,0,362,724);ctx.drawImage(art,0,0,42,56);
      const p=ctx.getImageData(0,0,42,56).data,points=[];
      for(let y=5;y<56;y+=2)for(let x=0;x<42;x+=2)if(p[4*(y*42+x)+3]>95)points.push([(x+.5)/42,(y+.5)/56]);
      ornaments.push([i,points]);
    }
    for(let dress=-1;dress<D.dress.length;dress++)for(const {id:pose} of P.moves)for(const [i,points] of ornaments){
      const look={...base,accessory:i,dress,pose},r=P.skeleton(look);
      const src=await R.prepare(look),sleeves=await imagePixels([[src.posedSleeves,-P.pad]]);
      const body=await imagePixels([[src.posedBody,-P.pad]]);
      const projected=points.map(uv=>F.onTexture(r.prop,uv));
      const exposed=(dx,dy)=>projected.filter(([x,y])=>alpha(sleeves,x+dx,y+dy)<110).length;
      const visible=exposed(0,0);
      if(section==='measure-belts'&&visible<points.length*.50){
        let best=null,bestCost=Infinity;
        for(let dx=-30;dx<=30;dx+=3)for(let dy=0;dy<=54;dy+=3){
          const count=exposed(dx,dy),cost=Math.hypot(1.8*dx,dy)+Math.max(0,.65-count/points.length)*360;
          if(cost<bestCost){bestCost=cost;best=[dx,dy];}
        }
        if(best.some(Boolean))adjustments[[dress,pose,i].join('/')]=best;
      }
      const anchor=r.beltLoop;let fastening=0;
      for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++)if(alpha(body,anchor[0]+dx,anchor[1]+dy)>125)fastening++;
      record('exposedPendantPercent',100*visible/points.length);record('fasteningOnClothPixels',fastening);
      if(visible<points.length*.50||fastening<8)issue('pendant hidden/loose',dress,pose,i,visible,points.length,fastening);
      tally('beltSleeveOutfitPose');
    }
  }
  for(const range of Object.values(stats))for(const key in range)range[key]=+range[key].toFixed(3);
  return {section,counts,stats,failuresByKind,failures,...(section==='measure-belts'?{adjustments}:{})};
}

(async()=>{
  const browser=await chromium.launch(config.use.launchOptions);
  try{
    const sections=process.argv[2]?[process.argv[2]]:['face','clothing','props','views','belts'];
    if(sections.some(s=>!['face','clothing','props','views','belts','measure-belts'].includes(s)))throw Error('Unknown audit section');
    for(const section of sections){
      const page=await browser.newPage();
      await page.goto(process.env.WARDROBE_URL||config.use.baseURL);
      const result=await page.evaluate(check,section);
      await page.close();console.log(JSON.stringify(result));
      if(process.env.WARDROBE_AUDIT_DIR)fs.writeFileSync(process.env.WARDROBE_AUDIT_DIR+'/'+section+'.json',JSON.stringify(result,null,2));
      if(result.failures.length)process.exitCode=1;
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
