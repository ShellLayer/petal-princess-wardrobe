const {test,expect}=require('@playwright/test');

test('phone and tablet tools sit outside the artwork and close-ups contain the actual buns, braid and shoes',async({page})=>{
  await page.goto('/');
  for(const [width,height,hair,headwear] of [[320,568,32,44],[768,1024,40,49]]){
    await page.setViewportSize({width,height});
    await page.evaluate(({hair,headwear})=>{
      localStorage.setItem('petal-princess-edition','3');
      localStorage.setItem('petal-princess-look-v1',JSON.stringify({...PrincessData.defaultLook,hair,headwear,shoes:45,accessory:14}));
    },{hair,headwear});
    await page.reload();await expect(page.locator('#photo-button')).toBeEnabled();
    await page.locator('#tab-hair').click();await page.locator('#detail-button').click();
    for(const large of [false,true]){
      if((await page.locator('#size-button').getAttribute('aria-pressed')==='true')!==large)await page.locator('#size-button').click();
      for(const kind of ['hair','accessory','shoes']){
        await page.locator('#tab-'+kind).click();
        const check=await page.evaluate(async({kind,hair})=>{
          const area=document.getElementById('stage-picture').getBoundingClientRect();
          const controls=[...document.querySelectorAll('.stage-topline button,.stage-bottomline button')].map(b=>b.getBoundingClientRect());
          const m=document.querySelector('#character .rig-art').getScreenCTM();
          let points=[];
          if(kind==='hair'){
            const c=document.createElement('canvas');c.width=362;c.height=300;
            const ctx=c.getContext('2d');ctx.drawImage(await PrincessRenderer.loadImage(PrincessRenderer.files.hair[hair]),0,0);
            const a=ctx.getImageData(0,0,362,300).data;
            for(let y=0;y<300;y+=2)for(let x=0;x<362;x+=2)if(a[4*(y*362+x)+3]>40)points.push([x,y]);
          }else if(kind==='accessory'){
            points=PrincessWearableFit.propMount(14,PrincessData.defaultLook.dress).bounds;
          }else{
            points=PrincessData.rig.footX.flatMap(x=>[[x-20,623],[x+20,683]]);
          }
          let clearance=Infinity;
          for(const [x,y] of points){
            const p=new DOMPoint(x,y).matrixTransform(m);
            clearance=Math.min(clearance,p.x-area.left,area.right-p.x,p.y-area.top,area.bottom-p.y);
          }
          return {clearance,reachable:controls.length===4&&controls.every(r=>r.top>=area.bottom&&r.width>=50&&r.height>=50&&r.left>=0&&r.right<=innerWidth+1)};
        },{kind,hair});
        expect(check.reachable).toBe(true);expect(check.clearance).toBeGreaterThan(2);
      }
    }
  }
});

test('the stage controls leave both hair ornaments and the worn shoulder silk visible',async({page})=>{
  await page.addInitScript(()=>{
    localStorage.setItem('petal-princess-edition','3');
    localStorage.setItem('petal-princess-look-v1',JSON.stringify({dress:37,hair:32,
      headwear:44,wings:7,accessory:0,mask:0,makeup:0,shoes:42,scene:24,colors:{}}));
  });
  await page.goto('/');
  await expect(page.locator('#scene')).toHaveAttribute('data-ready','true');
  const checks=async shoulders=>{
    const measured=await page.evaluate(async includeSilk=>{
      const look=JSON.parse(localStorage.getItem('petal-princess-look-v1'));
      const m=document.querySelector('#character .rig-art').getScreenCTM();
      const scene=document.querySelector('#scene').getBoundingClientRect();
      const widgets=[...document.querySelectorAll('.stage-topline .scene-label,.stage-topline button,.stage-bottomline button')].map(e=>e.getBoundingClientRect());
      const groups=PrincessWearableFit.headMounts(look.headwear,look.hair).map(p=>p.bounds);
      if(includeSilk){
        const R=PrincessRenderer,P=PrincessPoses,src=await R.prepare(look);
        const canvas=document.createElement('canvas');canvas.width=362+2*P.pad;canvas.height=724;
        const c=canvas.getContext('2d',{willReadFrequently:true});
        for(const key of ['wornSilkFront','wornSilkBack'])c.drawImage(await R.loadImage(src[key]),0,0);
        const rgba=c.getImageData(0,0,canvas.width,724).data;
        let l=canvas.width,r=0,t=724,b=0;
        for(let y=0;y<724;y+=2)for(let x=0;x<canvas.width;x+=2)if(rgba[4*(y*canvas.width+x)+3]>50){
          l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
        }
        groups.push([[l-P.pad,t],[r-P.pad,b]]);
      }
      return groups.map(points=>{
        const p=points.map(([x,y])=>new DOMPoint(x,y).matrixTransform(m));
        const l=Math.min(...p.map(q=>q.x)),r=Math.max(...p.map(q=>q.x)),t=Math.min(...p.map(q=>q.y)),b=Math.max(...p.map(q=>q.y));
        return {inside:Math.min(l-scene.left,scene.right-r,t-scene.top,scene.bottom-b),
          overlapped:widgets.some(q=>l<q.right&&r>q.left&&t<q.bottom&&b>q.top)};
      });
    },shoulders);
    for(const piece of measured){expect(piece.inside).toBeGreaterThan(1);expect(piece.overlapped).toBe(false);}
  };
  for(const [width,height,large] of [[320,568,true],[375,812,false],[740,390,false],[775,1024,true],[1240,900,false]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    await checks(false);
    if(large){await page.locator('#size-button').click();await checks(false);}
    await page.locator('#tab-headwear').click();await page.locator('#detail-button').click();await checks(false);
    await page.locator('#tab-wings').click();await checks(true);await page.locator('#detail-button').click();
    if(large)await page.locator('#size-button').click();
  }
});
const path=require('node:path');
const {pathToFileURL}=require('node:url');

test('a saved dyed outfit carries its shoes, headdress, mask, shawl and prop into photographs and the garden offline',async({page,context})=>{
  const outfit={dress:54,hair:37,shoes:43,headwear:48,mask:30,wings:37,accessory:49,scene:24,makeup:22};
  const colors={dress:0,hair:0,shoes:2,headwear:3,mask:2,wings:2,accessory:2,makeup:0};
  await context.setOffline(true);
  const remote=[];
  page.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url());});
  await page.addInitScript(look=>{
    localStorage.setItem('petal-princess-edition','3');
    localStorage.setItem('petal-princess-look-v1',JSON.stringify(look));
  },{...outfit,colors});
  await page.goto(pathToFileURL(path.resolve(__dirname,'../花间小公主.html')).href);
  await expect(page.locator('#scene')).toHaveAttribute('data-ready','true');
  const layers=['shoes-layer','headwear-layer','mask-layer','shawl-front-layer','accessory-layer'];
  for(const layer of layers){
    await expect(page.locator('#character #'+layer+' image').first()).toBeAttached();
  }
  await page.locator('#photo-button').click();
  await expect(page.locator('#download-button')).toBeEnabled();
  await page.getByRole('button',{name:'放进相册',exact:true}).click();
  await expect(page.locator('#album-count')).toHaveText('1');
  await page.getByRole('button',{name:'继续换装',exact:true}).click();
  await page.locator('#random-button').click();
  await page.locator('#album-button').click();
  await page.locator('.album-card').click();
  const restored=await page.evaluate(()=>JSON.parse(localStorage.getItem('petal-princess-look-v1')));
  expect(restored).toMatchObject({...outfit,colors});
  await page.locator('#outing-button').click();
  await expect(page.locator('#outing-field')).toHaveAttribute('data-ready','true');
  const embedded=await page.locator('#outing-princess').evaluate(img=>img.complete&&img.naturalWidth>0);
  expect(embedded).toBe(true);
  expect(remote).toEqual([]);
});

