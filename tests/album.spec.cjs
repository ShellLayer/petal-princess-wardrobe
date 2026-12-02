const {test, expect} = require('@playwright/test');

const albumKey = 'petal-princess-album-v1';
const entries = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)) || [], albumKey);
async function photograph(page, index) {
  await page.locator('#item-grid [data-item]').nth(index).click();
  await page.locator('#photo-button').click();
  await expect(page.locator('#save-album-button')).toBeEnabled();
}

for (const fallback of [false, true]) {
  test('concurrent photo saves survive in both tabs using ' + (fallback ? 'IndexedDB locking' : 'Web Locks'), async ({context, page}) => {
    if (fallback) await context.addInitScript(() => Object.defineProperty(navigator, 'locks', {value: undefined}));
    const second = await context.newPage();
    await Promise.all([page.goto('/'), second.goto('/')]);
    await Promise.all([photograph(page, 0), photograph(second, 1)]);
    await Promise.all([page.locator('#save-album-button').click(), second.locator('#save-album-button').click()]);
    for (const tab of [page, second]) {
      await expect(tab.locator('#album-count')).toHaveText('2');
      await tab.reload();
      await tab.locator('#album-button').click();
      await expect(tab.locator('.album-card')).toHaveCount(2);
    }
    const all = await entries(page);
    expect(new Set(all.map(e => e.id)).size).toBe(2);
    expect(new Set(all.map(e => e.look.dress)).size).toBe(2);
  });
}

test('a full album preserves all twelve photos until a specific replacement is confirmed', async ({context, page}) => {
  await page.goto('/');
  await photograph(page, 0);
  await page.locator('#save-album-button').click();
  await expect(page.locator('#album-count')).toHaveText('1');
  await page.evaluate(key => {
    const [first] = JSON.parse(localStorage.getItem(key));
    const full = Array.from({length:12}, (_, i) => ({...first, id:'old-'+i}));
    localStorage.setItem(key, JSON.stringify(full));
  }, albumKey);
  await page.reload();
  const other = await context.newPage();
  await other.goto('/');
  await Promise.all([photograph(page, 1), photograph(other, 2)]);
  await page.locator('#save-album-button').click();
  await expect(page.locator('#album-title')).toHaveText('相册满啦');
  await expect(page.locator('#confirm-replacement')).toBeDisabled();
  await page.locator('#keep-album').click();
  expect((await entries(page)).map(e => e.id)).toEqual(Array.from({length:12}, (_, i) => 'old-'+i));
  await page.locator('#save-album-button').click();
  await other.locator('#save-album-button').click();
  for (const tab of [page, other]) await tab.locator('.album-card').nth(4).click();
  const download = page.waitForEvent('download');
  await page.locator('#download-old-photo').click();
  expect((await download).suggestedFilename()).toMatch(/\.jpg$/);
  await page.locator('#confirm-replacement').click();
  await expect(page.locator('#album-dialog')).toBeHidden();
  await expect(other.locator('#confirm-replacement')).toBeDisabled();
  await expect(other.locator('#album-instruction')).toContainText('重新选');
  const final = await entries(page);
  expect(final).toHaveLength(12);
  expect(final.slice(1).map(e => e.id)).toEqual(Array.from({length:12}, (_, i) => 'old-'+i).filter(id => id!=='old-4'));
});

test('a portrait-only outfit from the street survives a photo, rewear and a garden visit', async ({page}) => {
  await page.goto('/');
  const portrait=await page.evaluate(async()=>{
    const r=PrincessRenderer;
    const doll=await r.loadImage(await r.poseImage({...PrincessData.defaultLook,dress:15}));
    const canvas=document.createElement('canvas');
    canvas.height=300;canvas.width=Math.round(doll.width*300/doll.height);
    canvas.getContext('2d').drawImage(doll,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/webp',.9);
  });
  await page.evaluate(img=>{
    const frame=document.createElement('iframe');
    frame.src='/?tutu=wardrobe#portrait='+encodeURIComponent(img);frame.title='试衣间';
    frame.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:9999';
    frame.onload=()=>frame.contentWindow.postMessage({type:'tutu:open-wardrobe'},location.origin);
    document.body.append(frame);
  },portrait);
  const room=page.frameLocator('iframe[title="试衣间"]');
  await expect(room.locator('#character image:only-child')).toHaveAttribute('href',portrait);
  await room.locator('#photo-button').click();await room.locator('#save-album-button').click();
  await expect(room.locator('#album-count')).toHaveText('1');
  expect((await entries(page))[0].look.portrait).toBe(portrait);
  await page.reload();await page.locator('#album-button').click();await page.locator('.album-card').click();
  await expect(page.locator('#character image:only-child')).toHaveAttribute('href',portrait);
  await page.locator('#tab-scene').click();await page.locator('#item-grid [aria-pressed="false"]').first().click();
  await page.locator('#outing-button').click();
  await expect(page.locator('#outing-princess')).toHaveAttribute('src',portrait);
});
