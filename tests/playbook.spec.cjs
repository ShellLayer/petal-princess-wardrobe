const {test,expect}=require('@playwright/test');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const offline=pathToFileURL(path.join(__dirname,'..','花间小公主.html')).href;
const press=(page,name)=>page.getByRole('button',{name,exact:true}).click();
const done=page=>expect(page.locator('#outing-dialog')).toHaveAttribute('data-view','done');
const ready=page=>expect(page.locator('#scene')).toHaveAttribute('data-ready','true');

test('every poem step has a recorded instruction and the original shelves play it while offline',async({page,context})=>{
  await context.setOffline(true);await observeAudio(page);await page.goto(offline);
  const missing=await page.evaluate(()=>{
    const absent=[];
    for(const poem of Object.values(PrincessPlaybook.poems))for(const step of poem.steps){
      for(const text of [step.hint,step.place].filter(Boolean)){
        const index=PrincessVoiceCatalog.indexOf(text);
        if(!PrincessRenderer.files.guideAudio[index]?.startsWith('data:audio/mpeg;'))absent.push(text);
      }
    }
    return absent;
  });
  expect(missing).toEqual([]);
  await enter(page,'玩古诗');
  for(const title of ['春晓','静夜思']){
    if(title==='静夜思')await press(page,'下一组');
    await press(page,title);
    const hint=await page.locator('#outing-prompt').innerText();
    await press(page,'听玩法');
    await expect.poll(()=>page.evaluate(text=>{
      const expected=PrincessRenderer.files.guideAudio[PrincessVoiceCatalog.indexOf(text)];
      const track=window.playedTracks.at(-1);return track?.src===expected&&track.currentTime>0;
    },hint)).toBe(true);
    await press(page,'选个游戏');
  }
});
async function enter(page,category){
  await page.locator('#outing-button').click();
  await expect(page.locator('#outing-field')).toHaveAttribute('data-ready','true');
  await press(page,category);
}
async function observeAudio(page){
  await page.addInitScript(()=>{
    window.playedTracks=[];
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){
      if(!window.playedTracks.includes(this))window.playedTracks.push(this);
      return play.call(this);
    };
  });
}

test('all fifteen poems turn every line into a touch, picture, sticker, wind or direction game',async({page})=>{
  test.setTimeout(100000);
  await page.goto('/');await ready(page);await page.locator('#tab-makeup').click();
  await page.locator('#item-grid [data-item="16"]').click();
  await enter(page,'玩古诗');
  const avatar=await page.locator('#outing-princess').getAttribute('src');
  const poemList=await page.evaluate(()=>window.PrincessPlaybook.poems);
  expect(Object.keys(poemList)).toHaveLength(15);
  for(const [slug,poem] of Object.entries(poemList)){
    if(!await page.getByRole('button',{name:poem.title,exact:true}).count())await press(page,'下一组');
    await press(page,poem.title);
    for(const [index,step] of poem.steps.entries()){
      await expect(page.locator('.poem-current')).toHaveText(poem.lines[index]);
      if(slug==='goose'||poem.mode==='breeze'){
        await page.locator('.poem-spot').click();
      }else if(slug==='dawn'||poem.mode==='picture'){
        await page.locator('[data-action=poem-picture][data-value="'+step.other+'"]').click();
        await expect(page.locator('#outing-feedback')).toContainText('再试');
        await page.locator('[data-action=poem-picture][data-value="'+step.picture+'"]').click();
      }else if(slug==='pond'||poem.mode==='place'){
        await page.locator('[data-action=take-sticker]').click();
        await expect(page.locator('.poem-current')).toHaveText(poem.lines[index]);
        await page.locator('.poem-spot').click();
      }else if(step.direction){
        await page.locator('[data-action=swim]:not([data-value="'+step.direction+'"])').first().click();
        await expect(page.locator('#outing-feedback')).toContainText('莲叶');
        await page.locator('[data-action=swim][data-value="'+step.direction+'"]').click();
      }else await page.locator('[data-action=river-touch]').click();
    }
    await done(page);expect(await page.locator('.poem-lines [data-line]').allTextContents()).toEqual(poem.lines);
    await page.locator('.poem-lines [data-line="0"]').click();
    await expect(page.locator('.poem-lines [data-line="0"]')).toHaveClass(/reading/);
    expect(await page.locator('#outing-princess').getAttribute('src')).toBe(avatar);
    await press(page,'再玩一次');await expect(page.locator('.poem-current')).toHaveText(poem.lines[0]);
    await press(page,'选个游戏');
  }
});

