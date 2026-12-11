const {test,expect}=require('@playwright/test');
const {pathToFileURL}=require('node:url'),path=require('node:path');
const offline=pathToFileURL(path.join(__dirname,'..','花间小公主.html')).href;
const press=(p,name)=>p.getByRole('button',{name,exact:true}).click();
async function enter(p,shelf,game){
  await expect(p.locator('#scene')).toHaveAttribute('data-ready','true');
  await p.locator('#outing-button').click();
  await expect(p.locator('#outing-field')).toHaveAttribute('data-ready','true');
  await press(p,shelf);await press(p,game);
}

test('rapid correct and incorrect picture taps allow a single whole poem to finish naturally',async({page:p})=>{
  await p.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play;window.tracks=[];
    HTMLMediaElement.prototype.play=function(){window.tracks.push({element:this,url:this.src});return play.call(this);};
  });
  await p.goto('/');await enter(p,'玩古诗','春晓');
  await expect.poll(()=>p.evaluate(()=>window.tracks[0]?.element.currentTime||0)).toBeGreaterThan(.08);
  const steps=await p.evaluate(()=>window.PrincessPlaybook.poems.dawn.steps);
  for(const s of steps){
    await p.locator('[data-action="poem-picture"][data-value="'+s.other+'"]').click();
    await p.locator('[data-action="poem-picture"][data-value="'+s.picture+'"]').click();
  }
  await expect(p.locator('#outing-dialog')).toHaveAttribute('data-view','done');
  expect(await p.evaluate(()=>window.tracks.map(t=>new URL(t.url).pathname.split('/').pop()))).toEqual(['dawn-all.mp3']);
  await expect(p.locator('.poem-now')).toBeVisible();
  await expect(p.locator('.poem-lines .reading')).toHaveText('处处闻啼鸟。',{timeout:5000});
  await expect(p.locator('.poem-now')).toBeHidden({timeout:11000});
  expect(await p.evaluate(()=>window.tracks.length)).toBe(1);
  await p.locator('[data-line="3"]').click();
  expect(await p.evaluate(()=>window.tracks.at(-1).url)).toMatch(/dawn-4\.mp3$/);
});

test('every reading and its line replays allow time for the spoken syllables',async({page:p})=>{
  await p.goto('/');
  const recordings = await p.evaluate(async () => {
    const context = new OfflineAudioContext(1, 1, 24000);
    const files = window.PrincessRenderer.files.poemAudio;
    const result = {};
    for (const [key, poem] of Object.entries(window.PrincessPlaybook.poems)) {
      const clips = [];
      for (let i = 0; i <= poem.lines.length; i++) {
        const response = await fetch(files[poem.firstClip + i]);
        const buffer = await context.decodeAudioData(await response.arrayBuffer());
        const samples = buffer.getChannelData(0);
        let peak = 0;
        for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
        const audible = sample => Math.abs(sample) > .024 * peak;
        const first = samples.findIndex(audible);
        const last = samples.findLastIndex(audible);
        clips.push({duration: buffer.duration, spoken: (last-first) / buffer.sampleRate});
      }
      result[key] = clips;
    }
    return result;
  });
  const wholeMinimum = {goose: 9.7, dawn: 11, pond: 13.8, river: 18.7,moonlight:11,harvest:11,lookout:11,skiff:10,breeze:11,willowVerse:14.8,plum:11,springVerse:11};
  const lineMinimum = {goose: [1.05, 1.67, 1.67, 1.67], dawn: Array(4).fill(1.67),
    pond: Array(4).fill(2.35), river: Array(7).fill(1.67),
    willowVerse:Array(4).fill(2.35),
    ...Object.fromEntries(['moonlight','harvest','lookout','skiff','breeze','plum','springVerse'].map(id=>[id,Array(4).fill(1.67)]))};
  for (const [key, clips] of Object.entries(recordings)) {
    const lines=await p.evaluate(k=>window.PrincessPlaybook.poems[k].lines,key);
    const characters=lines.map(line=>line.replace(/[^\u3400-\u9fff]/g,'').length);
    expect(clips[0].duration, key+' as a whole').toBeGreaterThan(wholeMinimum[key]??characters.reduce((a,b)=>a+b,0)*.53);
    // Exclude head and tail silence so that padding a fast line does not pass this check.
    for (const [index, clip] of clips.slice(1).entries()) {
      expect(clip.spoken, key+' line '+(index+1)).toBeGreaterThan(lineMinimum[key]?.[index]??characters[index]*.334);
    }
  }
});

