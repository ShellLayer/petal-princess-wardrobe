const {test,expect}=require('@playwright/test');
const path=require('node:path');
const {pathToFileURL}=require('node:url');

const look={dress:54,shoes:43,hair:37,headwear:48,mask:30,makeup:22,wings:37,accessory:48,scene:24,pose:'sleeves',colors:{accessory:2,shoes:2}};
const readLook=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('petal-princess-look-v1')));
const named=(page,label)=>page.locator('#outing-controls').getByRole('button',{name:label,exact:true});
const centreCanReceiveTap=locator=>locator.evaluate(el=>{
  const box=el.getBoundingClientRect();
  return el.contains(document.elementFromPoint(box.left+box.width/2,box.top+box.height/2));
});
async function seed(page){
  await page.addInitScript(outfit=>{
    localStorage.setItem('petal-princess-edition','3');
    localStorage.setItem('petal-princess-look-v1',JSON.stringify(outfit));
  },look);
}
async function open(page){
  await expect(page.locator('#scene')).toHaveAttribute('data-ready','true');
  await page.locator('#festival-button').click();
  await expect(page.locator('#outing-field')).toHaveAttribute('data-ready','true');
}
test('the stage is a fourth reachable garden activity on small touch screens',async({browser,baseURL})=>{
  for(const width of [320,360]){
    const ctx=await browser.newContext({viewport:{width,height:568},isMobile:true,hasTouch:true});
    try{
      const page=await ctx.newPage();await page.goto(baseURL);
      await expect(page.locator('#scene')).toHaveAttribute('data-ready','true');
      await page.locator('#size-button').tap();await page.locator('#outing-button').tap();
      const gate=named(page,'古装表演');
      expect(await centreCanReceiveTap(gate)).toBe(true);
      await gate.tap();await expect(named(page,'放纸鸢')).toBeVisible();
      await named(page,'数学园').tap();
      const shelves=page.locator('.garden-shelves button');await expect(shelves).toHaveCount(6);
      for(const shelf of await shelves.all())expect(await centreCanReceiveTap(shelf)).toBe(true);
    }finally{await ctx.close();}
  }
});
test('a child launches all three kites, flies higher and reels in with the line attached to the free hand',async({page} )=>{
  test.setTimeout(60000);
  await page.setViewportSize({width:320,height:630});
  await seed(page);await page.goto('/');await open(page);
  const original=await readLook(page);
  await named(page,'放纸鸢').click();
  const field=page.locator('#outing-field');
  const expected=['燕子纸鸢','蝴蝶纸鸢','金鱼纸鸢'];
  for(const [i,name] of expected.entries()){
    const b=named(page,name),box=await b.boundingBox();expect(Math.min(box.width,box.height)).toBeGreaterThanOrEqual(52);
    await b.press('Enter');await expect(field).toHaveAttribute('data-festival-pose','kite');
    const falling=page.locator('.festival-flying-kite');
    await expect(falling).toHaveAttribute('href',new RegExp(['swallow','butterfly','goldfish'][i]+'\\.webp$'));
    expect((await falling.boundingBox()).width).toBeGreaterThan(50);
    const before=Number(await falling.getAttribute('y'));
    await named(page,'迎风放飞').click();await named(page,'放线').click();await named(page,'放线').click();
    await expect(named(page,'放线')).toBeDisabled();
    expect(Number(await falling.getAttribute('y'))).toBeLessThan(before);
    const high=Number(await falling.getAttribute('y'));await named(page,'收线').click();
    expect(Number(await falling.getAttribute('y'))).toBeGreaterThan(high);
    if(i<expected.length-1)await named(page,'换只纸鸢').click();
  }
  const offsets=await field.evaluate(f=>{
    const p=window.PrincessRenderer.poseHand(JSON.parse(localStorage.getItem('petal-princess-look-v1')),'kite','left');
    const a=f.querySelector('#outing-princess'),style=getComputedStyle(a);
    const x=parseFloat(style.left)+a.offsetWidth*(p.x+PrincessRenderer.frame.margin)/PrincessRenderer.frame.width,y=parseFloat(style.top)+a.offsetHeight*p.y/724;
    const start=f.querySelector('.festival-line').getAttribute('d').match(/M([\d.]+) ([\d.]+)/);
    return [Number(start[1])-x,Number(start[2])-y];
  });
  offsets.forEach(d=>expect(Math.abs(d)).toBeLessThan(1));
  await named(page,'收好纸鸢').click();await expect(page.locator('#outing-dialog')).toHaveAttribute('data-view','done');
  await named(page,'拍张游园照').click();await expect(page.locator('#download-button')).toBeEnabled();
  await page.locator('#save-album-button').click();await expect(page.locator('#album-count')).toHaveText('1');
  expect(await readLook(page)).toEqual(original);
  const captured=await page.evaluate(()=>JSON.parse(localStorage.getItem('petal-princess-album-v1'))[0].look);
  expect(captured).toEqual(original);expect(captured.pose).toBeUndefined();
});

