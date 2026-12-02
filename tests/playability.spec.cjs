const {test, expect} = require('@playwright/test');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const offline = pathToFileURL(path.join(__dirname, '..', '花间小公主.html')).href;
const ready = p => expect(p.locator('#photo-shortcut')).toBeEnabled();
const press = (p, name) => p.getByRole('button', {name, exact:true}).click();

test('offline departure keeps the outfit and offers two playable local destinations', async ({page, context}) => {
  await context.setOffline(true);
  const web = [];
  page.on('request', req => { if (/^https?:/.test(req.url())) web.push(req.url()); });
  await page.goto(offline);
  await ready(page);
  const outfit = await page.locator('#character').getAttribute('aria-label');
  for (const [route, game] of [['garden','flowers'], ['festival','kiteFlight']]) {
    await page.locator('#neighborhood-button').click();
    await expect(page.locator('#offline-dialog')).toBeVisible();
    await page.locator('#offline-'+route).click();
    await page.locator('[data-action="start"][data-value="'+game+'"]').click();
    await expect(page.locator('#outing-dialog')).toHaveAttribute('data-game', game);
    await page.locator('#outing-exit').click();
  }
  expect(page.url()).toBe(offline);
  await expect(page.locator('#character')).toHaveAttribute('aria-label', outfit);
  expect(web).toEqual([]);
});

test('a failed street connection stays in the wardrobe even when the browser reports online', async ({page}) => {
  await page.route('https://shelllayer.github.io/tutu-neighborhood/', route => route.abort('connectionfailed'));
  await page.goto('/');
  const wardrobe = page.url();
  await page.locator('#neighborhood-button').click();
  await expect(page.locator('#offline-dialog')).toBeVisible();
  expect(page.url()).toBe(wardrobe);
});

test('tablet enlargement grows the figure and keeps the four wardrobe actions inside the viewport', async ({page}) => {
  await page.goto('/');
  for (const width of [768,790,800,820,1024]) {
    await page.setViewportSize({width, height:1024});
    await ready(page);
    const height = await page.locator('#character').evaluate(el => el.offsetHeight);
    await page.locator('#size-button').click();
    await expect.poll(() => page.locator('#character').evaluate(el => el.offsetHeight)).toBeGreaterThan(height + 10);
    const layout = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      inside: [...document.querySelectorAll('.wardrobe-bottom button')].every(el => {
        const r = el.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.height >= 50;
      })
    }));
    expect(layout).toEqual({overflow:0, inside:true});
    await page.locator('#photo-button').click();
    await expect(page.locator('#download-button')).toBeEnabled();
    await press(page,'继续换装');
    await page.locator('#size-button').click();
  }
});

test('a garment must reach the preview before either shutter is enabled, including after retry', async ({page}) => {
  await page.goto('/');await ready(page);
  const old = await page.locator('#princess-sprite').getAttribute('data-dress');
  const card = page.locator('#item-grid button[aria-pressed="false"]').first();
  const target = await card.getAttribute('data-item');
  const asset = await page.evaluate(index => new URL(PrincessRenderer.files.garments[index], location.href).href, target);
  let unblock;
  const hold = new Promise(resolve => {unblock = resolve;});
  await page.route(asset, async route => { await hold; await route.abort(); });
  await card.click();
  await expect(page.locator('#loading-note')).toHaveText('正在换装…');
  await expect(page.locator('#princess-sprite')).toHaveAttribute('data-dress',old);
  for (const id of ['photo-shortcut','photo-button']) await expect(page.locator('#'+id)).toBeDisabled();
  unblock();
  await expect(page.locator('#asset-error')).toBeVisible();
  await expect(page.locator('#photo-button')).toBeDisabled();
  await page.unroute(asset);await page.locator('#reload-assets').click();
  await ready(page);
  await expect(page.locator('#princess-sprite')).toHaveAttribute('data-dress',target);
  await page.locator('#photo-shortcut').click();await page.locator('#save-album-button').click();
  await expect(page.locator('#album-count')).toHaveText('1');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('petal-princess-album-v1'))[0].look.dress)).toBe(Number(target));
});

test('the worn garment reopens on its own page and empty accessories have no dye controls', async ({page}) => {
  await page.goto('/');await ready(page);
  await expect(page.locator('#item-grid [aria-pressed="true"]')).toHaveCount(1);
  await page.locator('#next-page').click();
  const card=page.locator('#item-grid button').last(),name=await card.getAttribute('aria-label');
  await card.click();
  const number=await page.locator('#page-status').textContent();
  await page.reload();
  await expect(page.locator('#page-status')).toHaveText(number);
  await expect(page.getByRole('button',{name,exact:true})).toHaveAttribute('aria-pressed','true');
  await page.locator('#clear-look-button').click();
  for(const category of ['headwear','mask','wings','accessory','makeup','shoes','dress']){
    await page.locator('#tab-'+category).click();await expect(page.locator('#color-picker')).toBeHidden();
    await page.locator('#item-grid button[aria-pressed="false"]').first().click();
    await expect(page.locator('#color-picker')).toBeVisible();
  }
});

test('selecting a shoe or a colour with the keyboard keeps focus on that choice', async ({page}) => {
  await page.goto('/');await ready(page);
  await page.locator('#tab-shoes').click();
  for(const [area,attribute] of [['#item-grid','data-item'],['#color-swatches','data-color']]){
    const options=page.locator(area+' button');
    const value=await options.nth(1).getAttribute(attribute);
    await options.nth(1).focus();await page.keyboard.press('Enter');
    await expect(page.locator(area+' ['+attribute+'="'+value+'"]')).toBeFocused();
    await page.keyboard.press('Tab');await expect(options.nth(2)).toBeFocused();
  }
});
