const {test, expect} = require('@playwright/test');

test.use({hasTouch:true});

async function visit(page, entry='') {
  await page.route('**/test-bedroom', route=>route.fulfill({contentType:'text/html',body:`
    <meta name="viewport" content="width=device-width,initial-scale=1"><style>
    *{box-sizing:border-box}body{margin:0}header{height:56px}iframe{display:block;width:100%;height:calc(100dvh - 56px);border:0}
    </style><header>家庭衣柜</header><iframe title="衣柜"></iframe>`}));
  await page.goto('/test-bedroom');
  await page.evaluate(fragment=>{
    const frame=document.querySelector('iframe');
    window.addEventListener('message',event=>{
      if(event.source===frame.contentWindow && event.origin===location.origin)window.received=event.data;
    });
    frame.onload=()=>frame.contentWindow.postMessage({type:'tutu:open-wardrobe',controls:'parent'},location.origin);
    if(fragment==='legacy'){
      window.oldPortrait=document.createElement('canvas').toDataURL('image/webp');
      fragment='#portrait='+encodeURIComponent(window.oldPortrait);
    }
    frame.src='/?tutu=wardrobe'+fragment;
  },entry);
  await page.waitForFunction(()=>window.received?.type==='tutu:visit-ready');
  const frame=page.frames().find(f=>f.parentFrame()===page.mainFrame());
  await expect(frame.locator('#scene')).toHaveAttribute('data-ready','true');
  return frame;
}

// Locator.click() and tap() normally scroll off-screen targets into view.
async function touch(page,frame,selector) {
  const button=frame.locator(selector).first();
  await expect(button).toBeEnabled();
  const point=await button.evaluate(el=>{
    const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
    return {x,y,width:r.width,height:r.height,hit:document.elementFromPoint(x,y)?.tagName,reachable:r.left>=-0.5 && r.top>=-0.5 && r.right<=innerWidth+0.5 && r.bottom<=innerHeight+0.5 &&
      r.width>=44 && r.height>=44 && el.contains(document.elementFromPoint(x,y))};
  });
  expect(point.reachable,selector+' '+JSON.stringify(point)).toBe(true);
  const box=await page.locator('iframe').boundingBox();
  await page.touchscreen.tap(box.x+point.x,box.y+point.y);
}

async function fits(frame) {
  const overflow=await frame.evaluate(()=>{
    const doc=document.scrollingElement,sheet=document.querySelector('#closet-sheet[open]');
    return [scrollX,scrollY,doc.scrollWidth-doc.clientWidth,doc.scrollHeight-doc.clientHeight,
      sheet?sheet.scrollHeight-sheet.clientHeight:0,sheet?sheet.scrollTop:0];
  });
  for(const pixels of overflow)expect(Math.abs(pixels)).toBeLessThanOrEqual(1);
}

for(const [width,height] of [[320,568],[568,320],[844,390],[1024,768]]) {
  test('all fitting controls are within tapping distance at '+width+'×'+height,async({page})=>{
    await page.setViewportSize({width,height});
    const frame=await visit(page);
    const tap=selector=>touch(page,frame,selector);
    await fits(frame);
    const allLabelsFit=await frame.locator('.closet-toolbar button').evaluateAll(buttons=>buttons.every(button=>{
      const bounds=button.getBoundingClientRect();
      return [...button.childNodes].every(node=>{
        const range=document.createRange();
        range.selectNodeContents(node);
        const r=range.getBoundingClientRect();
        return r.top>=bounds.top && r.bottom<=bounds.bottom;
      });
    }));
    expect(allLabelsFit).toBe(true);
    await tap('[data-closet-kind=shoes]');
    await tap('#item-grid [aria-pressed=false]');
    await tap('#closet-colors');
    await fits(frame);
    const lastColor=await frame.locator('#color-swatches button:last-child').getAttribute('data-color');
    await tap('#color-swatches button:last-child');
    await expect(frame.locator('#closet-sheet')).toBeHidden();
    await tap('#closet-categories');
    await fits(frame);
    await tap('#tab-headwear');
    await tap('#item-grid [data-item]:not([data-item="0"])');
    await tap('#closet-more');
    await fits(frame);
    await tap('#photo-button');
    await expect(frame.locator('#photo-dialog')).toBeVisible();
    await frame.locator('#photo-dialog [data-close="photo-dialog"]').first().click();
    await tap('#closet-more');
    await tap('#closet-back');
    await fits(frame);
    await tap('#neighborhood-button');
    await page.waitForFunction(()=>window.received?.type==='tutu:wear-outfit');
    const result=await page.evaluate(()=>window.received);
    expect(result.look.colors.shoes).toBe(Number(lastColor));
    expect(result.look.headwear).toBeGreaterThan(0);
    expect(result.stay).toBe(false);
  });
}

test('every dress is reachable by turning pages and the chosen dress survives resizing',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  const frame=await visit(page);
  const tap=selector=>touch(page,frame,selector);
  while(await frame.locator('#previous-page').isEnabled())await tap('#previous-page');
  const ordered=await frame.evaluate(()=>PrincessData.orderedIndices('dress',null));
  const seen=[];
  for(let i=0;i<Math.ceil(ordered.length/3);i++){
    seen.push(...await frame.locator('#item-grid [data-item]').evaluateAll(rows=>rows.map(b=>Number(b.dataset.item))));
    if(i+1<Math.ceil(ordered.length/3))await tap('#next-page');
  }
  expect(seen).toEqual(ordered);
  await expect(frame.locator('#next-page')).toBeDisabled();
  const last=ordered.at(-1);
  await tap('[data-item="'+last+'"]');
  for(const size of [{width:844,height:390},{width:1024,height:768},{width:390,height:844}]){
    await page.setViewportSize(size);
    await expect(frame.locator('[data-item="'+last+'"]')).toHaveAttribute('aria-pressed','true');
    await fits(frame);
  }
  await page.evaluate(()=>document.querySelector('iframe').contentWindow.postMessage({type:'tutu:wear-here'},location.origin));
  await page.waitForFunction(()=>window.received?.type==='tutu:wear-outfit');
  expect(await page.evaluate(()=>[received.look.dress,received.stay])).toEqual([last,true]);
});

test('browsing an imported portrait without trying on a garment preserves it',async({page})=>{
  await page.setViewportSize({width:360,height:640});
  const frame=await visit(page,'legacy');
  await touch(page,frame,'[data-closet-kind=hair]');
  await touch(page,frame,'#next-page');
  await touch(page,frame,'#neighborhood-button');
  await page.waitForFunction(()=>window.received?.type==='tutu:wear-outfit');
  expect(await page.evaluate(()=>received.portrait===oldPortrait && received.look===null)).toBe(true);
});
