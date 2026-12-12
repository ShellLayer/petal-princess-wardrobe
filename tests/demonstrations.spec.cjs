const {test,expect}=require('@playwright/test');
const path=require('node:path');
const {pathToFileURL}=require('node:url');

test.use({hasTouch:true,isMobile:true,viewport:{width:320,height:568}});
const tap=(page,name)=>page.getByRole('button',{name,exact:true}).tap();

async function expectDemo(page){
  const modal=page.locator('#demo-dialog');
  await expect(modal).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>{
    const player=document.querySelector('#demo-screen video');
    const filmstrip=document.querySelector('#demo-screen img');
    return Boolean(player?.currentTime>.03||filmstrip?.naturalWidth);
  })).toBe(true);
  await tap(page,'暂停示范');
  await expect(modal).toHaveAttribute('data-state','paused');
  await tap(page,'继续播放');
  await expect(modal).toHaveAttribute('data-state','playing');
  await tap(page,'我来试');
  await expect(page.locator('#demo-screen > *')).toHaveCount(0);
}

test('watching a fish example loads only on tap and keeps the count and the chosen character',async({page})=>{
  const movies=[];
  page.on('request',r=>{if(r.url().includes('/v4.20/'))movies.push(r.url());});
  await page.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){
      if(this instanceof HTMLAudioElement)window.lastGuide=this;
      return play.call(this);
    };
  });
  await page.goto('/');await page.locator('#photo-button:enabled').waitFor();
  await page.locator('#size-button').tap();
  await page.locator('#outing-button').tap();
  await tap(page,'数学园');await tap(page,'下一组');await tap(page,'小鱼合合群');
  await tap(page,'让小鱼游到一起');await page.locator('.count-fish').last().tap();
  await expect.poll(()=>page.evaluate(()=>window.lastGuide?.currentTime)).toBeGreaterThan(.01);
  expect(movies).toEqual([]);
  await tap(page,'看数小鱼示范');
  await expectDemo(page);
  expect(await page.evaluate(()=>window.lastGuide.paused)).toBe(true);
  expect(movies.length).toBeGreaterThan(0);
  expect(movies.every(url=>url.includes('/fish'))).toBe(true);
  await expect(page.locator('.count-fish').last()).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('.fish-count')).toHaveText('1');
  await tap(page,'选个游戏');await tap(page,'认字馆');await tap(page,'汉字变变变');
  await tap(page,'看木字怎么变');await expectDemo(page);
  await expect(page.locator('.origin-glyph')).toHaveText('木');
  await tap(page,'下一个字');await expect(page.locator('#outing-demo')).toBeHidden();
});

test('the disconnected outfit lesson can be closed on the same step in landscape',async({page,context})=>{
  const requests=[];
  await context.setOffline(true);
  page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
  await page.goto(pathToFileURL(path.resolve(__dirname,'../花间小公主.html')).href);
  await page.locator('#photo-button:enabled').waitFor();
  await tap(page,'我来搭');await tap(page,'搭唐苑赏花');
  const options=page.locator('#match-game');
  await options.getByRole('button',{name:'盛唐·海棠高腰裙'}).tap();
  const order=await options.locator('.match-options button').evaluateAll(nodes=>nodes.map(n=>n.ariaLabel));
  await page.setViewportSize({width:568,height:320});
  await tap(page,'看搭衣裳示范');
  await expect(page.locator('#demo-return')).toBeInViewport({ratio:1});
  await expectDemo(page);
  expect(await options.locator('.match-options button').evaluateAll(nodes=>nodes.map(n=>n.ariaLabel))).toEqual(order);
  expect(requests).toEqual([]);
});

test('a blocked video has a working illustrated alternative and returns to the invitation',async({page})=>{
  await page.route('**/dress.mp4',r=>r.abort());
  await page.goto('/');await tap(page,'我来搭');await tap(page,'看搭衣裳示范');
  await expect(page.locator('#demo-screen img')).toHaveAttribute('src',/dress-steps\.webp$/);
  await expect(page.locator('#demo-audio')).toBeHidden();
  await expectDemo(page);
  await expect(page.locator('#invitation-grid button')).toHaveCount(14);
});
