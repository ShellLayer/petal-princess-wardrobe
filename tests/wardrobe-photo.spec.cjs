const {test,expect}=require('@playwright/test');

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

