const {test, expect} = require('@playwright/test');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

const look = page => page.evaluate(() => JSON.parse(localStorage.getItem('petal-princess-look-v1')));
const ready = page => expect(page.locator('#scene')).toHaveAttribute('data-ready','true');
const fieldReady = page => expect(page.locator('#outing-field')).toHaveAttribute('data-ready','true');
const show = async page => { await page.locator('#outing-button').click(); await fieldReady(page); };
const game = (page, name) => page.locator('#outing-controls').getByRole('button',{name,exact:true}).click();

test('all 26 destinations preserve the outfit and load only the chosen full landscape', async ({page}) => {
  const scenes = [];
  page.on('request', req => { if (/\/scene-\d+\.webp(?:\?|$)/.test(req.url())) scenes.push(req.url()); });
  await page.goto('/'); await ready(page);
  await page.locator('#remove-clothing').click();
  await page.locator('#tab-makeup').click();
  await page.locator('#item-grid [data-item="16"]').click();
  await page.locator('#color-swatches button').nth(2).click();
  const original = await look(page);
  await show(page);
  await expect(page.locator('#outing-princess')).toHaveAttribute('alt',/基础衣裤.*海棠点额/);
  const doll = await page.locator('#outing-princess').getAttribute('src');
  await page.locator('#outing-destination').click();
  const seen = [];
  for(let n=0;n<5;n++){
    seen.push(...await page.locator('.outing-place').evaluateAll(nodes=>nodes.map(el=>Number(el.dataset.value))));
    if(n<4)await page.locator('[data-action="next"]').click();
  }
  expect(new Set(seen).size).toBe(26); expect(seen.length).toBe(26);
  expect(scenes).toHaveLength(1); await expect(page.locator('[data-action="next"]')).toBeDisabled();
  await page.locator('#outing-menu').click();
  for(let id=14;id<26;id++){
    await page.locator('#outing-destination').click();
    if(id>=20)await page.locator('[data-action="next"]').click();
    await page.locator('[data-action="place"][data-value="'+id+'"]').click();
    await fieldReady(page);
    await expect(page.locator('#outing-background')).toHaveAttribute('src',new RegExp('scene-'+id+'\\.webp$'));
    expect(await page.locator('#outing-background').evaluate(img=>img.naturalWidth)).toBeGreaterThanOrEqual(1000);
    expect(await page.locator('#outing-princess').getAttribute('src')).toBe(doll);
  }
  await page.locator('#outing-exit').click(); await page.reload(); await ready(page);
  expect(await look(page)).toEqual({...original,scene:25});
  await expect(page.locator('#scene-name')).toHaveText('杏花水巷');
});

test('small touch targets remain reachable and a wrong kite can be tried again', async ({browser, baseURL}) => {
  const context=await browser.newContext({viewport:{width:320,height:568},hasTouch:true,isMobile:true,deviceScaleFactor:2});
  const page=await context.newPage();
  try {
    await page.goto(baseURL);await ready(page);
    await page.locator('#size-button').tap();await page.locator('#outing-button').tap();await fieldReady(page);
    await page.locator('[data-action="start"][data-value="flowers"]').tap();
    const caption=await page.locator('#outing-location-name').boundingBox(), field=await page.locator('#outing-field').boundingBox();
    expect(caption.y+caption.height).toBeLessThanOrEqual(field.y);
    for(let i=0;i<3;i++){
      const target=page.locator('.outing-flower').first();
      await target.scrollIntoViewIfNeeded();
      const hit=await target.evaluate(el=>{
        const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height*.8;
        return {width:r.width,height:r.height,x,y,reachable:el.contains(document.elementFromPoint(x,y))};
      });
      expect(Math.min(hit.width,hit.height)).toBeGreaterThanOrEqual(62);
      expect(hit.reachable).toBe(true); await page.touchscreen.tap(hit.x,hit.y);
      expect(await page.locator('.outing-flower').count()).toBe(2-i);
    }
    await expect(page.locator('#outing-prompt')).toHaveText('花篮装满啦');
    await page.locator('#outing-menu').tap(); await page.locator('[data-value="kites"]').tap();
    const matched=[];
    for(let n=0;n<3;n++){
      const target=(await page.locator('.outing-sample span').innerText()).slice(1,-2);
      const choices=page.locator('[data-action="match"]');
      await choices.filter({hasNotText:target}).first().tap();
      await expect(choices.filter({hasText:target})).toHaveAttribute('data-hint','true');
      expect(await page.locator('.outing-threads path').count()).toBe(n);
      await choices.filter({hasText:target}).tap(); matched.push(target);
    }
    expect(new Set(matched).size).toBe(3);
    await expect(page.locator('#outing-prompt')).toHaveText('三只风筝飞起来啦');
    await page.locator('[data-action="replay"]').tap();await expect(page.locator('.outing-threads path')).toHaveCount(0);
    await page.locator('#outing-exit').tap();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  } finally { await context.close(); }
});

