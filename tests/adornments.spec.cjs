const {test,expect}=require('@playwright/test');

test('all painted eye masks leave both pupils visible on the dressed doll',async({page})=>{
  await page.goto('/');
  await expect(page.locator('#scene')).toHaveAttribute('data-ready','true');
  const measured=await page.evaluate(async()=>{
    const D=window.PrincessData,R=window.PrincessRenderer;
    const canvas=document.createElement('canvas');
    canvas.width=362;canvas.height=724;
    const context=canvas.getContext('2d',{willReadFrequently:true});
    const base={...D.defaultLook,headwear:0,accessory:0,wings:0,mask:0};
    async function pixels(look){
      const sources=await R.forPhoto(look);
      const svg=R.render(look,sources);
      const image=await R.loadImage('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg));
      context.clearRect(0,0,362,724);
      context.drawImage(image,0,0);
      return context.getImageData(113,108,135,89).data;
    }
    const bare=await pixels(base);
    const results=[];
    for(let i=1;i<D.mask.length;i++){
      const face=await pixels({...base,mask:i,colors:{...base.colors,mask:4}});
      let eyeChange=0,painted=0;
      for(let y=0;y<89;y++)for(let x=0;x<135;x++){
        const offset=4*(y*135+x);
        const difference=Math.max(...[0,1,2,3].map(c=>Math.abs(face[offset+c]-bare[offset+c])));
        const eyeX=Math.min(Math.abs(x+113-151),Math.abs(x+113-208));
        if(eyeX<=8&&Math.abs(y+108-156)<=4)eyeChange=Math.max(eyeChange,difference);
        if(difference>8)painted++;
      }
      results.push({item:D.mask[i].name,eyeChange,painted});
    }
    return results;
  });
  expect(measured).toHaveLength(33);
  for(const row of measured){
    expect(row.eyeChange,row.item).toBeLessThanOrEqual(2);
    expect(row.painted,row.item).toBeGreaterThan(1250);
  }
});

test('wardrobe, photos and palette share all 180 registered adornments within the stage',async({page})=>{
  test.setTimeout(60000);
  await page.goto('/');
  await expect(page.locator('#scene')).toHaveAttribute('data-ready','true');
  const result=await page.evaluate(async()=>{
    const D=window.PrincessData,R=window.PrincessRenderer;
    const missing=[],cropped=[],sources=new Set();
    const canvas=document.createElement('canvas');
    canvas.width=R.frame.width;canvas.height=R.frame.height;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const kinds=['headwear','mask','wings','accessory'];
    for(const kind of kinds){
      for(let i=1;i<D[kind].length;i++){
        const original=Object.values(D.layerAssets(kind,i,0));
        const tinted=Object.values(D.layerAssets(kind,i,3));
        const preview=D.renderLayer(kind,i,true);
        const url=original[0];
        if(original.length!==1||tinted.length!==2||!tinted.includes(url)||!preview.includes(url)||!D.handlesLayerTint(kind,i)){
          missing.push([kind,i]);continue;
        }
        sources.add(url);
        const look={...D.defaultLook,[kind]:i};
        const photo=await R.forPhoto(look);
        if(!Object.entries(D.layerAssets(kind,i)).every(([key])=>photo[key].startsWith('data:image/'))){
          missing.push([kind,i,'photo']);
        }
        if(kind!=='wings'&&kind!=='accessory')continue;
        let xml=D.renderLayer(kind,i,false,undefined,photo);
        if(kind==='wings'){
          const parts=['back','front'].map(phase=>D.renderLayer(kind,i,false,phase,photo,null,look)
            .replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,''));
          xml='<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+R.frame.viewBox+'" width="'+R.frame.width+'" height="'+R.frame.height+'">'+parts.join('')+'</svg>';
        }
        if(kind==='accessory'){
          const worn=new DOMParser().parseFromString(R.portraitSvg(look,photo),'image/svg+xml');
          const canopy=worn.getElementById('parasol-canopy')?.outerHTML||'';
          xml='<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+R.frame.viewBox+'" width="'+R.frame.width+'" height="'+R.frame.height+'">'+worn.querySelector('defs').outerHTML+canopy+worn.getElementById('accessory-layer').outerHTML+'</svg>';
        }
        const image=await R.loadImage('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml));
        ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0);
        const left=ctx.getImageData(0,0,1,724).data,right=ctx.getImageData(canvas.width-1,0,1,724).data;
        for(let p=3;p<left.length;p+=4){
          if(left[p]>32||right[p]>32){cropped.push([kind,i]);break;}
        }
      }
    }
    return {missing,cropped,sources:sources.size};
  });
  expect(result.missing).toEqual([]);
  expect(result.cropped).toEqual([]);
  expect(result.sources).toBe(180);
});

test('fan handles cross the palm before disappearing behind the original fingers',async({page})=>{
  test.setTimeout(60000);
  await page.goto('/');
  await expect(page.locator('#scene')).toHaveAttribute('data-ready','true');
  const rows=await page.evaluate(async()=>{
    const D=window.PrincessData,R=window.PrincessRenderer;
    const canvas=document.createElement('canvas');
    canvas.width=362;canvas.height=724;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    async function handPixels(svg,cx,cy){
      const image=await R.loadImage('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg));
      ctx.clearRect(0,0,362,724);ctx.drawImage(image,0,0,362,724);
      return ctx.getImageData(cx-17,cy-17,35,35).data;
    }
    const rows=[];
    for(const dress of [-1,0,10,14,55]){
      const base={...D.defaultLook,dress,accessory:0};
      for(const index of [6,7,8,9,10,30,31,42,48,52,55]){
        const look={...base,accessory:index};
        const xml=R.render(look,await R.forPhoto(look));
        const doc=new DOMParser().parseFromString(xml,'image/svg+xml');
        const fingers=doc.getElementById('held-fingers');
        if(!fingers)throw Error('Missing finger clipping for fan '+index);
        const hand=window.PrincessPoses.hand(look),cx=Math.round(hand.x),cy=Math.round(hand.y);
        const holding=doc.getElementById('holding-hand-layer'),parent=holding.parentNode,next=holding.nextSibling;
        holding.remove();
        const sample=()=>handPixels(new XMLSerializer().serializeToString(doc),cx,cy);
        const withoutFingers=await sample(),worn=await handPixels(xml,cx,cy);
        parent.insertBefore(holding,next);doc.getElementById('accessory-layer').remove();
        const bare=await sample();
        let handleOnPalm=0,originalFingers=0;
        for(let y=0;y<35;y++)for(let x=0;x<35;x++){
          if(Math.hypot(x-17,y-17)>15)continue;
          const p=4*(35*y+x);
          const difference=(a,b)=>Math.max(...[0,1,2].map(c=>Math.abs(a[p+c]-b[p+c])));
          if(difference(bare,withoutFingers)<18)continue;
          if(difference(worn,withoutFingers)<4)handleOnPalm++;
          if(difference(worn,bare)<4)originalFingers++;
        }
        rows.push({dress,index,handleOnPalm,originalFingers});
      }
    }
    return rows;
  });
  for(const row of rows){
    expect(row.handleOnPalm,JSON.stringify(row)).toBeGreaterThan(3);
    expect(row.originalFingers,JSON.stringify(row)).toBeGreaterThan(3);
  }
});
