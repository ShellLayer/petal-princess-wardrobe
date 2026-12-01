const {test, expect} = require('@playwright/test');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const settingsKey = 'petal-princess-settings-v1';
const names = ['花窗小调', '柳岸摇舟', '月下小星星'];
const ready = page => expect(page.locator('#scene')).toHaveAttribute('data-ready', 'true');
const press = (page, name) => page.getByRole('button', {name, exact:true}).click();

async function observe(page) {
  await page.addInitScript(() => {
    const native = HTMLMediaElement.prototype.play;
    window.musicPlayers = new Set();
    HTMLMediaElement.prototype.play = function () {
      if (this.dataset.backgroundMusic) window.musicPlayers.add(this);
      else window.lastSpeech = this;
      return native.call(this);
    };
  });
}

function checkPlayback(page, expected) {
  return expect.poll(() => page.evaluate(() => {
    const player = [...window.musicPlayers][0];
    return !!player && !player.paused && player.currentTime > .04 && player.duration > 50;
  })).toBe(expected);
}

test('the wardrobe only loads selected music after a tap, remembers the choice, and keeps the large buttons reachable', async ({page}) => {
  const requests = [];
  page.on('request', request => {
    if (request.url().includes('/v4.12/music/')) requests.push(request.url().split('/').pop());
  });
  await observe(page);
  await page.setViewportSize({width:320, height:640});
  await page.goto('/');
  await ready(page);
  await page.locator('#tab-shoes').click();
  await expect(page.locator('#music-toggle')).toHaveAttribute('aria-pressed', 'false');
  expect(requests).toEqual([]);
  for (const id of ['music-toggle','music-next']) {
    const button = page.locator('#' + id);
    await button.scrollIntoViewIfNeeded();
    const hit = await button.evaluate(el => {
      const {width,height,x,y} = el.getBoundingClientRect();
      return width >= 48 && height >= 48 && el.contains(document.elementFromPoint(x + width/2, y + height/2));
    });
    expect(hit).toBe(true);
  }
  await page.locator('#music-toggle').click();
  await checkPlayback(page, true);
  expect([...new Set(requests)]).toEqual(['flower-window.mp3']);
  await page.locator('#music-next').click();
  await checkPlayback(page, true);
  await expect(page.locator('#music-toggle small')).toHaveText(names[1]);
  expect(await page.evaluate(() => window.musicPlayers.size)).toBe(1);
  await page.reload();
  await ready(page);
  await expect(page.locator('#music-toggle small')).toHaveText(names[1]);
  expect(await page.evaluate(() => window.musicPlayers.size)).toBe(0);
  await page.locator('#tab-hair').click();
  await checkPlayback(page, true);
  await page.locator('#parent-button').click();
  await expect(page.locator('#music-setting')).toBeChecked();
  await page.locator('#music-track').selectOption('2');
  await checkPlayback(page, true);
  await expect(page.locator('#music-toggle small')).toHaveText(names[2]);
  expect(new Set(requests)).toEqual(new Set(['flower-window.mp3','willow-boat.mp3','little-star.mp3']));
  await page.locator('#music-setting').uncheck();
  await checkPlayback(page, false);
  await page.locator('[data-close="parent-dialog"]').first().click();
  await page.locator('#sound-button').click();
  await expect(page.locator('#sound-button')).toHaveAccessibleName('关闭点按音效');
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), settingsKey)).toMatchObject({music:false, musicTrack:2, sound:true});
});

test('Vivian, a poem, a tale, instrument play, breaks and hidden pages have the sound to themselves', async ({page}) => {
  await observe(page);
  await page.goto('/');
  await ready(page);
  await page.locator('#music-toggle').click();
  await checkPlayback(page, true);
  await page.locator('#parent-button').click();
  await page.locator('#voice-setting').check();
  await expect.poll(() => page.evaluate(() => window.lastSpeech && !window.lastSpeech.paused && window.lastSpeech.currentTime > 0)).toBe(true);
  await checkPlayback(page, false);
  await expect.poll(() => page.evaluate(() => window.lastSpeech.ended || !window.lastSpeech.getAttribute('src')), {timeout:12000}).toBe(true);
  await checkPlayback(page, true);
  await page.locator('#voice-setting').uncheck();
  await page.locator('#poetry-setting').uncheck();
  await page.locator('#tale-setting').uncheck();
  await page.locator('[data-close="parent-dialog"]').first().click();
  await page.locator('#outing-button').click();
  for (const [shelf, activity] of [['玩古诗','春晓'],['成语故事馆','画龙点睛'],['小工坊','小小乐坊']]) {
    await press(page, shelf);
    await press(page, activity);
    await checkPlayback(page, false);
    await expect(page.locator('#outing-music')).toBeHidden();
    await press(page, '选个游戏');
    await checkPlayback(page, true);
  }
  await press(page, '回衣橱');
  await page.evaluate(() => {
    const rest = document.getElementById('break-dialog');
    rest.dispatchEvent(new Event('garden-rest')); rest.showModal();
  });
  await checkPlayback(page, false);
  await page.locator('#rest-button').click();
  await checkPlayback(page, true);
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await checkPlayback(page, false);
  await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
  await checkPlayback(page, true);
  await page.evaluate(() => {
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await checkPlayback(page, false);
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await checkPlayback(page, true);
});

test('a missing track can be retried and quick changes leave one player on the chosen piece', async ({page}) => {
  const firstTrack = '**/music/flower-window.mp3';
  await page.route(firstTrack, route => route.abort());
  await observe(page);
  await page.goto('/');
  await ready(page);
  await page.locator('#music-toggle').click();
  await expect(page.locator('#toast')).toContainText('暂时没播出来');
  await expect(page.locator('#music-toggle')).toHaveAttribute('aria-pressed', 'false');
  await page.unroute(firstTrack);
  await page.locator('#music-toggle').click();
  await checkPlayback(page, true);
  await page.evaluate(() => {
    const next = document.getElementById('music-next');
    for (let i = 0; i < 5; i++) next.click();
  });
  await expect(page.locator('#music-toggle small')).toHaveText(names[2]);
  await checkPlayback(page, true);
  expect(await page.evaluate(() => {
    const [player] = window.musicPlayers;
    return [window.musicPlayers.size, player.currentSrc.endsWith('/music/little-star.mp3')];
  })).toEqual([1,true]);
});

test('all three tracks in the downloaded single-file game play with the network disconnected', async ({page,context}) => {
  const network = [];
  await context.setOffline(true);
  await observe(page);
  page.on('request', request => { if (/^https?:/.test(request.url())) network.push(request.url()); });
  await page.goto(pathToFileURL(path.resolve(__dirname, '../花间小公主.html')).href);
  await ready(page);
  for (const [index, name] of names.entries()) {
    await page.locator(index ? '#music-next' : '#music-toggle').click();
    await expect(page.locator('#music-toggle small')).toHaveText(name);
    await checkPlayback(page, true);
    expect(await page.evaluate(() => [...window.musicPlayers][0].currentSrc)).toMatch(/^(blob|data):/);
  }
  await page.locator('#music-toggle').click();
  await checkPlayback(page, false);
  expect(network).toEqual([]);
});
