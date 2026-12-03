const {test,expect}=require('@playwright/test');

test.beforeEach(async({page})=>{
  await page.goto('/');
  await expect(page.locator('#scene')).toHaveAttribute('data-ready','true');
});

test('pins enter real hair and each paired ornament lands on its own side',async({page})=>{
  const measured=await page.evaluate(async()=>{
    const D=window.PrincessData,R=window.PrincessRenderer,F=window.PrincessWearableFit;
    const c=document.createElement('canvas');c.width=362;c.height=724;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    async function pixels(source){
      ctx.clearRect(0,0,362,724);ctx.drawImage(await R.loadImage(source),0,0);
      return ctx.getImageData(0,0,362,724).data;
    }
    const pins=[];
    for(const hair of [3,6,31,32,36,38]){
      const look={...D.defaultLook,hair,headwear:8,mask:0},src=await R.forPhoto(look);
      const head=await pixels(src.avatar);
      const layer=phase=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(D.renderLayer('headwear',8,false,phase,src,null,look));
      const front=await pixels(layer('front')),back=await pixels(layer('back'));
      let hiddenShaft=0,decoration=0,xSum=0,ySum=0;
      for(let p=3;p<head.length;p+=4){
        if(back[p]>125&&head[p]>200)hiddenShaft++;
        if(front[p]>100){decoration++;xSum+=Math.floor(p/4)%362;ySum+=Math.floor(p/4/362);}
      }
      pins.push({hair,hiddenShaft,decoration,x:xSum/decoration,y:ySum/decoration});
    }
    const errors=[];
    for(let hair=0;hair<D.hair.length;hair++){
      for(const index of [18,23,30,33,40,44]){
        const [left,right]=F.headMounts(index,hair);
        const middle=p=>p.bounds.reduce((x,xy)=>x+xy[0]/4,0);
        if(!right||middle(right)-middle(left)<66)errors.push([hair,index]);
      }
    }
    return {pins,errors};
  });
  expect(measured.errors).toEqual([]);
  for(const p of measured.pins){
    expect(p.hiddenShaft,JSON.stringify(p)).toBeGreaterThan(11);
    expect(p.decoration,JSON.stringify(p)).toBeGreaterThan(85);
  }
  const high=measured.pins.find(p=>p.hair===3),low=measured.pins.find(p=>p.hair===36);
  expect(low.y-high.y).toBeGreaterThan(112);expect(high.x-low.x).toBeGreaterThan(70);
});

