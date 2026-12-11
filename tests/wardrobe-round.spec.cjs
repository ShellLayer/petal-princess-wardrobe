const {test,expect}=require('@playwright/test');

test.use({hasTouch:true,isMobile:true,viewport:{width:375,height:667}});

async function checkFittingRoom(page) {
  const positions=await page.evaluate(()=>{
    const box=selector=>document.querySelector(selector).getBoundingClientRect();
    const stage=box('#scene'),card=box('#item-grid button');
    const target=document.elementFromPoint(card.left+card.width/2,card.top+12);
    return {
      figureVisible:stage.top>=0&&stage.bottom<=innerHeight,
      cardVisible:card.top>=0&&card.bottom<=innerHeight&&!!target?.closest('#item-grid button'),
      separated:stage.bottom<=card.top||stage.right<=card.left,
      noOverflow:document.documentElement.scrollWidth===innerWidth
    };
  });
  expect(positions).toEqual({figureVisible:true,cardVisible:true,separated:true,noOverflow:true});
}

test('the phone shortcut and arrows keep clothing choices beside the preview, including after rotating',async({page})=>{
  await page.goto('/');
  await page.locator('#photo-button:enabled').waitFor();
  await page.locator('#size-button').tap();
  await page.locator('#choose-clothes').tap();
  await checkFittingRoom(page);
  const number=()=>page.locator('#page-status').evaluate(el=>parseInt(el.textContent,10));
  const start=await number();
  await page.locator('#next-page').tap();
  await expect.poll(number).toBe(start+1);
  await checkFittingRoom(page);
  await page.locator('#previous-page').tap();
  await expect.poll(number).toBe(start);
  await page.setViewportSize({width:844,height:390});
  await page.locator('#tab-shoes').tap();
  await expect(page.locator('#tab-shoes')).toHaveAttribute('aria-selected','true');
  await checkFittingRoom(page);
});

test('a horizontal swipe turns exactly one page without putting on either garment',async({page,browserName})=>{
  test.skip(browserName!=='chromium','The touchscreen gesture uses Chromium CDP.');
  await page.goto('/');
  await page.locator('#photo-button:enabled').waitFor();
  await page.locator('#choose-clothes').tap();
  const worn=await page.locator('#character').getAttribute('aria-label');
  const number=()=>page.locator('#page-status').evaluate(el=>parseInt(el.textContent,10));
  const start=await number();
  const session=await page.context().newCDPSession(page);
  const card=await page.locator('#item-grid button').first().boundingBox();
  const y=card.y+card.height/2;
  for(const offset of [120,100,80,60,40,20]){
    await session.send('Input.dispatchTouchEvent',{
      type:offset===120?'touchStart':'touchMove',touchPoints:[{x:card.x+offset,y}]
    });
  }
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await session.detach();
  await expect.poll(number).toBe(start+1);
  await expect(page.locator('#character')).toHaveAttribute('aria-label',worn);
  await checkFittingRoom(page);
});

test('makeup swatches follow the hairstyle without stretching or displacing the tapped card',async({page})=>{
  await page.setViewportSize({width:768,height:1024});
  await page.goto('/');
  await page.locator('#size-button').tap();
  await expect(page.locator('#choose-clothes')).toBeHidden();
  await page.locator('#tab-hair').tap();
  const hair=page.locator('#item-grid button[aria-pressed=false]').first();
  const index=await hair.getAttribute('data-item');
  await hair.tap();
  await page.locator('#tab-makeup').tap();
  const thumb=page.locator('.makeup-thumbnail').nth(1);
  const src=await page.evaluate(i=>PrincessRenderer.files.hair[i],index);
  await expect(thumb.locator('img')).toHaveAttribute('src',src);
  const before=await thumb.boundingBox();
  expect(Math.abs(before.width-before.height)).toBeLessThan(1);
  await thumb.locator('..').tap();
  await expect(page.locator('#color-picker')).toBeVisible();
  expect(Math.abs((await thumb.boundingBox()).y-before.y)).toBeLessThan(2);
});
