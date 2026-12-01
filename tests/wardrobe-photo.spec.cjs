const {test,expect}=require('@playwright/test');
const path=require('node:path');
const {pathToFileURL}=require('node:url');

test('a saved dyed outfit carries its shoes, headdress, mask, shawl and prop into photographs and the garden offline',async({page,context})=>{
  const outfit={dress:54,hair:37,shoes:43,headwear:48,mask:30,wings:37,accessory:49,scene:24,makeup:22};
  const colors={dress:0,hair:0,shoes:2,headwear:3,mask:2,wings:2,accessory:2,makeup:0};
  await context.setOffline(true);
  const remote=[];
  page.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url());});
  await page.addInitScript(look=>{
    localStorage.setItem('petal-princess-edition','3');
    localStorage.setItem('petal-princess-look-v1',JSON.stringify(look));
  },{...outfit,colors});
  await page.goto(pathToFileURL(path.resolve(__dirname,'../花间小公主.html')).href);
  await expect(page.locator('#scene')).toHaveAttribute('data-ready','true');
  const layers=['shoes-layer','headwear-layer','mask-layer','shawl-front-layer','accessory-layer'];
  for(const layer of layers){
    await expect(page.locator('#character #'+layer+' image').first()).toBeAttached();
  }
  await page.locator('#photo-button').click();
  await expect(page.locator('#download-button')).toBeEnabled();
  await page.getByRole('button',{name:'放进相册',exact:true}).click();
  await expect(page.locator('#album-count')).toHaveText('1');
  await page.getByRole('button',{name:'继续换装',exact:true}).click();
  await page.locator('#random-button').click();
  await page.locator('#album-button').click();
  await page.locator('.album-card').click();
  const restored=await page.evaluate(()=>JSON.parse(localStorage.getItem('petal-princess-look-v1')));
  expect(restored).toMatchObject({...outfit,colors});
  await page.locator('#outing-button').click();
  await expect(page.locator('#outing-field')).toHaveAttribute('data-ready','true');
  const embedded=await page.locator('#outing-princess').evaluate(img=>img.complete&&img.naturalWidth>0);
  expect(embedded).toBe(true);
  expect(remote).toEqual([]);
});