test('the wind poem animates once per touch and its picture instructions play offline',async({page,context})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  const external=[];
  page.on('request',request=>{if(/^https?:/.test(request.url()))external.push(request.url());});
  await context.setOffline(true);await observeAudio(page);await page.goto(offline);await ready(page);
  await enter(page,'玩古诗');await press(page,'下一组');await press(page,'下一组');await press(page,'风');
  await press(page,'听玩法');
  await expect.poll(()=>page.evaluate(()=>window.playedTracks.at(-1)?.currentTime||0)).toBeGreaterThan(.03);
  expect(await page.evaluate(()=>window.playedTracks.at(-1).currentSrc)).toMatch(/^data:audio\//);
  await page.locator('.poem-spot').click();
  const leaves=page.locator('#outing-props [data-motion="drift"]');
  expect(await leaves.evaluate(node=>node.getAnimations().map(a=>a.animationName))).toContain('autumn-gust');
  await page.locator('#outing-controls [data-action="blow-wind"]').evaluate(node=>node.click());
  await expect(page.locator('.poem-current')).toHaveText('能开二月花。');
  await page.locator('.poem-spot').click();await press(page,'选个游戏');await press(page,'风');
  await page.waitForTimeout(950);
  await expect(page.locator('.poem-current')).toHaveText('解落三秋叶，');
  expect(external).toEqual([]);
});

test('touch-sized workshop games count real portions, replay scores and complete patterns',async({browser,baseURL})=>{
  const ctx=await browser.newContext({viewport:{width:320,height:568},hasTouch:true,isMobile:true});
  const page=await ctx.newPage();
  try{
    await page.goto(baseURL);await ready(page);await page.locator('#size-button').tap();
    await enter(page,'玩古诗');
    const locations=await page.locator('.outing-choice').evaluateAll(nodes=>nodes.map(node=>{
      const r=node.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
      return node.contains(document.elementFromPoint(x,y));
    }));
    expect(locations).toEqual([true,true,true,true]);
    await press(page,'小工坊');await press(page,'点心蒸笼');
    for(let goal=1;goal<=3;goal++){
      const add=page.locator('[data-action=add-bun]');
      await press(page,'端给公主');await expect(page.locator('#outing-feedback')).toContainText('还差');
      if(goal===1){
        await add.tap();await add.tap();await press(page,'端给公主');
        await expect(page.locator('#outing-feedback')).toContainText('多了');await press(page,'拿回一个');
      }else for(let i=0;i<goal;i++)await add.tap();
      await expect(page.locator('#outing-props img')).toHaveCount(goal+2);
      await press(page,'端给公主');
    }
    await done(page);await press(page,'选个游戏');await press(page,'小小乐坊');
    for(let i=1;i<=3;i++){
      const ids=await page.locator('.pattern-cell img').evaluateAll(images=>images.map(img=>img.alt));
      expect(ids).toHaveLength(i);await press(page,'听一遍');await expect(page.locator('.demo-beat').first()).toBeVisible();
      const wrong=page.locator('[data-action=beat]').filter({hasNotText:ids[0]}).first();
      await wrong.tap();await expect(page.locator('#outing-feedback')).toContainText('亮框');
      for(const name of ids)await page.getByRole('button',{name,exact:true}).tap();
    }
    await done(page);await press(page,'选个游戏');await press(page,'织锦排花');
    for(let i=0;i<3;i++){
      const imgs=await page.locator('.pattern-cell img').evaluateAll(images=>images.map(img=>img.alt));
      const answer=imgs.length===3?imgs[1]:imgs[2];
      await page.locator('[data-action=weave]').filter({hasNotText:answer}).tap();
      await expect(page.locator('[data-action=weave][data-hint=true]')).toHaveText(answer);
      await page.getByRole('button',{name:answer,exact:true}).tap();
    }
    await done(page);await press(page,'拍张游园照');await expect(page.locator('#download-button')).toBeEnabled();
    expect(await page.locator('#photo-canvas').evaluate(c=>c.toDataURL('image/png').length)).toBeGreaterThan(160000);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }finally{await ctx.close();}
});

