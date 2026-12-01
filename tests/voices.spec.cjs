const {test,expect}=require('@playwright/test');
const path=require('node:path');
const {pathToFileURL}=require('node:url');

async function watchVoice(page){
  await page.addInitScript(()=>{
    for(const key of ['speechSynthesis','SpeechSynthesisUtterance']){
      Object.defineProperty(window,key,{configurable:true,get(){throw Error('System speech accessed: '+key);}});
    }
    window.voicesPlayed=[];
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){
      window.voicesPlayed.push({track:this,src:this.src});
      return play.call(this);
    };
  });
}
const ready=p=>expect(p.locator('#scene')).toHaveAttribute('data-ready','true');
const press=(p,name)=>p.getByRole('button',{name,exact:true}).click();
async function expectGuide(page,text){
  await expect.poll(()=>page.evaluate(text=>{
    const entry=window.voicesPlayed.at(-1),index=window.PrincessVoiceCatalog.indexOf(text);
    const src=window.PrincessRenderer.files.guideAudio[index];
    return !!entry && !!src && entry.src===new URL(src,document.baseURI).href && entry.track.currentTime>0;
  },text)).toBe(true);
}

test('wardrobe and garden play the selected Vivian clips, including rapid changes without system speech',async({page})=>{
  const errors=[],requests=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',r=>{if(r.url().includes('/audio/'))requests.push(r.url());});
  await watchVoice(page);await page.goto('/');await ready(page);
  const first=page.locator('#item-grid [data-item]').first();await first.click();
  expect(requests).toEqual([]);
  await page.locator('#parent-button').click();await page.locator('#voice-setting').check();
  await expectGuide(page,'点一点，给小公主换上喜欢的衣裳吧');
  await page.locator('[data-close="parent-dialog"]').first().click();
  const title=await first.getAttribute('aria-label');await first.click();await expectGuide(page,title);
  await page.locator('#remove-clothing').click();await expectGuide(page,'基础衣裤');
  await page.locator('#tab-shoes').click();
  await page.locator('#remove-clothing').click();await expectGuide(page,'赤足');
  await page.locator('#tab-dress').click();await first.click();
  const color=page.locator('#color-swatches [data-color="10"]');
  await color.click();await expectGuide(page,'樱花粉');
  expect(await page.evaluate(()=>window.voicesPlayed.slice(0,-1).every(({track})=>track.paused))).toBe(true);
  await page.locator('#outing-button').click();await expectGuide(page,'想玩什么小游戏？');
  await press(page,'小工坊');await press(page,'点心蒸笼');
  await page.locator('[data-action="add-bun"]').click();await page.locator('[data-action="add-bun"]').click();
  await expectGuide(page,'现在有2个。');
  await press(page,'选个游戏');await press(page,'玩古诗');await press(page,'春晓');
  await expect.poll(()=>page.evaluate(()=>window.voicesPlayed.at(-1).src.endsWith('/dawn-all.mp3')&&window.voicesPlayed.at(-1).track.currentTime>0)).toBe(true);
  await press(page,'回衣橱');
  expect(await page.evaluate(()=>window.voicesPlayed.every(({track})=>track.paused))).toBe(true);
  const permitted=await page.evaluate(()=>{
    const files=PrincessRenderer.files,poem=PrincessPlaybook.poems.dawn;
    return [...files.guideAudio,files.poemAudio[poem.firstClip]].map(file=>new URL(file,document.baseURI).href);
  });
  expect(requests.filter(url=>!permitted.includes(url))).toEqual([]);
  expect(errors).toEqual([]);
});

test('offline wardrobe speech is embedded, survives reload and stops when its switch is turned off',async({page,context})=>{
  await context.setOffline(true);await watchVoice(page);
  const remote=[];page.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url());});
  await page.goto(pathToFileURL(path.join(__dirname,'..','花间小公主.html')).href);await ready(page);
  await page.locator('#parent-button').click();await page.locator('#voice-setting').check();
  await expectGuide(page,'点一点，给小公主换上喜欢的衣裳吧');
  await page.reload();await ready(page);
  await page.locator('#tab-shoes').click();await page.locator('#remove-clothing').click();await expectGuide(page,'赤足');
  expect(await page.evaluate(()=>window.voicesPlayed.at(-1).src.startsWith('data:audio/mpeg;base64,'))).toBe(true);
  await page.locator('#parent-button').click();await page.locator('#voice-setting').uncheck();
  const count=await page.evaluate(()=>window.voicesPlayed.length);
  expect(await page.evaluate(()=>window.voicesPlayed.every(({track})=>track.paused))).toBe(true);
  await page.locator('[data-close="parent-dialog"]').first().click();await page.locator('#tab-dress').click();
  expect(await page.evaluate(()=>window.voicesPlayed.length)).toBe(count);expect(remote).toEqual([]);
});
