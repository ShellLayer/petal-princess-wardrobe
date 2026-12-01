const {test,expect}=require('@playwright/test');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const ready=p=>expect(p.locator('#scene')).toHaveAttribute('data-ready','true');
const name=(p,label)=>p.getByRole('button',{name:label,exact:true});
const action=(p,key)=>p.locator('#outing-controls [data-action="'+key+'"]');
const end=p=>expect(p.locator('#outing-dialog')).toHaveAttribute('data-view','done');
async function enter(p,group){
  await p.locator('#outing-button').click();
  await expect(p.locator('#outing-field')).toHaveAttribute('data-ready','true');
  await name(p,group).click();
}

test('five quantities count each leaf once, and each rabbit receives exactly one peach',async({browser,baseURL})=>{
  const ctx=await browser.newContext({viewport:{width:320,height:568},hasTouch:true,isMobile:true});
  try{
    const p=await ctx.newPage();await p.goto(baseURL);await ready(p);
    await p.locator('#size-button').tap();await enter(p,'数学园');
    for(const b of await p.locator('.garden-shelf').all()){
      const hit=await b.evaluate(el=>{const r=el.getBoundingClientRect();return [r.width,r.height,el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))];});
      expect(hit[0]).toBeGreaterThanOrEqual(48);expect(hit[1]).toBeGreaterThanOrEqual(62);expect(hit[2]).toBe(true);
    }
    await name(p,'荷叶点点数').tap();
    for(let n=1;n<=5;n++){
      const leaves=action(p,'count-leaf');
      await expect(leaves).toHaveCount(n);await expect(action(p,'answer')).toHaveCount(0);
      for(let i=n-1;i>=0;i--){
        await leaves.nth(i).tap();await leaves.nth(i).tap();
        await expect(leaves.nth(i)).toHaveText(String(n-i));
        expect(await p.locator('.leaf-count').count()).toBe(n-i);
      }
      const correct=name(p,n+'个点');
      await action(p,'answer').filter({hasNotText:String(n)}).first().tap();
      await expect(correct).toHaveAttribute('data-hint','true');await expect(correct.locator('i')).toHaveCount(n);
      await correct.tap();
    }
    await end(p);await name(p,'选个游戏').tap();await name(p,'小兔分桃').tap();
    for(let n=1;n<=3;n++){
      await expect(action(p,'next-table')).toBeDisabled();
      for(let i=n-1;i>=0;i--){
        await action(p,'feed').nth(i).tap();await action(p,'feed').nth(i).tap();
        await expect(p.locator('.peach-plate img+img')).toHaveCount(n-i);
      }
      await expect(action(p,'next-table')).toBeEnabled();await action(p,'next-table').tap();
    }
    await end(p);expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }finally{await ctx.close();}
});

test('wood pieces match actual silhouettes, and the sizes differ on a common baseline',async({page:p})=>{
  await p.goto('/');await ready(p);await enter(p,'数学园');await name(p,'花窗拼形').click();
  const matched=[];
  for(let i=0;i<3;i++){
    const target=await p.locator('.shape-shadow').getAttribute('src');
    const candidates=await action(p,'answer').all();
    const urls=await Promise.all(candidates.map(b=>b.locator('img').getAttribute('src')));
    const correct=urls.indexOf(target);expect(correct).toBeGreaterThanOrEqual(0);
    await candidates[(correct+1)%urls.length].click();await expect(candidates[correct]).toHaveAttribute('data-hint','true');
    await candidates[correct].click();matched.push(target);
  }
  await end(p);expect(new Set(matched).size).toBe(3);await expect(p.locator('#outing-props img')).toHaveCount(4);
  await name(p,'选个游戏').click();await name(p,'谁大谁小').click();
  for(let i=0;i<3;i++){
    const images=await action(p,'answer').locator('img').evaluateAll(nodes=>nodes.map(img=>{
      const r=img.getBoundingClientRect();return {src:img.src,height:r.height,bottom:r.bottom};
    }));
    expect(new Set(images.map(img=>img.src)).size).toBe(1);
    expect(Math.max(...images.map(img=>img.bottom))-Math.min(...images.map(img=>img.bottom))).toBeLessThan(1);
    const heights=images.map(img=>img.height),correct=heights.indexOf(i===1?Math.min(...heights):Math.max(...heights));
    expect(Math.max(...heights)).toBeGreaterThan(Math.min(...heights)*2);
    await action(p,'answer').nth((correct+1)%heights.length).click();await action(p,'answer').nth(correct).click();
  }
  await end(p);
});