test('the whole outfit fits phones and portrait tablets with a large parasol, including in a saved photo',async({page})=>{
  await page.setViewportSize({width:320,height:610});
  await page.addInitScript(()=>{
    localStorage.setItem('petal-princess-edition','3');
    localStorage.setItem('petal-princess-look-v1',JSON.stringify({dress:14,hair:36,accessory:14,shoes:42,scene:24}));
  });
  await page.goto('/');await expect(page.locator('#scene')).toHaveAttribute('data-ready','true');
  await page.locator('#tab-accessory').click();
  async function checkFraming(zoom){
    const measured=await page.evaluate(()=>{
      const scene=document.getElementById('scene').getBoundingClientRect();
      const matrix=document.querySelector('#character svg').getScreenCTM();
      const mount=PrincessWearableFit.propMount(14,14);
      const points=mount.bounds.map(([x,y])=>new DOMPoint(x,y).matrixTransform(matrix));
      const x=points.map(p=>p.x),y=points.map(p=>p.y);
      const sleeve=new DOMPoint(0,400).matrixTransform(matrix);
      return {leftSleeve:sleeve.x-scene.left,gap:Math.min(Math.min(...x)-scene.left,scene.right-Math.max(...x),
        Math.min(...y)-scene.top,scene.bottom-Math.max(...y)),
        offset:(Math.min(...x)+Math.max(...x)-scene.left-scene.right)/2};
    });
    expect(measured.gap).toBeGreaterThan(1);
    if(zoom)expect(Math.abs(measured.offset)).toBeLessThan(3);
    else expect(measured.leftSleeve).toBeGreaterThan(1);
  }
  for(const viewport of [{width:775,height:1024},{width:920,height:1200},{width:320,height:610}]){
    await page.setViewportSize(viewport);
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    await checkFraming(false);
    await page.locator('#size-button').click();await checkFraming(false);await page.locator('#size-button').click();
  }
  await page.locator('#detail-button').click();await checkFraming(true);
  await page.locator('#detail-button').click();await page.locator('#photo-button').click();
  await expect(page.locator('#download-button')).toBeEnabled();
  await page.locator('#photo-canvas').evaluate(c=>{window.umbrellaSide=c.getContext('2d').getImageData(576,160,132,470).data;});
  await page.getByRole('button',{name:'继续换装',exact:true}).click();
  while(await page.locator('#previous-page').isEnabled())await page.locator('#previous-page').click();
  await page.locator('#item-grid [data-item="0"]').click();await expect(page.locator('#character')).toHaveAttribute('aria-busy','false');
  await page.locator('#photo-button').click();await expect(page.locator('#download-button')).toBeEnabled();
  const changed=await page.locator('#photo-canvas').evaluate(c=>{
    const without=c.getContext('2d').getImageData(576,160,132,470).data,withParasol=window.umbrellaSide;
    let painted=0;
    for(let j=0;j<without.length;j+=4)if(Math.abs(without[j]-withParasol[j])+Math.abs(without[j+1]-withParasol[j+1])+Math.abs(without[j+2]-withParasol[j+2])>54)painted++;
    return painted;
  });
  expect(changed).toBeGreaterThan(1500);
});

