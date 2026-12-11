const {test,expect}=require('@playwright/test');

const press=(page,name)=>page.getByRole('button',{name,exact:true}).click();
const option=(page,action)=>page.locator('#outing-controls [data-action="'+action+'"]');

async function enter(page,group){
  await page.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){window.latestClip=this;return play.call(this);};
  });
  await page.goto('/');
  await page.locator('#outing-button').click();
  await press(page,group);
}

async function hear(page,key){
  await expect.poll(()=>page.evaluate(()=>{
    const clip=window.latestClip;
    return clip?.currentTime>.03&&!clip.paused?new URL(clip.currentSrc).pathname.split('/').pop():'';
  })).toBe(key+'.mp3');
}

test('the smaller plate keeps the correct spoken goal and fish count once in any tap order',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await enter(page,'数学园');await press(page,'下一组');await press(page,'哪盘多一点');
  const plates=option(page,'answer');
  async function pickMore(){
    const counts=await plates.evaluateAll(nodes=>nodes.map(b=>b.querySelectorAll('img').length));
    await plates.nth(counts[0]>counts[1]?0:1).click();
    return Math.abs(counts[0]-counts[1]);
  }
  await pickMore();
  await expect(page.locator('#outing-prompt')).toContainText('更少');
  const extra=await pickMore();await hear(page,'compare-fewer');
  await expect(page.locator('.matching .compare-space')).toHaveCount(extra);
  await expect(page.locator('.matching .compare-extra')).toHaveCount(extra);
  await press(page,'选个游戏');await press(page,'小鱼合合群');
  for(let count=2;count<=5;count++){
    await page.locator('.fish-school img').first().click();
    const fish=option(page,'count-fish');
    await expect(fish).toHaveCount(count);await expect(page.locator('.fish-count')).toHaveCount(0);
    if(count===5){
      await hear(page,'fish-count');
      for(let i=4;i>=0;i--){
        await fish.nth(i).click();await hear(page,'fish-'+(5-i));
      }
      await fish.last().click();await hear(page,'fish-1');
      await expect(page.locator('.fish-count')).toHaveText(['5','4','3','2','1']);
    }
    await press(page,count+'条鱼');
  }
  await expect(page.locator('#outing-dialog')).toHaveAttribute('data-view','done');
});

test('sentence clues distinguish individual words from the line and replay retains the chosen historic form',async({page})=>{
  await enter(page,'认字馆');await press(page,'下一组');await press(page,'听句寻字');
  const glyph=await page.locator('.clue-picture mark').innerText();
  const id=await page.evaluate(g=>Object.keys(PrincessPrimer.words).find(key=>PrincessPrimer.words[key].glyph===g),glyph);
  await option(page,'answer').filter({hasNotText:glyph}).first().click();
  await hear(page,'word-'+id);await expect(page.locator('.show-letter mark')).toHaveText(glyph);
  await press(page,'听一听');await hear(page,'page-'+id);
  await press(page,'听这个字');await hear(page,'word-'+id);
  await press(page,'选个游戏');await press(page,'上一组');await press(page,'汉字变变变');
  await press(page,'选个字');await press(page,'动物朋友');await press(page,'看马字');
  await press(page,'看看小篆');await press(page,'配一配');await press(page,'听实物，马');await hear(page,'word-horse');
  const other=page.locator('[data-action=origin-match]:not([data-value=horse])');
  const previous=await other.getAttribute('data-value');
  await other.click();await hear(page,'seal-note-horse');
  await page.locator('[data-action=origin-match][data-value=horse]').click();await press(page,'再玩一次');
  await hear(page,'seal-quiz');
  await expect(page.locator('[data-action=origin-match][data-value=horse] img')).toHaveAttribute('src',/horse-seal\.webp/);
  await expect(other).not.toHaveAttribute('data-value',previous);
});