test('the offline lantern photo contains the chosen motif and can be collected', async ({page,context}) => {
  await context.setOffline(true); const network=[];page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
  await page.goto(pathToFileURL(path.join(__dirname,'..','花间小公主.html')).href);await ready(page);
  await page.locator('#tab-shoes').click();await page.locator('#remove-clothing').click();const before=await look(page);
  await page.locator('#photo-button').click();await expect(page.locator('#download-button')).toBeEnabled();
  await page.locator('#photo-outing').click();await fieldReady(page);await game(page,'做盏花灯');
  await game(page,'莲花灯');await game(page,'蝴蝶');await game(page,'点亮花灯');
  await expect(page.locator('.outing-light')).toHaveCount(1);await game(page,'拍张游园照');
  await expect(page.locator('#download-button')).toBeEnabled();
  const measured=await page.evaluate(async()=>{
    const canvas=document.getElementById('photo-canvas'), cmp=document.createElement('canvas');
    cmp.width=canvas.width;cmp.height=canvas.height;
    const ctx=cmp.getContext('2d',{willReadFrequently:true}),R=window.PrincessRenderer;
    ctx.drawImage(await R.loadImage(R.files.playPieces[5]),720*.72-36,930*.48-36,72,72);
    const ref=ctx.getImageData(470,400,100,105).data;
    const actual=canvas.getContext('2d').getImageData(470,400,100,105).data;
    let count=0,delta=0;
    // Painted ink keeps slight transparency even in the center of a petal or wing.
    for(let p=0;p<ref.length;p+=4)if(ref[p+3]>=250){count++;for(let c=0;c<3;c++)delta+=Math.abs(ref[p+c]-actual[p+c]);}
    return {count,mean:delta/(3*count)};
  });
  expect(measured.count).toBeGreaterThan(350);expect(measured.mean).toBeLessThan(2);
  await page.locator('#save-album-button').click();await expect(page.locator('#album-count')).toHaveText('1');
  await page.getByRole('button',{name:'继续换装'}).click();await page.locator('#random-button').click();
  await page.locator('#album-button').click();await page.locator('.album-card').click();
  expect(await look(page)).toEqual(before);expect(network).toEqual([]);
});

test('the break reminder includes garden play and resumes the unfinished basket', async ({page})=>{
  await page.clock.install();await page.goto('/');await ready(page);
  await page.locator('#parent-button').click();await page.locator('#break-setting').selectOption('5');
  await page.getByRole('button',{name:'设置好啦'}).click();await show(page);await game(page,'花篮采花');
  await page.locator('.outing-flower').first().click();await page.clock.runFor(301000);
  await expect(page.locator('#break-dialog')).toBeVisible();await page.locator('#rest-button').click();
  await expect(page.locator('.outing-flower')).toHaveCount(2);await page.locator('.outing-flower').first().click();
  await expect(page.locator('.outing-flower')).toHaveCount(1);
});
