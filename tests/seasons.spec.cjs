const {test,expect}=require('@playwright/test');

const saved=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('petal-princess-look-v1')));
const ready=page=>expect(page.locator('#photo-button')).toBeEnabled();
const places=[
  ['rain',7,14,34],['sun',4,52,55,6,8,31,42],['fruit',22,54,57,21,41],
  ['night',9,53,56,32,51,12],['breeze',15,27,35],['snow',10,15,17,29,14]
];

test('季节小任务用图片提示两种答案，试色后只穿上最后一套，撤销还原',async({page})=>{
  await page.setViewportSize({width:375,height:667});
  await page.goto('/');
  await ready(page);
  const before=await saved(page);
  const panel=page.locator('#season-choices');
  for(const [place,scene,...answers] of places){
    await page.click('#season-button');
    await page.click('#season-places [data-place='+place+']');
    const ids=await panel.locator('[data-piece]').evaluateAll(items=>items.map(b=>Number(b.dataset.piece)));
    const good=ids.filter(i=>answers.includes(i));
    expect(new Set(good).size).toBe(2);
    expect(ids).toHaveLength(3);
    const piece=i=>panel.locator('[data-piece="'+i+'"]');
    await piece(ids.find(i=>!answers.includes(i))).click();
    await expect(panel.locator('.suggested')).toHaveCount(2);
    for(const id of good)await expect(piece(id)).toHaveClass(/suggested/);
    await piece(good[0]).click();
    await expect(panel.locator('[data-dress]')).toHaveCount(3);
    await page.click('#season-back');
    await piece(good[1]).click();
    const dress=panel.locator('[data-dress]').last();
    const picked=Number(await dress.getAttribute('data-dress'));
    await dress.click();
    await panel.locator('[data-palette=grape]').click();
    await panel.locator('[data-palette=original]').click();
    await panel.locator('[data-palette=blossom]').click();
    await expect(page.locator('#season-wear')).toBeEnabled();
    expect(await saved(page)).toEqual(before);
    await page.click('#season-wear');
    await ready(page);
    const kind=place==='snow'?'wings':'accessory';
    expect(await saved(page)).toMatchObject({scene,dress:picked,[kind]:good[1],colors:{dress:9,shoes:9,[kind]:3}});
    await page.click('#undo-button');
    await ready(page);
    expect(await saved(page)).toEqual(before);
  }
});

test('关闭四季搭自动语音后仍能点喇叭重听原题，退出试搭保留基础衣和赤足',async({page})=>{
  await page.addInitScript(()=>{
    localStorage.setItem('petal-princess-settings-v1',JSON.stringify({seasonVoice:false}));
    window.clips=[];
    HTMLMediaElement.prototype.play=function(){window.clips.push(this.src);return Promise.resolve();};
  });
  await page.goto('/');
  await ready(page);
  await page.click('#remove-clothing');
  await page.click('#tab-shoes');
  await page.click('#remove-clothing');
  await ready(page);
  const before=await saved(page);
  expect(before).toMatchObject({dress:-1,shoes:-1});
  await page.click('#season-button');
  await page.click('#season-places [data-place=rain]');
  await page.click('[data-piece]:not([data-piece="14"]):not([data-piece="34"])');
  expect(await page.evaluate(()=>window.clips)).toEqual([]);
  await page.click('#season-hear');
  await expect.poll(()=>page.evaluate(()=>{
    const i=PrincessVoiceCatalog.entries.findIndex(e=>e.key==='season-rain');
    return window.clips[0]===new URL(PrincessRenderer.files.guideAudio[i],document.baseURI).href;
  })).toBe(true);
  await page.click('[data-piece="14"]');
  await page.locator('#season-choices [data-dress]').first().click();
  await page.click('[data-palette=sky]');
  await page.click('[data-close=season-dialog]');
  await expect(page.locator('#season-dialog')).toBeHidden();
  expect(await saved(page)).toEqual(before);
});

test('锁住的衣裳和染色不参与惊喜搭配，小物可再点取下并撤销',async({page})=>{
  await page.goto('/');
  await ready(page);
  await page.click('#color-swatches [data-color="9"]');
  await page.click('#keep-piece');
  const before=await saved(page);
  for(let i=0;i<3;i++){
    await page.click('#random-button');
    await ready(page);
    expect(await saved(page)).toMatchObject({dress:before.dress,colors:{dress:9}});
  }
  await page.click('#tab-accessory');
  const item=page.locator('#item-grid [data-item]:not([data-item="0"]):not([aria-pressed=true])').first();
  const id=Number(await item.getAttribute('data-item'));
  await item.click();
  await page.click('#item-grid [data-item="'+id+'"]');
  expect((await saved(page)).accessory).toBe(0);
  await page.click('#undo-button');
  expect((await saved(page)).accessory).toBe(id);
  await page.click('#tab-dress');
  await expect(page.locator('#keep-piece')).toHaveAttribute('aria-pressed','true');
  await page.click('#keep-piece');
  await page.click('#random-button');
  expect((await saved(page)).dress).not.toBe(before.dress);
});
