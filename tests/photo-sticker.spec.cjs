const {test,expect}=require('@playwright/test');
const fs=require('node:fs/promises');

test.use({hasTouch:true,isMobile:true,viewport:{width:320,height:568}});
const tap=(page,name)=>page.getByRole('button',{name,exact:true}).tap();
const print=page=>page.locator('#photo-preview').getAttribute('src');

test('stickers can move, swap and undo without covering the child or changing a saved print',async({page})=>{
  await page.goto('/');
  await page.locator('#size-button').tap();
  await page.locator('#photo-shortcut:enabled').tap();
  await page.locator('#download-button:enabled').waitFor();
  const original=await print(page);
  await page.locator('#photo-canvas').evaluate(canvas=>{
    window.figure=canvas.getContext('2d').getImageData(188,44,344,845).data;
  });
  await tap(page,'贴纸');
  await tap(page,'牡丹');
  const first=await print(page);
  expect(first!==original).toBe(true);
  await tap(page,'小兔');
  const pair=await print(page);
  const photo=page.locator('#photo-preview');
  await photo.tap({position:{x:20,y:40}});
  expect(await print(page)!==pair).toBe(true);
  await page.locator('#sticker-undo').tap();
  expect(await print(page)===pair).toBe(true);
  await tap(page,'小兔');
  expect(await print(page)===first).toBe(true);
  await tap(page,'牡丹');
  expect(await print(page)===original).toBe(true);

  for(const name of ['小兔','蝴蝶','牡丹'])await tap(page,name);
  const untouched=await page.locator('#photo-canvas').evaluate(canvas=>
    canvas.getContext('2d').getImageData(188,44,344,845).data.every((v,i)=>v===window.figure[i]));
  expect(untouched).toBe(true);
  await tap(page,'相框');await tap(page,'竹燕');
  const decorated=await print(page);
  const thumb=await page.locator('#photo-canvas').evaluate(canvas=>{
    const small=document.createElement('canvas');small.width=180;small.height=260;
    small.getContext('2d').drawImage(canvas,0,0,180,260);
    return small.toDataURL('image/jpeg',.75);
  });
  await tap(page,'放进相册');await expect(page.locator('#album-count')).toHaveText('1');
  await page.setViewportSize({width:568,height:320});
  await tap(page,'贴纸');await tap(page,'蝴蝶');
  await expect(page.locator('#save-album-button')).toBeEnabled();
  await page.locator('#sticker-undo').tap();
  await expect(page.locator('#save-album-button')).toBeDisabled();
  const download=page.waitForEvent('download');
  await tap(page,'保存图片');
  const file=await fs.readFile(await (await download).path());
  expect(file.equals(Buffer.from(decorated.split(',')[1],'base64'))).toBe(true);
  await tap(page,'继续换装');await page.locator('#photo-shortcut').tap();
  await page.locator('#download-button:enabled').waitFor();
  expect(await print(page)===original).toBe(true);
  await tap(page,'继续换装');await page.locator('#album-button').tap();
  expect(await page.locator('.album-card img').getAttribute('src')===thumb).toBe(true);
});
