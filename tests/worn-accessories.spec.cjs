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

test('shawls have a moving tail behind the arm, a fitted shoulder and stable dye edges',async({page})=>{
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
    expect(r.moved,JSON.stringify(r)).toBeGreaterThan(400);
    expect(r.edge,JSON.stringify(r)).toBe(0);
    expect(r.colour,JSON.stringify(r)).toBeGreaterThan(600);
  }
});

test('every held item touches the painted grip, and hanging objects stay upright through a bow',async({page})=>{
  test.setTimeout(60000);
  const report=await page.evaluate(async()=>{
    const D=window.PrincessData,R=window.PrincessRenderer,P=window.PrincessPoses;
    const c=document.createElement('canvas');c.width=362;c.height=724;
    const ctx=c.getContext('2d',{willReadFrequently:true}),errors=[];
    for(let i=1;i<D.accessory.length;i++){
      const grip=D.gripFor(i),poses=grip.type==='suspended'?['stand','bow','sleeves']:['stand'];
      for(const pose of poses){
        const look={...D.defaultLook,accessory:i,dress:[-1,14,54][i%3],pose,wings:0};
        const doc=new DOMParser().parseFromString(R.render(look,await R.forPhoto(look)),'image/svg+xml');
        const item=doc.getElementById('accessory-layer');
        const local=item.firstElementChild.transform.baseVal.consolidate().matrix;
        const rig=P.articulated(look)?P.skeleton(look):null;
        const [dx,dy]=D.handOffsetFor(look.dress);
        const framing=new DOMMatrix(rig.fit),belt=grip.type==='belt';
        const anchor=belt?new DOMPoint(...rig.beltLoop):new DOMPoint(grip.x+dx,grip.y+dy).matrixTransform(new DOMMatrix(rig.arms.right.wrist));
        const hand=anchor.matrixTransform(framing);
        if(belt&&(!item.closest('#princess-sprite')||doc.getElementById('holding-hand-layer').childElementCount))errors.push([i,pose,'waist order']);
        if(rig.secondary&&!doc.getElementById('supporting-hand-layer'))errors.push([i,pose,'second hand missing']);
        const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 362 724"><g transform="'+framing.toString()+'">'+item.outerHTML+'</g></svg>';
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

test('a flute meets the lips and both hands, then frees the kite hand',async({page})=>{
  const rows=await page.evaluate(async()=>{
    const D=PrincessData,P=PrincessPoses,R=PrincessRenderer,F=PrincessWearableFit;
    const pt=(m,xy)=>new DOMPoint(...xy).matrixTransform(new DOMMatrix(m));
    const rows=[];
    for(const pose of ['stand','bow','kite','turn']){
      const look={...D.defaultLook,dress:37,pose,accessory:39};
      const rig=P.skeleton(look),doc=new DOMParser().parseFromString(R.render(look,await R.forPhoto(look)),'image/svg+xml');
      const instrument=PrincessPropActions[39],lip=pt(rig.head,[181,190]),tip=F.onTexture(rig.prop,instrument.mouth);
      const hand=pt(rig.arms.left.wrist,PrincessCostumeFit[look.dress+1].slice(3,5)),target=F.onTexture(rig.prop,instrument.support);
      const free=pt(P.skeleton({...look,accessory:0}).arms.left.wrist,PrincessCostumeFit[look.dress+1].slice(3,5));
      rows.push({pose,lipGap:Math.hypot(tip[0]-lip.x,tip[1]-lip.y),supportGap:Math.hypot(hand.x-target[0],hand.y-target[1]),
        kiteHandGap:Math.hypot(hand.x-free.x,hand.y-free.y),hasFingers:!!doc.getElementById('supporting-hand-layer')});
    }
    return rows;
  });
  for(const row of rows){
    if(row.pose==='kite'){expect(row.lipGap).toBeGreaterThan(55);expect(row.hasFingers).toBe(false);expect(row.kiteHandGap).toBeLessThan(1);}
    else{expect(row.lipGap).toBeLessThan(1);expect(row.supportGap).toBeLessThan(1);expect(row.hasFingers).toBe(true);}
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
