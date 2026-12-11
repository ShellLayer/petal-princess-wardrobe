const {test,expect}=require('@playwright/test');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const offline=pathToFileURL(path.resolve(__dirname,'..','花间小公主.html')).href;
const tap=(page,name)=>page.getByRole('button',{name,exact:true}).tap();
const ready=page=>page.locator('#photo-button:enabled').waitFor();
const look=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('petal-princess-look-v1')));
test.use({hasTouch:true,isMobile:true,viewport:{width:375,height:667}});

test('all illustrated invitations can be matched without overwriting the outfit until confirmation',async({page,context})=>{
  test.setTimeout(70000);
  await context.setOffline(true);
  await page.goto(offline);await ready(page);
  const entries=await page.evaluate(()=>PrincessData.invitations.map(item=>({
    name:item.name,look:item.look,
    items:['dress','headwear','accessory'].map(k=>PrincessData[k][item.look[k]].name)
  })));
  expect(entries).toHaveLength(14);
  for(const entry of entries){
    const before=await look(page);
    await tap(page,'我来搭');
    const cards=page.locator('#invitation-grid button');
    await expect(cards).toHaveCount(entries.length);
    const first=await cards.first().boundingBox(),last=await cards.last().boundingBox();
    expect(last.y).toBeGreaterThan(first.y+first.height);
    await tap(page,'搭'+entry.name);
    const game=page.locator('#match-game');
    const portrait=game.locator('.book-illustration > img');
    await expect.poll(()=>portrait.evaluate(img=>img.naturalHeight)).toBe(576);
    for(const name of entry.items){
      const right=game.getByRole('button',{name,exact:true});
      await game.locator('.match-options button:not([aria-label="'+name+'"])').first().tap();
      await expect(right).toHaveClass(/match-hint/);
      await right.tap();
    }
    expect(await look(page)).toEqual(before);
    await tap(page,'穿上这套');await ready(page);
    expect(await look(page)).toMatchObject(entry.look);
  }
});

test('the six favourite outfits preserve colours, require confirmation at capacity and do not use photo slots',async({page})=>{
  await page.goto('/');await ready(page);
  await page.locator('#color-swatches [data-color="3"]').tap();await ready(page);
  const first=await look(page);
  const rack=page.locator('.rack-pictures button');
  for(let n=1;n<=6;n++){
    await tap(page,'心爱搭配');await tap(page,'收好这套');
    await expect(rack).toHaveCount(n);
    await expect(page.locator('.rack-actions .book-primary')).toBeDisabled();
    await tap(page,'回到衣橱');
    await page.locator('#color-swatches [data-color="'+(n+3)+'"]').tap();await ready(page);
  }
  await tap(page,'心爱搭配');await tap(page,'收好这套');await rack.last().tap();
  await tap(page,'返回');await rack.last().tap();await ready(page);
  expect(await look(page)).toEqual(first);
  await page.locator('#undo-button').tap();await ready(page);
  const last=await look(page);
  await tap(page,'心爱搭配');await tap(page,'收好这套');
  await rack.last().tap();await tap(page,'确认换掉');
  await expect(page.getByRole('button',{name:'已收好',exact:true})).toBeDisabled();
  await page.reload();await ready(page);
  await page.locator('#random-button').tap();await ready(page);
  await tap(page,'心爱搭配');await expect(rack).toHaveCount(6);await rack.first().tap();await ready(page);
  expect(await look(page)).toEqual(last);
  await expect(page.locator('#album-count')).toHaveText('0');
});
