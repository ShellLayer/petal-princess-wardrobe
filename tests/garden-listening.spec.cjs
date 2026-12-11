const {test,expect}=require('@playwright/test');
const path=require('node:path');
const {pathToFileURL}=require('node:url');

test.use({isMobile:true,hasTouch:true,viewport:{width:320,height:568}});
const tap=(page,name)=>page.getByRole('button',{name,exact:true}).tap();

async function garden(page,url='/'){
  await page.addInitScript(()=>{
    window.tracks=[];
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){
      window.tracks.push(this);
      return play.call(this);
    };
  });
  await page.goto(url);
  await page.locator('#photo-button:enabled').waitFor();
  await page.locator('#size-button').tap();
  await page.locator('#outing-button').tap();
  await page.locator('#outing-field[data-ready=true]').waitFor();
}

async function heard(page,text){
  await expect.poll(()=>page.evaluate(line=>{
    const track=window.tracks.at(-1);
    const source=PrincessRenderer.files.guideAudio[PrincessVoiceCatalog.indexOf(line)];
    return Boolean(source&&track?.currentSrc===new URL(source,document.baseURI).href&&
      track.currentTime>.03&&!track.paused&&window.tracks.slice(0,-1).every(previous=>previous.paused));
  },text)).toBe(true);
}

test('all shelves have spoken previews and paging stops the preview without starting a game',async({page})=>{
  await garden(page);
  const ids=new Set();
  for(const shelf of ['逛游园','数学园','认字馆','玩古诗','成语故事馆','小工坊','逛游园']){
    await tap(page,shelf);
    do {
      const previews=page.locator('[data-preview]');
      for(const id of await previews.evaluateAll(nodes=>nodes.map(n=>n.dataset.preview)))ids.add(id);
      const next=page.locator('[data-action=shelf-next]');
      if(!await next.count()||await next.isDisabled())break;
      await expect(next).toBeInViewport({ratio:1});
      await next.tap();
    }while(true);
  }
  await tap(page,'古装表演');
  for(const id of await page.locator('[data-preview]').evaluateAll(nodes=>nodes.map(n=>n.dataset.preview)))ids.add(id);
  expect(ids.size).toBe(48);
  expect(await page.evaluate(()=>Object.keys(PrincessVoiceCatalog.previews).filter(id=>
    !PrincessRenderer.files.guideAudio[PrincessVoiceCatalog.indexOf(PrincessVoiceCatalog.previews[id])]))).toEqual([]);
  expect(await page.evaluate(()=>Object.keys(PrincessVoiceCatalog.previews).sort())).toEqual([...ids].sort());
  expect(await page.evaluate(()=>tracks.length)).toBe(0);
  await tap(page,'玩古诗');
  await tap(page,'听介绍，咏鹅');await heard(page,'咏鹅。摸摸白鹅的羽毛吧！');
  await tap(page,'听介绍，春晓');await heard(page,'春晓。听听，谁在枝头唱歌？');
  await expect(page.locator('.outing-preview[aria-pressed=true]')).toHaveCount(1);
  await tap(page,'下一组');
  await expect(page.locator('#outing-dialog')).toHaveAttribute('data-view','menu');
  expect(await page.evaluate(()=>tracks.every(t=>t.paused))).toBe(true);
});

test('offline flower requests keep the basket on a miss and direct lantern taps light the scene',async({page,context})=>{
  const requests=[];
  page.on('request',req=>{if(/^https?:/.test(req.url()))requests.push(req.url());});
  await context.setOffline(true);
  await garden(page,pathToFileURL(path.join(__dirname,'..','花间小公主.html')).href);
  await tap(page,'听介绍，花篮采花');await heard(page,'花篮采花。你想摘哪朵花？');
  await tap(page,'听介绍，花篮采花');
  expect(await page.evaluate(()=>tracks.at(-1).paused)).toBe(true);
  await tap(page,'花篮采花');
  await page.locator('.outing-flower').first().tap();
  await tap(page,'听名字采花');
  for(let n=2;n>0;n--){
    const prompt=await page.locator('#outing-prompt').textContent();
    await heard(page,prompt);
    const flower=prompt.match(/哪朵是(.+)？/)[1];
    if(n===2){
      await page.locator('.outing-flower:not([aria-label="采'+flower+'"])').tap();
      await expect(page.locator('.outing-flower')).toHaveCount(2);
      await expect(page.locator('.outing-flower[data-hint=true]')).toHaveAttribute('aria-label','采'+flower);
    }
    await tap(page,'采'+flower);
  }
  await heard(page,'花篮装满啦');await tap(page,'再玩一次');
  await expect(page.locator('.outing-flower')).toHaveCount(3);
  await tap(page,'自由采花');
  await tap(page,'选个游戏');await tap(page,'做盏花灯');await tap(page,'莲花灯');await tap(page,'蝴蝶');
  await tap(page,'听玩法');await heard(page,'点亮你的花灯');
  await tap(page,'点画里的花灯');
  await expect(page.locator('.lantern-dusk')).toHaveCSS('opacity','1');
  await tap(page,'再玩一次');
  await expect(page.locator('.lantern-dusk')).toHaveCSS('opacity','0');
  expect(requests).toEqual([]);
});
