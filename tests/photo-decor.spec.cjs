const {test,expect}=require('@playwright/test');
const fs=require('node:fs/promises');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

test.use({hasTouch:true,isMobile:true,viewport:{width:320,height:568}});
const select=(page,frame)=>page.locator('[data-decor="'+frame+'"]').tap();
const photo=page=>page.locator('#photo-preview').getAttribute('src');
const snapshot=page=>page.locator('#photo-canvas').evaluate(canvas=>{
  const thumb=document.createElement('canvas');
  thumb.width=180;thumb.height=260;
  thumb.getContext('2d').drawImage(canvas,0,0,180,260);
  return thumb.toDataURL('image/jpeg',.75);
});

async function allButtonsFit(page){
  const missed=await page.locator('#photo-dialog').evaluate(dialog=>{
    return [...dialog.querySelectorAll('button')].filter(button=>{
      const r=button.getBoundingClientRect();
      return r.width<44||r.height<44||r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight||
        !button.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    }).map(button=>button.id||button.innerText);
  });
  expect(missed).toEqual([]);
}

test('a frame is optional, prints the same picture and never paints over the figure',async({page,context})=>{
  await context.setOffline(true);
  const network=[];
  page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
  await page.goto(pathToFileURL(path.resolve(__dirname,'../花间小公主.html')).href);
  await page.locator('#size-button').tap();
  await page.locator('#photo-shortcut').tap();
  await expect(page.locator('#download-button')).toBeEnabled();
  await allButtonsFit(page);
  const original=await photo(page);
  await page.evaluate(()=>{
    const canvas=document.getElementById('photo-canvas');
    window.originalFigure=canvas.getContext('2d').getImageData(42,170,636,685).data;
  });
  for(const frame of ['peony','bamboo','moon']){
    await select(page,frame);
    const matches=await page.evaluate(()=>{
      const canvas=document.getElementById('photo-canvas');
      const pixels=canvas.getContext('2d').getImageData(42,170,636,685).data;
      return canvas.width===720&&canvas.height===1040&&canvas.toDataURL()===document.getElementById('photo-preview').src&&
        pixels.every((c,i)=>c===window.originalFigure[i]);
    });
    expect(matches).toBe(true);
    expect((await photo(page))!==original).toBe(true);
  }
  await page.setViewportSize({width:568,height:320});await allButtonsFit(page);
  const print=await photo(page),thumb=await snapshot(page);
  await page.locator('#save-album-button').tap();
  await expect(page.locator('#album-count')).toHaveText('1');
  const download=page.waitForEvent('download');await page.locator('#download-button').tap();
  const file=await fs.readFile(await (await download).path());
  expect(file.equals(Buffer.from(print.split(',')[1],'base64'))).toBe(true);
  await select(page,'plain');
  expect((await photo(page))===original).toBe(true);
  await expect(page.locator('#save-album-button')).toBeEnabled();
  await select(page,'moon');
  await expect(page.locator('#save-album-button')).toBeDisabled();
  await page.reload();
  await page.locator('#album-button').tap();
  const card=page.locator('.album-card');
  await expect(card).toHaveCount(1);await expect(card).toBeInViewport({ratio:1});
  expect((await card.locator('img').getAttribute('src'))===thumb).toBe(true);
  await card.tap();
  expect(network).toEqual([]);
});

test('the first photo gives a single frame hint, and closing it stops that hint',async({page})=>{
  await page.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play;
    window.photoHints=[];
    HTMLMediaElement.prototype.play=function(){
      if(this.src.endsWith('/frame-pick.mp3'))window.photoHints.push(this);
      return play.call(this);
    };
  });
  await page.goto('/');
  await page.locator('#parent-button').tap();await page.locator('#voice-setting').check();
  await page.getByRole('button',{name:'设置好啦'}).tap();
  await page.locator('#photo-shortcut').tap();
  await expect.poll(()=>page.evaluate(()=>photoHints[0]?.currentTime)).toBeGreaterThan(.03);
  await select(page,'peony');
  await page.getByRole('button',{name:'关闭照片'}).tap();
  await expect.poll(()=>page.evaluate(()=>photoHints[0].paused)).toBe(true);
  await page.locator('#photo-shortcut').tap();
  await expect(page.locator('[data-decor=plain]')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#download-button')).toBeEnabled();
  expect(await page.evaluate(()=>photoHints.length)).toBe(1);
});
