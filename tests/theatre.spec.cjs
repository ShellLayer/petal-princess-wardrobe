const {test,expect}=require('@playwright/test');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const offline=pathToFileURL(path.resolve(__dirname,'../花间小公主.html')).href;
const byName=(page,name)=>page.getByRole('button',{name,exact:true});
const press=(page,name)=>byName(page,name).click();
const action=(page,name)=>page.locator('[data-action="'+name+'"]');
const stored=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('petal-princess-look-v1')));
async function enter(page,group){
  await expect(page.locator('#scene')).toHaveAttribute('data-ready','true');
  await press(page,'装扮好了，去游园');await press(page,group);
}
async function observe(page){
  await page.addInitScript(()=>{
    const native=HTMLMediaElement.prototype.play;window.recordings=[];
    HTMLMediaElement.prototype.play=function(){
      window.recordings.push({element:this,source:this.currentSrc||this.src});return native.call(this);
    };
  });
}
test('clear resets all clothing and colours in one undoable step and persists the bare feet',async({page})=>{
  await page.goto('/');await expect(page.locator('#scene')).toHaveAttribute('data-ready','true');
  await page.locator('#tab-dress').click();await page.locator('#color-swatches [data-color="3"]').click();
  const before=await stored(page);await press(page,'清空装扮');
  const cleared=await stored(page);
  expect(cleared).toMatchObject({scene:before.scene,dress:-1,shoes:-1,makeup:0,headwear:0,mask:0,wings:0,accessory:0});
  expect(Object.values(cleared.colors).every(c=>c===0)).toBe(true);
  await press(page,'清空装扮');await press(page,'撤销上一次搭配');
  expect(await stored(page)).toEqual(before);
  await press(page,'清空装扮');await page.reload();await expect(page.locator('#scene')).toHaveAttribute('data-ready','true');
  expect(await stored(page)).toEqual(cleared);
});
test('all eight illustrated tales use the dressed child, check a prop and make a photograph of the story scene',async({page})=>{
  test.setTimeout(100000);
  await page.setViewportSize({width:360,height:740});await observe(page);await page.goto('/');
  await page.locator('#tab-makeup').click();await page.locator('#item-grid [data-item="16"]').click();
  await enter(page,'成语故事馆');
  await expect(page.locator('#outing-field')).toHaveAttribute('data-ready','true');
  const outfit=await page.locator('#outing-princess').getAttribute('src'),look=await stored(page);
  const tales=await page.evaluate(()=>window.PrincessTales.tales);
  expect(Object.keys(tales)).toHaveLength(8);
  for(const [key,tale] of Object.entries(tales)){
    if(!await page.getByRole('button',{name:tale.name,exact:true}).count())await press(page,'下一组');
    await press(page,tale.name);
    await expect(page.locator('#outing-background')).toHaveAttribute('data-scene',String(tale.scene));
    expect(await page.locator('#outing-princess').getAttribute('src')).toBe(outfit);
    await expect(page.locator('#outing-princess')).toHaveAttribute('alt',/海棠点额/);
    await expect(page.locator('#outing-props [data-motion]').first()).toBeVisible();
    for(const [i,part] of tale.pages.entries()){
      await expect(page.locator('.tale-text')).toHaveText(part.text);
      await expect.poll(()=>page.evaluate(()=>window.recordings.at(-1)?.element.currentTime||0)).toBeGreaterThan(.03);
      const url=await page.evaluate(()=>window.recordings.at(-1).element.currentSrc);
      expect(url).toContain('/assets/'+(tale.edition||'v4.8')+'/audio/'+key.toLowerCase()+'-'+(i+1)+'.mp3');
      if(part.compare){
        const drawing=page.locator('#outing-props img').first();
        const first=await drawing.getAttribute('src');
        await press(page,part.compare.label);
        await expect(drawing).not.toHaveAttribute('src',first);
        await expect(byName(page,'连着听')).toHaveAttribute('aria-pressed','false');
        await press(page,part.compare.back);
        await expect(drawing).toHaveAttribute('src',first);
        await expect(page.locator('.tale-text')).toHaveText(part.text);
      }
      if(part.ask){
        await page.locator('[data-action="tale-pick"]:not([data-value="'+part.right+'"])').click();
        const correct=page.locator('[data-action="tale-pick"][data-value="'+part.right+'"]');
        await expect(correct).toHaveAttribute('data-hint','true');await correct.click();
      }else await press(page,part.next);
    }
    await expect(page.locator('.tale-ending')).toContainText(tale.source);
    if(key==='waterStone'){
      await press(page,'拍张游园照');await expect(page.locator('#download-button')).toBeEnabled();
    }else{
      await press(page,'选个游戏');
      await expect(page.locator('#outing-background')).toHaveAttribute('data-scene',String(look.scene));
    }
    expect(await stored(page)).toEqual(look);
  }
});
test('offline narration turns pages on audio end, waits for the child and stops on exit',async({page,context})=>{
  const external=[];page.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url());});
  await context.setOffline(true);await observe(page);await page.goto(offline);await enter(page,'成语故事馆');await press(page,'画龙点睛');
  const text=page.locator('.tale-text');
  const finishAudio=async()=>{
    await expect.poll(()=>page.evaluate(()=>window.recordings.at(-1)?.element.currentTime||0)).toBeGreaterThan(.03);
    await page.evaluate(()=>{const audio=window.recordings.at(-1).element;audio.currentTime=audio.duration-.13;});
  };
  expect(await page.evaluate(()=>window.recordings.at(-1).element.src.slice(0,16))).toContain('data:audio/');
  await finishAudio();await expect(text).toContainText('原来');
  await finishAudio();await expect(byName(page,'重听这幕')).toBeVisible();
  await expect(action(page,'tale-pick')).toHaveCount(2);
  await press(page,'上一幕');await expect(text).toContainText('墙上');await press(page,'停一下');
  await expect(byName(page,'连着听')).toHaveAttribute('aria-pressed','false');await press(page,'重听这幕');
  await press(page,'回衣橱');
  expect(await page.evaluate(()=>window.recordings.every(t=>t.element.paused))).toBe(true);
  expect(external).toEqual([]);
});
test('new number and literacy activities can be completed from the second shelf on a small screen',async({page})=>{
  test.setTimeout(60000);await page.setViewportSize({width:360,height:740});await page.goto('/');await enter(page,'数学园');
  await press(page,'下一组');await press(page,'哪盘多一点');
  for(let i=0;i<4;i++){
    const choices=action(page,'answer');const counts=await choices.evaluateAll(bs=>bs.map(b=>b.querySelectorAll('img').length));
    const more=(await page.locator('#outing-prompt').innerText()).includes('更多');
    const target=Number((counts[1]>counts[0])===more);
    await choices.nth(1-target).click();await expect(choices.nth(target)).toHaveAttribute('data-hint','true');await choices.nth(target).click();
  }
  await press(page,'选个游戏');await press(page,'花灯排排队');
  for(let i=0;i<3;i++){
    const prompt=await page.locator('#outing-prompt').innerText();await press(page,prompt.match(/第.盏灯/)[0]);
  }
  await press(page,'选个游戏');await press(page,'小鱼合合群');
  for(let i=0;i<4;i++){
    const count=await page.locator('.fish-school img').count();await press(page,'让小鱼游到一起');await press(page,count+'条鱼');
  }
  await press(page,'选个游戏');await press(page,'认字馆');await press(page,'下一组');await press(page,'拼一拼汉字');
  const parts=Object.values(await page.evaluate(()=>window.PrincessPrimer.parts));
  for(let i=0;i<6;i++){
    const glyph=await page.locator('.puzzle-model').innerText();const item=parts.find(e=>e.glyph===glyph);
    await press(page,item.missing);await expect(page.locator('.character-puzzle')).toContainText(item.word);
    await action(page,'turn-page').click();
  }
  await expect(action(page,'reread')).toHaveCount(6);
  await press(page,'选个游戏');await press(page,'听句寻字');
  const words=Object.values(await page.evaluate(()=>window.PrincessPrimer.words));
  for(let i=0;i<4;i++){
    const sentence=await page.locator('.clue-picture p').innerText();const word=words.find(w=>w.line===sentence);
    await press(page,word.glyph);await action(page,'turn-page').click();
  }
  await expect(page.locator('#outing-dialog')).toHaveAttribute('data-view','done');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