test('the three free strikes and the audio-clock score use identical recorded buffers',async({page:p})=>{
  await p.addInitScript(()=>{
    window.strikes=[];window.cutoffs=[];
    const start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.start=function(at=0){window.strikes.push({node:this,buffer:this.buffer,at});return start.call(this,at);};
    AudioBufferSourceNode.prototype.stop=function(at=0){window.cutoffs.push(this);return stop.call(this,at);};
  });
  await p.goto('/');await enter(p,'小工坊','小小乐坊');await press(p,'自由敲敲');
  const labels=['小手鼓','手铃','木响棒'];
  for(const label of labels){
    await press(p,label);
    const selected=p.getByRole('button',{name:label,exact:true}).locator('img');
    await expect(p.locator('#outing-props .sounding')).toHaveAttribute('src',await selected.getAttribute('src'));
  }
  await expect.poll(()=>p.evaluate(()=>window.strikes.length)).toBe(3);
  expect(await p.evaluate(()=>new Set(window.strikes.map(n=>n.buffer)).size)).toBe(3);
  expect(await p.evaluate(()=>window.cutoffs.length)).toBe(0);
  await press(p,'跟着敲');
  const first=await p.locator('.pattern-cell img').getAttribute('alt');await press(p,first);
  await expect(p.locator('.pattern-cell')).toHaveCount(2);
  const sequence=await p.locator('.pattern-cell img').evaluateAll(imgs=>imgs.map(i=>i.alt));
  const sources=locator=>locator.evaluateAll(images=>images.map(img=>img.src));
  expect(await sources(p.locator('#outing-props img'))).toEqual(await sources(p.locator('.pattern-cell img')));
  await press(p,'听一遍');await expect.poll(()=>p.evaluate(()=>window.strikes.length)).toBe(6);
  await expect(p.locator('#outing-props .sounding')).toHaveCount(1);
  const measured=await p.evaluate(()=>{
    const begun=window.strikes,order=begun.slice(4).map(s=>begun.slice(0,3).findIndex(v=>v.buffer===s.buffer));
    return {order,interval:begun[5].at-begun[4].at};
  });
  expect(measured.order).toEqual(sequence.map(label=>labels.indexOf(label)));expect(measured.interval).toBeCloseTo(.75,5);
  await press(p,sequence[0]);await expect.poll(()=>p.evaluate(()=>window.strikes.length)).toBe(7);
  expect(await p.evaluate(()=>window.strikes.slice(4,6).every(n=>window.cutoffs.includes(n.node)))).toBe(true);
});

test('offline percussion fallback plays one matching real sample per tap',async({page:p,context})=>{
  await context.setOffline(true);
  await p.addInitScript(()=>{
    window.AudioContext=undefined;window.webkitAudioContext=undefined;const play=HTMLMediaElement.prototype.play;
    window.used=[];HTMLMediaElement.prototype.play=function(){window.used.push(this);return play.call(this);};
  });
  await p.goto(offline);await enter(p,'小工坊','小小乐坊');await press(p,'自由敲敲');
  for(const label of ['小手鼓','手铃','木响棒'])await press(p,label);
  expect(await p.evaluate(()=>window.used.map(a=>window.PrincessRenderer.files.instrumentAudio.indexOf(a.src)))).toEqual([0,1,2]);
  await expect.poll(()=>p.evaluate(()=>window.used.at(-1).currentTime)).toBeGreaterThan(.03);
  await press(p,'回衣橱');expect(await p.evaluate(()=>window.used.every(a=>a.paused))).toBe(true);
});

test('a file viewer that stalls embedded sound leaves the games usable and explains how to listen',async({page:p,context})=>{
  await context.setOffline(true);
  await p.addInitScript(()=>{
    window.AudioContext=undefined;window.webkitAudioContext=undefined;
    Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{cancel(){},getVoices:()=>[],addEventListener(){}}});
    HTMLMediaElement.prototype.play=function(){setTimeout(()=>this.dispatchEvent(new Event('stalled')),30);return Promise.resolve();};
    Object.defineProperty(HTMLMediaElement.prototype,'readyState',{get:()=>0});
  });
  await p.goto(offline);await enter(p,'玩古诗','小池');
  await expect(p.locator('#outing-feedback')).toContainText('在线版');
  await expect(p.locator('.poem-now')).toBeHidden();await press(p,'选个游戏');
  await press(p,'小工坊');await press(p,'小小乐坊');await press(p,'自由敲敲');await press(p,'手铃');
  await expect(p.locator('#outing-feedback')).toContainText('在线版');await press(p,'回衣橱');
});

test('an offline viewer with blocked media elements can still decode and follow the exact embedded poem',async({page:p,context})=>{
  await context.setOffline(true);
  await p.addInitScript(()=>{
    window.decoded=[];
    HTMLMediaElement.prototype.play=function(){return Promise.reject(new Error('embedded media element unavailable'));};
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){window.decoded.push(this.buffer.duration);return start.apply(this,args);};
  });
  await p.goto(offline);await enter(p,'玩古诗','咏鹅');
  await expect.poll(()=>p.evaluate(()=>window.decoded[0]||0)).toBeGreaterThan(7);
  await expect(p.locator('.poem-now')).toContainText('曲项向天歌');
  await press(p,'停一下');await expect(p.locator('.poem-now')).toBeHidden();
});