test('metal pins and comb teeth enter hair on open loops and low bunches while a tie stays at the ponytail', async ({page}) => {
  const result=await page.evaluate(async()=>{
    const R=PrincessRenderer,D=PrincessData,F=PrincessWearableFit;
    const canvas=document.createElement('canvas');canvas.width=362;canvas.height=724;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    async function pixels(url){
      ctx.clearRect(0,0,362,724);ctx.drawImage(await R.loadImage(url),0,0);
      return ctx.getImageData(0,0,362,275).data;
    }
    const counts=[];
    for(const [hair,headwear] of [[22,44],[34,39],[14,8],[21,12]]){
      const look={...D.defaultLook,hair,headwear},src=await R.forPhoto(look);
      const head=await pixels(src.avatar),hairMask=await pixels(R.files.headMasks[hair]);
      const rear=D.renderLayer('headwear',headwear,false,'back',src,null,look);
      const metal=await pixels('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(rear));
      let total=0,buried=0,exposed=0;
      for(let i=3;i<metal.length;i+=4){
        if(metal[i]<=95)continue;
        total++;if(head[i]<40)exposed++;
        if(head[i]>130&&hairMask[i]>115)buried++;
      }
      counts.push({total,buried,exposed});
    }
    const pins=F.headMounts(44,22),ties=F.headMounts(40,22);
    return {counts,drop:ties.map((tie,i)=>tie.anchor[1]-pins[i].anchor[1])};
  });
  for(const {total,buried,exposed} of result.counts){
    expect(total).toBeGreaterThan(40);expect(exposed).toBe(0);expect(buried/total).toBeGreaterThan(.85);
  }
  for(const drop of result.drop)expect(drop).toBeGreaterThan(45);
});

test('shawls have a hanging tail behind the arm, a fitted shoulder and stable dye edges',async({page})=>{
  const report=await page.evaluate(async()=>{
    const D=window.PrincessData,R=window.PrincessRenderer,P=window.PrincessPoses;
    const c=document.createElement('canvas');c.width=362+2*P.pad;c.height=724;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    async function pixels(source){
      ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(await R.loadImage(source),0,0);
      return ctx.getImageData(0,0,c.width,c.height).data;
    }
    const rows=[];
    for(const wings of [6,7,36]){
      const look={...D.defaultLook,dress:14,wings,accessory:0,pose:'stand',colors:{...D.defaultColors,wings:0}};
      const standing=await R.prepare(look),swinging=await R.prepare({...look,pose:'sleeves'});
      const dyed=await R.prepare({...look,colors:{...look.colors,wings:2}});
      const back=await pixels(standing.wornSilkBack),front=await pixels(standing.wornSilkFront);
      const lifted=await pixels(swinging.wornSilkBack),tint=await pixels(dyed.wornSilkFront);
      let left=0,right=0,tail=0,moved=0,edge=0,colour=0;
      for(let y=200;y<510;y++)for(let x=0;x<c.width;x++){
        const p=4*(y*c.width+x),rigX=x-P.pad;
        if(y<272&&front[p+3]>95){
          if(rigX>93&&rigX<143)left++;
          if(rigX>219&&rigX<269)right++;
        }
        if(y>366&&back[p+3]>70)tail++;
        if(y>270&&Math.abs(lifted[p+3]-back[p+3])>85)moved++;
        if(Math.abs(tint[p+3]-front[p+3])>1)edge++;
        if(front[p+3]>95&&Math.abs(tint[p]-front[p])+Math.abs(tint[p+2]-front[p+2])>22)colour++;
      }
      rows.push({wings,left,right,tail,moved,edge,colour});
    }
    return rows;
  });
  for(const r of report){
    expect(Math.min(r.left,r.right),JSON.stringify(r)).toBeGreaterThan(250);
    expect(r.tail,JSON.stringify(r)).toBeGreaterThan(220);
    expect(r.moved,JSON.stringify(r)).toBe(0);
    expect(r.edge,JSON.stringify(r)).toBe(0);
    expect(r.colour,JSON.stringify(r)).toBeGreaterThan(600);
  }
});

test('paired hairpins tuck into ring buns and paired tassels meet both temples on a side chignon',async({page})=>{
  const result=await page.evaluate(async()=>{
    const D=PrincessData,R=PrincessRenderer,F=PrincessWearableFit;
    const look={...D.defaultLook,hair:32,headwear:44,mask:0,wings:0,accessory:0};
    const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    ctx.canvas.width=362;ctx.canvas.height=228;
    async function pixels(url){
      ctx.clearRect(0,0,362,228);ctx.drawImage(await R.loadImage(url),0,0,362,724);
      return ctx.getImageData(0,0,362,228).data;
    }
    const src=await R.forPhoto(look),head=await pixels(src.avatar);
    const paint=async phase=>pixels('data:image/svg+xml;charset=utf-8,'+
      encodeURIComponent(D.renderLayer('headwear',44,false,phase,src,null,look)));
    const front=await paint('front'),back=await paint('back');
    const alpha=(data,x,y)=>data[4*(362*y+x)+3];
    let teethInOpening=0,buried=0,visibleButterfly=0;
    for(let y=38;y<110;y++)for(let x=68;x<294;x++){
      if(alpha(back,x,y)>95&&alpha(head,x,y)>210)buried++;
      if(alpha(front,x,y)>95&&alpha(head,x,y)>210)visibleButterfly++;
      // The butterfly wings may overhang the hair. Its insertion teeth must
      // stay inside solid hair instead of reappearing through the loop.
      const inside=alpha(head,x,y)<15&&((x>88&&x<121)||(x>241&&x<274))&&y>56&&y<93;
      if(inside&&alpha(back,x,y)>95)teethInOpening++;
    }
    const [l,r]=F.headMounts(40,36).map(m=>F.onTexture(m,[.5,.10]));
    const knot=F.headMounts(26,36)[0].bounds;
    return {buried,teethInOpening,visibleButterfly,templeDifference:Math.abs(l[1]-r[1]),
      knotRatio:(Math.max(...knot.map(p=>p[1]))-Math.min(...knot.map(p=>p[1])))/
        (Math.max(...knot.map(p=>p[0]))-Math.min(...knot.map(p=>p[0])))};
  });
  expect(result.buried).toBeGreaterThan(18);
  expect(result.teethInOpening).toBe(0);
  expect(result.visibleButterfly).toBeGreaterThan(100);
  expect(result.templeDifference).toBeLessThan(7);
  expect(result.knotRatio).toBeGreaterThan(1.4);
});

test('chest tassels keep their weave and a looped scarf folds to suit each sleeve',async({page})=>{
  const result=await page.evaluate(()=>{
    const S=PrincessShoulderwear;
    const tassel=S.geometry(30,14),widths=[.47,.61,.72].map(v=>tassel.neutral(.57,v)[0]-tassel.neutral(.43,v)[0]);
    const wide=S.geometry(7,14),narrow=S.geometry(7,37);
    const coatWidths=[wide,narrow].map(c=>Math.abs(c.neutral(.12,.72)[0]-c.neutral(.21,.72)[0]));
    // At the same point the wide sleeve covers the panel and the
    // narrow jacket lets it show over the bodice.
    const depth=[wide,narrow].map(c=>c.frontAmount(.72,.79,247,377));
    return {widths,coatWidths,depth};
  });
  for(const span of result.widths)expect(span).toBeCloseTo(30.24,1);
  for(const span of result.coatWidths)expect(span).toBeGreaterThan(13);
  expect(result.depth).toEqual([0,1]);
});

test('held objects meet the painted grip and hang vertically when an old pose is loaded',async({page})=>{
  test.setTimeout(60000);
  const report=await page.evaluate(async()=>{
    const D=window.PrincessData,R=window.PrincessRenderer;
    const c=document.createElement('canvas');c.width=362;c.height=724;
    const ctx=c.getContext('2d',{willReadFrequently:true}),errors=[];
    for(let i=1;i<D.accessory.length;i++){
      const grip=D.gripFor(i),poses=grip.type==='suspended'?['stand','bow','sleeves']:['stand'];
      for(const pose of poses){
        const look={...D.defaultLook,accessory:i,dress:[-1,14,54][i%3],pose,wings:0};
        const doc=new DOMParser().parseFromString(R.render(look,await R.forPhoto(look)),'image/svg+xml');
        const item=doc.getElementById('accessory-layer');
        const local=item.firstElementChild.transform.baseVal.consolidate().matrix;
        const fit=PrincessWearableFit.propMount(i,look.dress),belt=grip.type==='belt';
        const hand=new DOMPoint(...(fit.beltLoop||PrincessWearableFit.handPoint(look)));
        if(belt&&(item.getAttribute('mask')!=='url(#belt-depth)'||doc.getElementById('holding-hand-layer').childElementCount))errors.push([i,pose,'waist order']);
        if(doc.getElementById('supporting-hand-layer'))errors.push([i,pose,'duplicate hand']);
        const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 362 724">'+doc.querySelector('defs').outerHTML+item.outerHTML+'</svg>';
        ctx.clearRect(0,0,362,724);
        ctx.drawImage(await R.loadImage('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)),0,0);
        const patch=ctx.getImageData(Math.round(hand.x)-3,Math.round(hand.y)-3,7,7).data;
        if(!patch.some((value,p)=>p%4===3&&value>58))errors.push([i,pose,'disconnected']);
        if(grip.type==='suspended'&&Math.abs(Math.atan2(local.b,local.a)*180/Math.PI)>2)errors.push([i,pose,'tipped']);
      }
    }
    return errors;
  });
  expect(report).toEqual([]);
});

test('flute, scroll and carried toys stay alongside the resting palm and leave the other hand free',async({page})=>{
  const shapes=await page.evaluate(async()=>{
    const D=PrincessData,F=PrincessWearableFit,R=PrincessRenderer;
    return Promise.all([39,25,22,37].map(async accessory=>{
      const look={...D.defaultLook,dress:37,accessory},src=await R.forPhoto(look);
      const mount=F.propMount(accessory,look.dress),hand=F.handPoint(look);
      const xml=R.render(look,src),doc=new DOMParser().parseFromString(xml,'image/svg+xml');
      return {top:Math.min(...mount.bounds.map(p=>p[1])),handY:hand[1],toy:[22,37].includes(accessory),
        unchanged:xml===R.render({...look,pose:'kite',_poseFrom:'bow',_poseT:.34},src),
        free:F.handPoint(look,'left').join('/')===F.handPoint({...look,accessory:0},'left').join('/'),
        original:doc.getElementById('holding-hand-layer').getAttribute('data-original-hand')==='true',
        extra:!!doc.getElementById('supporting-hand-layer')};
    }));
  });
  for(const s of shapes){
    expect(s.top).toBeGreaterThan(295);
    if(s.toy)expect(s.top).toBeGreaterThan(s.handY);
    expect([s.unchanged,s.free,s.original,s.extra]).toEqual([true,true,true,false]);
  }
});

test('high crowns fit the portrait and a waist pendant remains visible over a stole',async({page})=>{
  const result=await page.evaluate(async()=>{
    const D=PrincessData,R=PrincessRenderer,F=PrincessWearableFit;
    const crownTops=[1,3,10,21,24,38].map(i=>Math.min(...F.headMounts(i,38)[0].bounds.map(p=>p[1])));
    const look={...D.defaultLook,dress:55,accessory:29,wings:39,headwear:10,pose:'step'};
    const doc=new DOMParser().parseFromString(R.render(look,await R.forPhoto(look)),'image/svg+xml');
    const belt=doc.getElementById('accessory-layer'),front=doc.getElementById('shawl-front-layer');
    const c=document.createElement('canvas');c.width=362;c.height=724;const g=c.getContext('2d',{willReadFrequently:true});
    async function pixels(){
      const url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(doc));
      g.clearRect(0,0,362,724);g.drawImage(await R.loadImage(url),0,0);return g.getImageData(0,0,362,724).data;
    }
    const above=!!(front.compareDocumentPosition(belt)&Node.DOCUMENT_POSITION_FOLLOWING),mask=belt.getAttribute('mask');
    const worn=await pixels();belt.remove();const bare=await pixels();let changed=0;
    for(let p=0;p<worn.length;p+=4)if(Math.abs(worn[p]-bare[p])+Math.abs(worn[p+1]-bare[p+1])+Math.abs(worn[p+2]-bare[p+2])>45)changed++;
    return {crownTops,above,mask,changed};
  });
  expect(Math.min(...result.crownTops)).toBeGreaterThan(1);
  expect(result.above).toBe(true);expect(result.mask).toBe('url(#belt-depth)');expect(result.changed).toBeGreaterThan(150);
});

test('prop sizes stay constant across costumes and preserve the visual scale of the actual objects',async({page})=>{
  const result=await page.evaluate(async()=>{
    const D=PrincessData,F=PrincessWearableFit,R=PrincessRenderer;
    const differences=[],widths={};
    const c=document.createElement('canvas');c.width=R.frame.width;c.height=R.frame.height;
    const g=c.getContext('2d',{willReadFrequently:true});
    for(let i=1;i<D.accessory.length;i++){
      const look={...D.defaultLook,dress:-1,accessory:i},base=F.propMount(i,-1).matrix;
      for(let dress=0;dress<D.dress.length;dress++){
        const matrix=F.propMount(i,dress).matrix;
        if(base.slice(0,4).some((v,j)=>Math.abs(v-matrix[j])>1e-8))differences.push([i,dress]);
      }
      const doc=new DOMParser().parseFromString(R.portraitSvg(look,await R.forPhoto(look)),'image/svg+xml');
      for(const node of [...doc.documentElement.children]){
        if(node.localName!=='defs'&&!['accessory-layer','parasol-canopy'].includes(node.id))node.remove();
      }
      const image=await R.loadImage('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(doc)));
      g.clearRect(0,0,c.width,c.height);g.drawImage(image,0,0);
      const pixels=g.getImageData(0,0,c.width,c.height).data;
      let left=c.width,right=-1;
      for(let j=3;j<pixels.length;j+=4)if(pixels[j]>72){
        const x=(j>>2)%c.width;left=Math.min(left,x);right=Math.max(right,x);
      }
      widths[i]=right-left+1;
    }
    return {differences,widths};
  });
  expect(result.differences).toEqual([]);
  const w=result.widths;
  // Compare visible paint in the worn artwork, including tassels and folded fan guards.
  expect(Math.min(w[14],w[34])).toBeGreaterThan(1.8*Math.max(w[6],w[9],w[31]));
  expect(Math.min(w[27],w[35])).toBeGreaterThan(Math.max(w[6],w[9]));
  expect(Math.min(w[21],w[41],w[45],w[50])).toBeGreaterThan(1.5*w[49]);
  expect(Math.min(w[11],w[12])).toBeGreaterThan(1.4*w[49]);
  expect(Math.max(w[26],w[29],w[36],w[44])).toBeLessThan(.55*w[49]);
});