test('three chosen dance steps can repeat, be replaced and paused, then play in order on the dressed figure',async({page})=>{
  test.setTimeout(60000);
  await seed(page);await page.goto('/');await open(page);
  await named(page,'踏歌起舞').click();
  expect((await page.locator('.festival-curtain').first().boundingBox()).width).toBeGreaterThan(200);
  await expect(named(page,'开始表演')).toBeDisabled();
  for(const name of ['向左走一步','踏歌','行礼'])await named(page,name).click();
  await named(page,'第2步 踏歌').click();await named(page,'向右走一步').click();
  await named(page,'撤回一步').click();await named(page,'向左走一步').click();
  await expect(page.locator('.festival-slot').nth(2)).toHaveAttribute('aria-label','第3步 向左走一步');
  await named(page,'开始表演').click();await expect(named(page,'暂停表演')).toBeEnabled();
  await page.locator('#break-dialog').dispatchEvent('garden-rest');
  await expect(named(page,'接着跳')).toBeVisible();
  await page.waitForTimeout(1550);
  await expect(page.locator('#outing-dialog')).toHaveAttribute('data-view','play');
  await named(page,'接着跳').click();
  await expect(page.locator('#outing-field')).toHaveAttribute('data-festival-pose','right',{timeout:10000});
  await expect(page.locator('#outing-dialog')).toHaveAttribute('data-view','done',{timeout:12000});
  await expect(page.locator('#outing-field')).toHaveAttribute('data-festival-pose','bow');
  await named(page,'第2步 向右走一步').click();await expect(page.locator('#outing-field')).toHaveAttribute('data-festival-pose','right');
  await named(page,'再玩一次').click();await expect(named(page,'开始表演')).toBeDisabled();
  await page.locator('#outing-menu').click();await page.locator('#outing-exit').click();
  await page.locator('#outing-button').click();await named(page,'古装表演').click();await expect(named(page,'放纸鸢')).toBeVisible();
});

test('the festival opens in the disconnected single-file game and the manual guide works with automatic voice off',async({page,context})=>{
  test.setTimeout(60000);
  await context.setOffline(true);
  const requests=[];page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
  await page.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){window.lastHeard=this;return play.call(this);};
  });
  await page.goto(pathToFileURL(path.resolve(__dirname,'../花间小公主.html')).href);await open(page);
  await named(page,'放纸鸢').click();await named(page,'听玩法').click();
  await expect.poll(()=>page.evaluate(()=>{
    const clip=PrincessVoiceCatalog.indexOf('挑一只喜欢的纸鸢。');
    const audio=window.lastHeard;
    return Boolean(audio&&audio.src===PrincessRenderer.files.guideAudio[clip]&&!audio.paused&&audio.currentTime>.03);
  })).toBe(true);
  await named(page,'金鱼纸鸢').click();await named(page,'迎风放飞').click();await named(page,'收好纸鸢').click();
  await named(page,'拍张游园照').click();await expect(page.locator('#download-button')).toBeEnabled();
  await expect(page.locator('#photo-preview')).toBeVisible();expect(requests).toEqual([]);
});

test('dance moves a single unchanged figure across the stage and stops when the child leaves',async({page})=>{
  test.setTimeout(60000);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await seed(page);await page.goto('/');await open(page);
  await named(page,'踏歌起舞').click();
  for(const name of ['行礼','向右走一步','向左走一步'])await named(page,name).click();
  await expect(page.locator('#outing-field')).toHaveAttribute('data-festival-pose','left');
  const actor=page.locator('#outing-princess'),original=await actor.getAttribute('src');
  const left=await actor.evaluate(node=>node.offsetLeft);
  await named(page,'开始表演').click();
  await expect.poll(()=>actor.evaluate(node=>node.getAnimations().length)).toBeGreaterThan(0);
  await expect(page.locator('#outing-field')).toHaveAttribute('data-festival-pose','right');
  expect(await actor.evaluate(node=>node.offsetLeft)).toBeGreaterThan(left+20);
  expect(await actor.getAttribute('src')).toBe(original);
  await page.locator('#outing-menu').click();await named(page,'放纸鸢').click();
  await named(page,'燕子纸鸢').click();await expect(page.locator('#outing-field')).toHaveAttribute('data-festival-pose','kite');
  await page.waitForTimeout(1800);
  await expect(page.locator('#outing-dialog')).toHaveAttribute('data-game','kiteFlight');
  await expect(page.locator('#outing-field')).toHaveAttribute('data-festival-pose','kite');
});
