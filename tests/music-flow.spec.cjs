const {test,expect}=require('@playwright/test');

test('the saved track starts on the first music tap and stays paused between close voice prompts',async({page})=>{
  await page.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play;
    window.starts=0;
    HTMLMediaElement.prototype.play=function(){
      if(this.dataset.backgroundMusic){
        window.music=this;
        window.starts++;
      }
      return play.call(this);
    };
  });
  await page.clock.install({time:new Date('2026-01-01T00:00:00Z')});
  await page.goto('/');
  await page.locator('#music-next').click();
  const toggle=page.locator('#music-toggle');
  await expect(toggle).toHaveAttribute('data-bgm-playing','');
  await page.reload();
  await expect(toggle).toHaveAccessibleName('听音乐');
  await expect(toggle.locator('small')).toHaveText('柳岸摇舟');
  await toggle.click();
  await expect.poll(()=>page.evaluate(()=>window.music?.currentTime)).toBeGreaterThan(.05);
  expect(await page.evaluate(()=>window.music.currentSrc)).toContain('/willow-boat.mp3');
  await page.locator('#parent-button').click();
  const voice=page.locator('#voice-setting');
  await page.clock.pauseAt(new Date('2026-01-01T00:02:00Z'));
  await voice.check();
  await expect(toggle).toHaveAttribute('aria-pressed','true');
  await expect(toggle).not.toHaveAttribute('data-bgm-playing','');
  await voice.uncheck();
  await page.clock.runFor(620);
  await voice.check();
  expect(await page.evaluate(()=>[window.starts,window.music.paused])).toEqual([1,true]);
  await voice.uncheck();
  await page.clock.runFor(1000);
  await expect(toggle).toHaveAttribute('data-bgm-playing','');
  expect(await page.evaluate(()=>window.starts)).toBe(2);
});
