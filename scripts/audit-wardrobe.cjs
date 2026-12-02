// Start the game with npm start. Run node scripts/audit-wardrobe.cjs [face|clothing|props|views|belts].
// Each section emits JSON. Failures include the outfit, item and pose to reproduce.
const {chromium}=require('@playwright/test');
const fs=require('node:fs');
const config=require('../playwright.config.cjs');

async function check(section){
  const D=window.PrincessData,F=window.PrincessWearableFit,R=window.PrincessRenderer;
  const A=window.PrincessPropActions,base={...D.defaultLook,headwear:0,mask:0,makeup:0,wings:0,accessory:0,colors:D.defaultColors};
  const counts={},failures=[],stats={};
  const failuresByKind={};
  const oldPoses=['stand','bow','sleeves','step','kite','turn'];
  const tally=group=>counts[group]=(counts[group]||0)+1;
  function issue(name,...where){
    failuresByKind[name]=(failuresByKind[name]||0)+1;
    if(failures.filter(r=>r[0]===name).length<14)failures.push([name,...where]);
  }
  function record(key,value){
    stats[key]??={min:Infinity,max:-Infinity};
    stats[key].min=Math.min(stats[key].min,value);stats[key].max=Math.max(stats[key].max,value);
  }
  const width=section==='views'?R.frame.width:362;
  const cv=document.createElement('canvas');cv.width=width;cv.height=724;
  const ctx=cv.getContext('2d',{willReadFrequently:true});
  const svg=text=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(text);
  async function imagePixels(layers,height=724){
    ctx.resetTransform();ctx.clearRect(0,0,width,724);
    for(const [url,x=0,y=0] of layers)if(url)ctx.drawImage(await R.loadImage(url),x,y);
    return ctx.getImageData(0,0,width,height).data;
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
      const strands=await imagePixels([[R.files.headMasks[hair]]],heights);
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
        for(const piece of F.headMounts(i,hair)){
          if(!['shaft','teeth','loop'].includes(piece.depth)&&i!==4)continue;
          const [x,y]=piece.anchor;
          let support=0;
          for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
            if(alpha(strands,x+dx,y+dy)>128&&alpha(head,x+dx,y+dy)>150)support++;
          }
          record('hairUnderFastening',support);
          if(support<17)issue('fastener sits outside solid hair',hair,i,x,y,support);
        }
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
    // Every shoe is worn with each hem on the original artwork.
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
    {
      const shoes=[];
      for(let id=-1;id<D.shoes.length;id++){
        const look={...base,shoes:id},src=await R.forPhoto(look);
        const doc=new DOMParser().parseFromString(R.render(look,src),'image/svg+xml');
        const shoe=doc.getElementById('shoes-layer').outerHTML,skin=doc.getElementById('neck-layer').outerHTML;
        const defs=['bare-shin','ankle-blend','bare-join'].map(id=>doc.getElementById(id)?.outerHTML||'').join('');
        shoes.push({shoe:await imagePixels([[svg(view('<defs>'+defs+'</defs>'+shoe))]]),leg:await imagePixels([[svg(view('<defs>'+defs+'</defs>'+skin+shoe))]])});
      }
      for(let dress=-1;dress<D.dress.length;dress++){
        const look={...base,dress},src=await R.forPhoto(look);
        const doc=new DOMParser().parseFromString(R.render(look,src),'image/svg+xml');
        const hem=doc.getElementById('cloth-hem')?.outerHTML||'';
        const cloth=await imagePixels([[svg(view('<defs>'+hem+'</defs>'+doc.getElementById('princess-sprite').outerHTML))]]);
        const original=await imagePixels([[src.garment]]);
        let changed=0;
        for(let y=230;y<560;y++)for(let x=0;x<362;x++){
          const off=4*(y*362+x);
          if(original[off+3]!==cloth[off+3]||(original[off+3]&&[0,1,2].some(c=>original[off+c]!==cloth[off+c])))changed++;
        }
        record('changedOriginalArmAndTorsoPixels',changed);
        if(changed)issue('original arms or torso changed',dress,changed);
        let collar=0;
        for(let y=215;y<=255;y++)for(let x=159;x<=201;x+=2)if(alpha(cloth,x,y)>155)collar++;
        record('collarOnNeckPixels',collar);if(collar<12)issue('neckline detached',dress,collar);
        tally('originalGarment');
        for(const [hair,face] of faces.entries()){
          let holes=0;
          for(let y=196;y<250;y++){
            if(Math.max(alpha(face,181,y),alpha(shoes[0].leg,181,y),alpha(cloth,181,y))<100)holes++;
          }
          if(holes)issue('chin/neck/collar gap',hair,dress,holes);
          tally('hairOutfit');
        }
        for(const [index,{shoe,leg}] of shoes.entries()){
          for(let side=0;side<2;side++){
            const cx=side?201:161;
            let gap=0,maxGap=0,toe=0;
            for(let y=580;y<=662;y++){
              let covered=false;
              for(let dx=-4;dx<=4&&!covered;dx+=2){
                const p=[cx+dx,y];
                covered=Math.max(alpha(cloth,...p),alpha(leg,...p))>85;
              }
              gap=covered?0:gap+1;maxGap=Math.max(gap,maxGap);
            }
            for(let y=655;y<685;y+=2)for(let x=cx-18;x<=cx+18;x+=2){
              const p=[x,y];
              if(alpha(shoe,...p)>100&&alpha(cloth,...p)<80)toe++;
            }
            record('ankleGapRows',maxGap);record('visibleToeSamples',toe);
            if(maxGap>1||toe<8)issue('ankle/toe',dress,index-1,side,maxGap,toe);
          }
          tally('footwearOutfit');
        }
        for(let i=1;i<D.wings.length;i++){
          let left=0,right=0,front=0,back=0,overHand=0;
          if(i<=5){
            let visible=0;
            for(const [x,y] of wingSamples[i]){
              const a=alpha(cloth,x,y);
              if(a<64)visible++;else if(a>140){if(x<181)left++;else right++;}
            }
            if(!left||!right||visible<3)issue('wings detached/hidden',dress,i,left,right,visible);
            tally('wingOutfit');continue;
          }
          const g=window.PrincessShoulderwear.geometry(i,dress);
          const hands=[F.handPoint(look,'left'),F.handPoint(look,'right')];
          for(const [u,v] of silks[i]){
            const n=g.neutral(u,v);
            if(g.inFront(u,v,...n)){
              front++;
              if(n[1]>380&&hands.some(([x,y])=>Math.abs(x-n[0])<8&&Math.abs(y-n[1])<8)&&alpha(original,...n)>170)overHand++;
            }else back++;
            if(n[1]>283||alpha(cloth,...n)<95)continue;
            if(n[0]<170)left++;if(n[0]>192)right++;
          }
          record('bilateralSilkContactSamples',Math.min(left,right));
          record('silkInFrontOfHandSamples',overHand);
          if(overHand)issue('silk over original fingers',dress,i,overHand);
          if(!left||!right||!front||!back)issue('silk shoulder/depth',dress,i,left,right,front,back);
          tally('silkOutfit');
        }
      }
    }
  }
  if(section==='props'){
    const art=[];
    for(let i=1;i<D.accessory.length;i++){
      const look={...base,accessory:i},src=await R.forPhoto(look);
      art[i]=await imagePixels([[svg(D.renderLayer('accessory',i,false,undefined,src,null,look))]]);
    }
    for(let dress=-1;dress<D.dress.length;dress++){
      const garment=await imagePixels([[(await R.prepare({...base,dress})).garment]]);
      for(let i=1;i<D.accessory.length;i++){
        const look={...base,dress,accessory:i},mount=F.propMount(i,dress),g=D.gripFor(i);
        const artworkHeight=Math.hypot(mount.matrix[2],mount.matrix[3])*mount.box[3];
        const sizeError=Math.abs(artworkHeight-A[i].height);
        record('sizeDifferenceFromItemHeight',sizeError);
        if(sizeError>.01)issue('outfit resized the prop',dress,i,artworkHeight);
        if(mount.bounds.some(([x,y])=>!Number.isFinite(x+y)||x<.3-R.frame.margin||x>361.7+R.frame.margin||y<.3||y>723.7))issue('object framing',dress,i);
        const hand=mount.beltLoop||F.handPoint(look);
        let skinOrCloth=0;
        for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++)if(alpha(garment,hand[0]+dx,hand[1]+dy)>150)skinOrCloth++;
        if(skinOrCloth<8)issue('anchor off painted figure',dress,i,skinOrCloth);
        const contact=mount.beltLoop?hand.map((v,k)=>v+A[i].cord[k]):hand;
        const origin=new DOMPoint(...contact).matrixTransform(new DOMMatrix(mount.matrix).inverse());
        let ink=0;
        for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++)if(alpha(art[i],origin.x+x,origin.y+y)>58)ink++;
        if(!ink)issue('no paint at gripping point',dress,i);
        if(g.type==='suspended'||mount.beltLoop){
          const tilt=Math.abs(Math.atan2(mount.matrix[1],mount.matrix[0])*180/Math.PI);
          record('suspendedTiltDegrees',tilt);if(tilt>.1)issue('gravity',dress,i,tilt);
        }
        tally('itemOutfit');
      }
    }
  }
  if(section==='views'){
    // Compare complete looks under old save values and measure visible object pixels.
    for(let i=1;i<D.accessory.length;i++)for(const [k,pose] of oldPoses.entries()){
      const dress=(i*17+k*9)%58-1,hair=(i*7+k)%D.hair.length;
      const look={...base,pose,dress,hair,accessory:i,headwear:1+(i+k)%51,wings:1+(i+3*k)%39,mask:(i+k)%3?0:1+(i+k)%33};
      const src=await R.forPhoto(look),xml=R.portraitSvg(look,src);
      if(xml!==R.portraitSvg({...look,pose:'stand',_poseFrom:'turn',_poseT:.45},src))issue('legacy pose changed the artwork',i,dress,pose);
      const doc=new DOMParser().parseFromString(xml,'image/svg+xml');
      const item=doc.getElementById('accessory-layer');
      if(!item?.childElementCount){issue('missing worn object',i,dress,pose);continue;}
      item.remove();doc.getElementById('parasol-canopy')?.remove();
      const full=await imagePixels([[svg(xml)]]),without=await imagePixels([[svg(new XMLSerializer().serializeToString(doc))]]);
      let visible=0,border=0,eye=0;
      for(let y=0;y<724;y++)for(let x=0;x<width;x++){
        const j=4*(y*width+x);
        if((x===0||x===width-1||y===0||y===723)&&full[j+3]>90)border++;
        if(Math.abs(full[j+3]-without[j+3])>40||full[j+3]>100&&Math.abs(full[j]-without[j])+Math.abs(full[j+1]-without[j+1])+Math.abs(full[j+2]-without[j+2])>48)visible++;
      }
      for(const cx of [151+R.frame.margin,208+R.frame.margin])for(let y=153;y<=159;y++)for(let x=cx-4;x<=cx+4;x++){
        const j=4*(y*width+x);
        if(Math.abs(full[j]-without[j])+Math.abs(full[j+1]-without[j+1])+Math.abs(full[j+2]-without[j+2])>50)eye++;
      }
      record('visibleObjectPixels',visible);record('itemChangedPupilPixels',eye);record('figureBorderPixels',border);
      if(visible<25||eye>2||border>2)issue('photo visibility/eyes/border',i,dress,pose,visible,eye,border);
      tally('fullPhoto');
    }
  }
  if(section==='belts'){
    for(let dress=-1;dress<D.dress.length;dress++)for(let i=1;i<A.length;i++){
      if(!A[i].belt)continue;
      const look={...base,dress,accessory:i},src=await R.forPhoto(look);
      const doc=new DOMParser().parseFromString(R.render(look,src),'image/svg+xml');
      const item=doc.getElementById('accessory-layer'),defs=doc.querySelector('defs').outerHTML;
      const pixels=()=>imagePixels([[svg(view(defs+item.outerHTML))]]);
      const showing=await pixels();item.removeAttribute('mask');const all=await pixels();
      let visible=0,total=0;
      for(let off=3;off<all.length;off+=4){if(all[off]>95)total++;if(showing[off]>95)visible++;}
      record('exposedPendantPercent',100*visible/total);
      if(!total||visible<.50*total)issue('pendant hidden',dress,i,visible,total);
      tally('beltOutfit');
    }
  }
  for(const range of Object.values(stats))for(const key in range)range[key]=+range[key].toFixed(3);
  return {section,counts,stats,failuresByKind,failures};
}

(async()=>{
  const browser=await chromium.launch(config.use.launchOptions);
  try{
    const sections=process.argv[2]?[process.argv[2]]:['face','clothing','props','views','belts'];
    if(sections.some(s=>!['face','clothing','props','views','belts'].includes(s)))throw Error('Unknown audit section');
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
