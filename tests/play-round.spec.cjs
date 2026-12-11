const {test,expect}=require('@playwright/test');

const press=(page,name)=>page.getByRole('button',{name,exact:true}).click();

async function openGarden(page){
  await page.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play;
    window.played=[];
    HTMLMediaElement.prototype.play=function(){
      window.played.push({track:this,url:this.src});
      return play.call(this);
    };
  });
  await page.goto('/');
  await expect(page.locator('#scene')).toHaveAttribute('data-ready','true');
  await page.locator('#size-button').click();
  await page.locator('#outing-button').click();
}

test('the recitation follows its own picture without moving the puzzle or leaving the last clue playing',async({page})=>{
  await page.setViewportSize({width:375,height:667});
  await openGarden(page);await press(page,'玩古诗');await press(page,'春晓');
  const puzzle=page.locator('[data-action=hear-line]');
  const original=await puzzle.locator('img').getAttribute('src');
  const answers=page.locator('[data-action=poem-picture]');
  const before=await answers.first().boundingBox();
  await expect(page.locator('.poem-cue .poem-now')).toHaveText('处处闻啼鸟。',{timeout:7000});
  await expect(page.locator('.poem-cue img')).toHaveAttribute('src',await page.evaluate(()=>PrincessRenderer.files.learningPieces[PrincessPlaybook.art.bird-12]));
  await expect(puzzle.locator('img')).toHaveAttribute('src',original);
  await press(page,'停一下');
  expect((await answers.first().boundingBox()).y).toBeCloseTo(before.y,0);
  await puzzle.locator('.poem-current').click();
  await expect.poll(()=>page.evaluate(()=>window.played.at(-1).url)).toContain('dawn-1.mp3');
  await press(page,'听玩法');
  await expect.poll(()=>page.evaluate(()=>window.played.at(-1).track.currentTime)).toBeGreaterThan(.03);
  await press(page,'朝阳');
  await expect(page.locator('.poem-current')).toHaveText('处处闻啼鸟。');
  expect(await page.evaluate(()=>window.played.at(-1).track.paused)).toBe(true);
});

test('the compass and all seven illustrated replays fit an enlarged small phone',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await openGarden(page);await press(page,'玩古诗');await press(page,'江南');
  for(const label of ['采莲蓬','铺莲叶','请小鱼'])await press(page,label);
  const south=page.getByRole('button',{name:'游向南'});
  await expect(south).toBeInViewport({ratio:1});
  for(const direction of ['东','西','南','北'])await press(page,'游向'+direction);
  const lines=page.locator('.poem-replay-line');
  await expect(lines.locator('img')).toHaveCount(7);
  await expect(lines.last()).toBeInViewport({ratio:1});
  await expect(page.getByRole('button',{name:'拍张游园照'})).toBeInViewport({ratio:1});
  await lines.last().locator('img').click();
  await expect(lines.last()).toHaveClass(/reading/);
  await expect(lines.last().locator('.poem-line-picture')).toHaveAttribute('data-arrow','↑');
  await expect.poll(()=>page.evaluate(()=>window.played.at(-1).url)).toContain('river-7.mp3');
});

test('a missed story prop repeats its finished question once and respects manual listening',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await openGarden(page);await press(page,'成语故事馆');await press(page,'画龙点睛');await press(page,'走近看看');
  await expect.poll(()=>page.evaluate(()=>window.played.at(-1).track.currentTime)).toBeGreaterThan(.03);
  // The local server streams whole files, so wait for ended instead of seeking.
  await page.evaluate(()=>{window.played.at(-1).track.playbackRate=4;});
  await expect(page.getByRole('button',{name:'重听这幕'})).toBeVisible({timeout:10000});
  const count=await page.evaluate(()=>window.played.length);
  await press(page,'木车');await press(page,'木车');
  expect(await page.evaluate(()=>window.played.length)).toBe(count+1);
  expect(await page.evaluate(()=>window.played.at(-1).url)).toContain('dragon-2.mp3');
  await expect(page.getByRole('button',{name:'停一下'})).toBeInViewport({ratio:1});
  await press(page,'停一下');await press(page,'木车');
  expect(await page.evaluate(()=>window.played.length)).toBe(count+1);
  await press(page,'毛笔');
  await expect(page.locator('.tale-progress')).toContainText('3 / 4');
});