test('offline Mandarin recordings play, follow the recitation, stop on exit and honor parent settings',async({page,context})=>{
  await observeAudio(page);await context.setOffline(true);
  const external=[];page.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url());});
  await page.goto(offline);await ready(page);
  await page.locator('#parent-button').click();await page.locator('#poetry-setting').uncheck();
  await page.locator('[data-close="parent-dialog"]').first().click();await page.reload();await ready(page);
  await enter(page,'玩古诗');await press(page,'小池');
  expect(await page.evaluate(()=>window.playedTracks.length)).toBe(0);
  const replay=page.getByRole('button',{name:'听这句',exact:true});
  await expect(replay.locator('svg')).toBeVisible();
  const hit=await replay.boundingBox();expect(Math.min(hit.width,hit.height)).toBeGreaterThanOrEqual(56);
  await replay.locator('img').click();
  await expect.poll(()=>page.evaluate(()=>window.playedTracks.some(a=>a.currentTime>.08&&!a.paused))).toBe(true);
  await press(page,'听全诗');
  await expect(page.locator('.poem-now')).toContainText('树阴照水爱晴柔。',{timeout:7000});
  await press(page,'停一下');await expect(page.locator('.poem-current')).toHaveText('泉眼无声惜细流，');
  await press(page,'听全诗');await press(page,'回衣橱');
  await expect.poll(()=>page.evaluate(()=>window.playedTracks.every(a=>a.paused))).toBe(true);
  expect(external).toEqual([]);
});

test('new audio is loaded on demand and the printed dragonfly meets the same leaf tip as the play field',async({page})=>{
  const clips=[];page.on('request',r=>{if(/\.mp3(?:\?|$)/.test(r.url()))clips.push(r.url());});
  await page.goto('/');await ready(page);await enter(page,'玩古诗');expect(clips).toEqual([]);
  await press(page,'小池');await expect.poll(()=>clips.some(url=>url.endsWith('/pond-all.mp3'))).toBe(true);
  expect(clips.some(url=>url.endsWith('/pond-1.mp3'))).toBe(false);
  for(let i=0;i<4;i++){await page.locator('[data-action=take-sticker]').click();await page.locator('.poem-spot').click();}
  await done(page);const field=page.locator('#outing-field');
  const geometry=await field.evaluate(f=>{
    const box=f.querySelector('#outing-props').getBoundingClientRect(),picture=f.querySelector('#outing-props img:last-child').getBoundingClientRect();
    // Convert the displayed sprite's center and paper size back to the same 720-wide postcard.
    return {x:(picture.left-box.left+picture.width/2)/box.width,w:picture.width/box.width,
      y:(picture.top-box.top+picture.height/2+picture.width*.61)/box.height};
  });
  await press(page,'拍张游园照');await expect(page.locator('#download-button')).toBeEnabled();
  const stats=await page.evaluate(async({x,w,y})=>{
    const actual=document.querySelector('#photo-canvas'),ref=document.createElement('canvas');ref.width=720;ref.height=930;
    const size=720*w,ctx=ref.getContext('2d'),R=window.PrincessRenderer;
    const img=await R.loadImage(R.files.learningPieces[11]);
    ctx.drawImage(img,720*x-size/2,930*y-size*1.11,size,size);
    const area=[470,410,225,210],a=ctx.getImageData(...area).data,b=actual.getContext('2d').getImageData(...area).data;
    let n=0,delta=0;for(let i=0;i<a.length;i+=4)if(a[i+3]>=250){n++;for(let k=0;k<3;k++)delta+=Math.abs(a[i+k]-b[i+k]);}
    return {n,mean:delta/(n*3)};
  },geometry);
  expect(stats.n).toBeGreaterThan(350);expect(stats.mean).toBeLessThan(5);
});