test('both directions of picture and print matching cover all 30 words before repeating',async({page:p})=>{
  test.setTimeout(90000);
  await p.goto('/');await ready(p);await enter(p,'认字馆');
  const words=Object.values(await p.evaluate(()=>window.PrincessPrimer.words));
  for(const title of ['听字找画','给图盖字']){
    const listening=title==='听字找画',all=[];
    await name(p,title).click();
    const rounds=Math.ceil(words.length/4);
    for(let game=0;game<rounds;game++){
      const seen=[];
      for(let i=0;i<4;i++){
        let word;
        if(listening){
          const glyph=await p.locator('.big-glyph').innerText();word=words.find(w=>w.glyph===glyph);
        }else{
          const term=await p.locator('.primer-word-card img').getAttribute('alt');word=words.find(w=>w.term===term);
          await expect(p.locator('.big-glyph')).toHaveCount(0);
          if(i===0){await name(p,'看看字样').click();await expect(p.locator('.big-glyph')).toHaveText(word.glyph);}
        }
        const label=listening?word.term:word.glyph;
        await action(p,'answer').filter({hasNotText:label}).first().click();
        await expect(name(p,label)).toHaveAttribute('data-hint','true');await name(p,label).click();
        await expect(p.locator('.primer-word-card img')).toHaveAttribute('alt',word.term);
        await expect(p.locator('.big-glyph')).toHaveText(word.glyph);
        seen.push(word.glyph);await action(p,'turn-page').click();
      }
      await end(p);await expect(action(p,'reread')).toHaveCount(4);
      all.push(...seen);
      const firstCycle=all.slice(0,words.length);
      expect(new Set(firstCycle).size).toBe(firstCycle.length);
      if(game<rounds-1)await name(p,'再玩一次').click();
    }
    expect(new Set(all)).toEqual(new Set(words.map(w=>w.glyph)));
    await name(p,'选个游戏').click();
  }
});

test('the child chooses and revises picture-book pages and prints the same illustrated seals in the photo',async({page:p})=>{
  await p.goto('/');await ready(p);
  await p.locator('#tab-makeup').click();await p.locator('#item-grid [data-item="16"]').click();
  await enter(p,'认字馆');await name(p,'我的图画书').click();
  await name(p,'太阳').click();await expect(p.locator('.primer-sentence mark')).toHaveText('日');
  await name(p,'换一幅图').click();
  const pages=[['月亮','月'],['青山','山'],['小鱼','鱼']];
  for(const [term,glyph] of pages){
    await name(p,term).click();await expect(p.locator('.primer-sentence mark')).toHaveText(glyph);
    await action(p,'turn-page').click();
  }
  await end(p);await expect(p.locator('#outing-princess')).toHaveAttribute('alt',/海棠点额/);
  expect(await p.locator('.primer-review-card strong').allTextContents()).toEqual(pages.map(pair=>pair[1]));
  const last=p.locator('#outing-props canvas').last();
  await expect.poll(()=>last.evaluate(c=>c.getContext('2d').getImageData(128,120,1,1).data[3])).toBe(255);
  const reference=await last.evaluate(c=>c.toDataURL());
  await name(p,'拍张游园照').click();await expect(p.locator('#download-button')).toBeEnabled();
  const difference=await p.evaluate(async source=>{
    const image=new Image();image.src=source;await image.decode();
    const projected=document.createElement('canvas');projected.width=720;projected.height=930;
    const c=projected.getContext('2d'),size=720*.21;
    c.drawImage(image,720*.83-size/2,930*.72-size/2,size,size);
    const area=[530,605,135,130],a=c.getImageData(...area).data;
    const b=document.querySelector('#photo-canvas').getContext('2d').getImageData(...area).data;
    let samples=0,difference=0;
    for(let i=0;i<a.length;i+=4)if(a[i+3]===255){for(let k=0;k<3;k++)difference+=Math.abs(a[i+k]-b[i+k]);samples++;}
    return {samples,mean:difference/(3*samples)};
  },reference);
  expect(difference.samples).toBeGreaterThan(9000);expect(difference.mean).toBeLessThan(2);
  await name(p,'放进相册').click();await expect(p.locator('#album-count')).toHaveText('1');
});

test('spoken prompts load on demand, work offline, respect their own switch and stop on exit',async({page:p,context})=>{
  await p.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play;window.seenClips=[];
    HTMLMediaElement.prototype.play=function(){window.seenClips.push(this);return play.call(this);};
  });
  const urls=[];p.on('request',r=>urls.push(r.url()));
  await p.goto('/');await ready(p);expect(urls.some(u=>u.includes('/v4.9/audio/primer/'))).toBe(false);
  await enter(p,'认字馆');await name(p,'我的图画书').click();
  await expect.poll(()=>p.evaluate(()=>window.seenClips.some(a=>a.currentTime>.05&&!a.paused))).toBe(true);
  expect([...new Set(urls.filter(u=>u.includes('/v4.9/audio/primer/')).map(u=>new URL(u).pathname))]).toEqual(['/assets/v4.9/audio/primer/story-0.mp3']);
  await name(p,'回衣橱').click();expect(await p.evaluate(()=>window.seenClips.every(a=>a.paused))).toBe(true);
  urls.length=0;await context.setOffline(true);
  await p.goto(pathToFileURL(path.join(__dirname,'..','花间小公主.html')).href);await ready(p);
  await p.locator('#parent-button').click();await p.locator('#primer-setting').uncheck();
  await p.locator('[data-close="parent-dialog"]').first().click();await p.reload();await ready(p);
  await enter(p,'认字馆');await name(p,'我的图画书').click();await name(p,'月亮').click();
  expect(await p.evaluate(()=>window.seenClips.length)).toBe(0);
  await name(p,'听这页').click();
  await expect.poll(()=>p.evaluate(()=>window.seenClips.some(a=>a.src.startsWith('data:audio/mpeg')&&a.currentTime>.05))).toBe(true);
  await name(p,'选个游戏').click();expect(await p.evaluate(()=>window.seenClips.every(a=>a.paused))).toBe(true);
  expect(urls.filter(u=>/^https?:/.test(u))).toEqual([]);
});
