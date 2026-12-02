const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
test('colour changes retain every sprite alpha edge and the original hands',async({page})=>{
 test.setTimeout(60000);await page.goto('/');await expect(page.locator('#scene')).toHaveAttribute('data-ready','true');
 const report=await page.evaluate(async()=>{
  const D=window.PrincessData,R=window.PrincessRenderer,c=document.createElement('canvas');c.width=362;c.height=724;const g=c.getContext('2d',{willReadFrequently:true}),result=[];
  const pixels=async url=>{g.clearRect(0,0,362,724);g.drawImage(await R.loadImage(url),0,0);return g.getImageData(0,0,362,724).data;};
  for(const kind of ['dress','hair'])for(let i=0;i<D[kind].length;i++){
   const look={...D.defaultLook,accessory:0,headwear:0,[kind]:i,colors:{...D.defaultColors,[kind]:kind==='dress'?4:5}},s=await R.prepare(look),raw=kind==='dress'?R.files.garments[i]:R.files.hair[i],before=await pixels(raw),after=await pixels(kind==='dress'?s.garment:s.avatar);let changedAlpha=0;
   for(let p=3;p<before.length;p+=4)if(before[p]!==after[p])changedAlpha++;
   let originalHand=true;if(kind==='dress'){const held=await R.prepare({...look,colors:{...D.defaultColors},accessory:6});originalHand=held.garment===R.files.garments[i];}
   result.push({kind,index:i,changedAlpha,originalHand});
  }return result;
 });
 for(const r of report){expect(r.changedAlpha,JSON.stringify(r)).toBe(0);expect(r.originalHand,JSON.stringify(r)).toBe(true);}
 fs.writeFileSync(test.info().outputPath('原图轮廓保留.json'),JSON.stringify(report,null,2));
});
test('collars and cuffs change colour while ankle skin remains unchanged',async({page})=>{
 await page.goto('/');await expect(page.locator('#scene')).toHaveAttribute('data-ready','true');
 const results=await page.evaluate(async()=>{
  const D=window.PrincessData,R=window.PrincessRenderer,c=document.createElement('canvas');c.width=362;c.height=724;const g=c.getContext('2d',{willReadFrequently:true});
  async function pixels(look,points){const img=await R.loadImage('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(R.render(look,await R.forPhoto(look))));g.clearRect(0,0,362,724);g.drawImage(img,0,0);return points.map(([x,y])=>Array.from(g.getImageData(x,y,1,1).data));}
  const look={...D.defaultLook,headwear:0,accessory:0,colors:{...D.defaultColors}},pts=[[164,245],[202,245],[70,373],[290,373]],clothing=[];
  for(let i=6;i<48;i++){const a=await pixels({...look,dress:i},pts),b=await pixels({...look,dress:i,colors:{...look.colors,dress:4}},pts);clothing.push({dress:i,differences:a.map((v,k)=>v.slice(0,3).reduce((s,n,j)=>s+Math.abs(n-b[k][j]),0))});}
  const skin=[];for(let i=0;i<D.shoes.length;i++){
    const boot=D.shoeIsBoot(i);
    const points=boot?[[154,652],[163,657],[197,652],[206,657]]:[[161,649],[201,649]];
    const a=await pixels({...look,shoes:i},points),b=await pixels({...look,shoes:i,colors:{...look.colors,shoes:4}},points);
    skin.push({shoe:i,boot,difference:Math.max(...a.flatMap((v,k)=>v.slice(0,3).map((n,j)=>Math.abs(n-b[k][j]))))});
  }
  return{clothing,skin};
 });
 for(const row of results.clothing)expect(row.differences.filter(v=>v>12).length,JSON.stringify(row)).toBeGreaterThanOrEqual(3);
 for(const row of results.skin)if(row.boot)expect(row.difference,JSON.stringify(row)).toBeGreaterThan(5);else expect(row.difference,JSON.stringify(row)).toBeLessThanOrEqual(3);
 fs.writeFileSync(test.info().outputPath('领袖与鞋口配色.json'),JSON.stringify(results,null,2));
});
test('painted shoe photos dye the cloth to the swatch and preserve the soles',async({page})=>{
 await page.goto('/');
 await expect(page.locator('#scene')).toHaveAttribute('data-ready','true');
 const report=await page.evaluate(async()=>{
  const D=window.PrincessData,R=window.PrincessRenderer;
  const base={...D.defaultLook,dress:-1,headwear:0,mask:0,wings:0,accessory:0};
  const palette=D.colorPalettes.shoes;
  const pink=palette.findIndex(swatch=>swatch.name==='桃粉');
  const ink=palette.findIndex(swatch=>swatch.name==='墨青');
  const target=palette[pink].color.slice(1).match(/../g).map(value=>parseInt(value,16));
  const canvas=document.createElement('canvas');
  canvas.width=362;canvas.height=724;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const channels=[0,1,2];
  async function photo(shoes,color) {
   const look={...base,shoes,colors:{...D.defaultColors,shoes:color}};
   const sources=await R.forPhoto(look);
   const required=[sources.footwearTile,sources.footwearFit];
   if(color)required.push(sources.footwearDye);
   if(required.some(source=>!source?.startsWith('data:image/'))||(!color&&sources.footwearDye)){
    throw new Error('Wrong embedded art for shoe '+shoes+' in colour '+color);
   }
   const image=await R.loadImage('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(R.render(look,sources)));
   ctx.clearRect(0,0,362,724);ctx.drawImage(image,0,0);
   return ctx.getImageData(131,657,100,25).data;
  }
  const items=[];
  for(let shoe=0;shoe<D.shoes.length;shoe++){
   const original=await photo(shoe,0),rose=await photo(shoe,pink),dark=await photo(shoe,ink);
   let closestPink=255,changed=0,fixedSole=0,soleDifference=0;
   for(let pixel=0;pixel<original.length;pixel+=4){
    if(original[pixel+3]<245)continue;
    const row=Math.floor(pixel/4/100);
    if(row<22){
     const difference=Math.max(...channels.map(ch=>Math.abs(rose[pixel+ch]-dark[pixel+ch])));
     if(difference>30){
      changed++;
      closestPink=Math.min(closestPink,Math.max(...channels.map(ch=>Math.abs(rose[pixel+ch]-target[ch]))));
     }
    }else if(row===24){
     fixedSole++;
     for(const current of [rose,dark]){
      soleDifference=Math.max(soleDifference,...channels.map(ch=>Math.abs(current[pixel+ch]-original[pixel+ch])));
     }
    }
   }
   items.push({shoe,changed,closestPink,fixedSole,soleDifference});
  }
  const barefoot=R.sources({...base,shoes:-1,colors:D.defaultColors});
  return {items,barefootArt:Object.keys(barefoot).filter(key=>key.startsWith('footwear'))};
 });
 expect(report.barefootArt).toEqual([]);
 for(const row of report.items){
  expect(row.changed,JSON.stringify(row)).toBeGreaterThan(120);
  expect(row.closestPink,JSON.stringify(row)).toBeLessThanOrEqual(12);
  expect(row.fixedSole,JSON.stringify(row)).toBeGreaterThan(5);
  expect(row.soleDifference,JSON.stringify(row)).toBeLessThanOrEqual(1);
 }
 fs.writeFileSync(test.info().outputPath('鞋面染色与原色鞋底.json'),JSON.stringify(report.items,null,2));
});
test('fan handles sit behind the original hand and hats contain tall hairstyles',async({page})=>{
 await page.goto('/');await expect(page.locator('#scene')).toHaveAttribute('data-ready','true');
 const result=await page.evaluate(async()=>{
  const D=window.PrincessData,R=window.PrincessRenderer,result={fans:[],hats:[]};
  for(const prop of [6,7,8,9,10,30,31,42,48]){
    const look={...D.defaultLook,accessory:prop},sources=await R.prepare(look);
    const doc=new DOMParser().parseFromString(R.render(look,sources),'image/svg+xml');
    const item=doc.getElementById('accessory-layer');
    const matrix=item.firstElementChild.transform.baseVal.consolidate().matrix;
    result.fans.push({prop,original:sources.garment===R.files.garments[look.dress],
      front:!!(item.compareDocumentPosition(doc.getElementById('holding-hand-layer'))&Node.DOCUMENT_POSITION_FOLLOWING),
      angle:Math.atan2(matrix.b,matrix.a)*180/Math.PI,requested:window.PrincessPropActions[prop].tilt});
  }
  const c=document.createElement('canvas');c.width=362;c.height=724;const g=c.getContext('2d',{willReadFrequently:true});
  for(const hair of [3,7,11,14,16,21,25,27,29])for(const headwear of [17,25]){const sources=await R.prepare({...D.defaultLook,hair,headwear});g.clearRect(0,0,362,724);g.drawImage(await R.loadImage(sources.avatar),0,0);const p=g.getImageData(0,0,362,35).data;let visible=0;for(let k=3;k<p.length;k+=4)if(p[k]>32)visible++;result.hats.push({hair,headwear,visible});}
  return result;
 });
 for(const f of result.fans){expect(f.original).toBe(true);expect(f.front).toBe(true);expect(f.angle).toBeCloseTo(f.requested,2);}
 expect(new Set(result.fans.map(f=>Math.round(f.angle))).size).toBeGreaterThan(4);
 for(const h of result.hats)expect(h.visible,JSON.stringify(h)).toBe(0);
});

test('the four illustrated outfits retain the original hands and have a continuous wrist at each cuff',async({page})=>{
 await page.goto('/');await expect(page.locator('#scene')).toHaveAttribute('data-ready','true');
 const rows=await page.evaluate(async()=>{
  const R=window.PrincessRenderer,width=362,height=724,canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  async function pixels(src){
   const image=await R.loadImage(src);
   ctx.clearRect(0,0,width,height);ctx.drawImage(image,0,0);
   return ctx.getImageData(0,0,width,height).data;
  }
  const result=[];
  for(const [i,donor] of [8,38,22,28].entries()){
   const current=await pixels(R.files.garments[53+i]),original=await pixels(R.files.garments[donor]);
   const weight=await pixels(R.files.garmentMasks[donor]);
   let restored=0,missingWrist=0,difference=0;
   for(let y=356;y<435;y++)for(let x=18;x<345;x++){
    const pixel=4*(y*width+x),sx=Math.min(x,width-x);
    if(sx>94||original[pixel+3]<249)continue;
    if(weight[pixel+3]<20){
     restored++;
     for(let c=0;c<4;c++)difference=Math.max(difference,Math.abs(original[pixel+c]-current[pixel+c]));
    }
    const along=-.58*(sx-60)+.815*(y-386),across=.815*(sx-60)+.58*(y-386);
    if(along>-3&&along<9&&Math.abs(across)<6&&current[pixel+3]<200)missingWrist++;
   }
   result.push({dress:53+i,restored,difference,missingWrist});
  }
  return result;
 });
 for(const row of rows){
  expect(row.restored).toBeGreaterThan(1900);
  expect(row.difference,JSON.stringify(row)).toBeLessThanOrEqual(3);
  expect(row.missingWrist,JSON.stringify(row)).toBe(0);
 }
});