test('all 27 pictured entries have distinct documented forms, specific explanations and a reachable gallery',async({page:p})=>{
  test.setTimeout(50000);
  await p.setViewportSize({width:360,height:740});await p.goto('/');await enter(p,'认字馆','汉字变变变');
  const catalog=await p.evaluate(()=>window.PrincessPrimer.originIds.map(id=>[id,window.PrincessPrimer.words[id].glyph]));
  expect(catalog).toHaveLength(27);
  for(const [id,glyph] of catalog){
    await expect(p.locator('.origin-glyph')).toHaveText(glyph);
    await expect(p.locator('.origin-triptych .origin-ink')).toHaveAttribute('src',new RegExp('/'+id+'-oracle.webp$'));
    const oracle=await p.locator('.origin-note').innerText();
    await press(p,'看看小篆');const ink=p.locator('.origin-triptych .origin-ink');
    await expect(ink).toHaveAttribute('src',new RegExp('/'+id+'-seal.webp$'));
    await expect.poll(()=>ink.evaluate(n=>n.complete&&n.naturalWidth===256)).toBe(true);
    expect(await p.locator('.origin-note').innerText()).not.toEqual(oracle);
    await press(p,'下一个字');
  }
  await press(p,'选个字');await press(p,'动物朋友');await press(p,'看马字');
  await expect(p.locator('.origin-glyph')).toHaveText('马');
  for(const tile of await p.locator('.origin-triptych button').all()){
    const b=await tile.boundingBox();expect(b.width).toBeGreaterThanOrEqual(56);expect(b.height).toBeGreaterThanOrEqual(56);
  }
  expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('seal and oracle questions match the displayed script, spoken question, choices and second hint',async({page:p})=>{
  await p.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){window.lastReading=this;return play.call(this);};
  });
  await p.goto('/');await enter(p,'认字馆','汉字变变变');await press(p,'看看小篆');
  for(const [era,name,question,clue] of [['seal','小篆','seal-quiz','seal-note-tree'],['oracle','甲骨文','origin-quiz','origin-tree']]){
    await press(p,'配一配');
    await expect(p.locator('#outing-prompt')).toContainText(name);
    const options=p.locator('[data-action="origin-match"]');
    for(const choice of await options.all()){
      await expect(choice).toHaveAttribute('aria-label',new RegExp(name));
      await expect(choice.locator('img')).toHaveAttribute('src',new RegExp('-'+era+'\\.webp$'));
    }
    await press(p,'听题目');
    await expect.poll(()=>p.evaluate(()=>window.lastReading?.src.split('/').pop())).toBe(question+'.mp3');
    const wrong=p.locator('[data-action="origin-match"]:not([data-value="tree"])');
    await wrong.click();await wrong.click();
    await expect.poll(()=>p.evaluate(()=>window.lastReading?.src.split('/').pop())).toBe(clue+'.mp3');
    await p.locator('[data-action="origin-match"][data-value="tree"]').click();
    await expect(p.locator('.origin-triptych .origin-ink')).toHaveAttribute('src',new RegExp('-'+era+'\\.webp$'));
    if(era==='seal')await press(p,'看看甲骨文');
  }
});

test('offline quiz leads to a printable historical card and remains explorable afterwards',async({page:p,context})=>{
  const net=[];p.on('request',r=>{if(/^https?:/.test(r.url()))net.push(r.url());});
  await context.setOffline(true);await p.goto(offline);await enter(p,'认字馆','汉字变变变');
  await press(p,'配一配');
  await p.locator('[data-action="origin-match"]:not([data-value="tree"])').click();
  const right=p.locator('[data-action="origin-match"][data-value="tree"]');
  await expect(right).toHaveAttribute('data-hint','true');await right.click();
  await expect(p.locator('#outing-dialog')).toHaveAttribute('data-view','done');
  await press(p,'看看小篆');
  const card=p.locator('#outing-props canvas');
  await expect.poll(()=>card.evaluate(c=>c.getContext('2d').getImageData(128,120,1,1).data[3])).toBe(255);
  const drawing=await card.evaluate(c=>c.toDataURL());
  await press(p,'拍张游园照');await expect(p.locator('#download-button')).toBeEnabled();
  const delta=await p.evaluate(async drawing=>{
    const img=new Image();img.src=drawing;await img.decode();
    const ref=document.createElement('canvas');ref.width=720;ref.height=930;
    const ctx=ref.getContext('2d'),size=720*.40;ctx.drawImage(img,720*.74-size/2,930*.53-size/2,size,size);
    const area=[433,490,179,76],a=ctx.getImageData(...area).data,b=document.querySelector('#photo-canvas').getContext('2d').getImageData(...area).data;
    let sum=0;for(let i=0;i<a.length;i+=4)for(let j=0;j<3;j++)sum+=Math.abs(a[i+j]-b[i+j]);return sum/(3*a.length/4);
  },drawing);
  expect(delta).toBeLessThan(4);expect(net).toEqual([]);
});
