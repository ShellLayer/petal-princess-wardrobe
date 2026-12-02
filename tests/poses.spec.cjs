const {test,expect}=require('@playwright/test');

test('old gestures and album outfits reopen with the original figure and keep all wardrobe choices',async({page})=>{
  await page.setViewportSize({width:320,height:660});
  const selected={dress:54,hair:37,shoes:43,accessory:48,scene:24,mask:30,headwear:49,wings:37,makeup:6,colors:{shoes:2,headwear:3}};
  await page.addInitScript(look=>{
    if(localStorage.getItem('petal-princess-look-v1'))return;
    const canvas=document.createElement('canvas');canvas.width=8;canvas.height=8;
    const originalThumb=canvas.toDataURL('image/jpeg');
    localStorage.setItem('petal-princess-edition','3');
    localStorage.setItem('petal-princess-look-v1',JSON.stringify({...look,pose:'sleeves'}));
    localStorage.setItem('petal-princess-album-v1',JSON.stringify([{id:'old',thumb:originalThumb,look:{...look,pose:'bow',accessory:39}}]));
  },selected);
  await page.goto('/');
  const doll=page.locator('#character .rig-art');
  await expect(doll).toHaveAttribute('data-pose','stand');
  await expect(page.getByRole('button',{name:'摆动作',exact:true})).toHaveCount(0);
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('petal-princess-look-v1')));
  expect(await saved()).toMatchObject(selected);expect((await saved()).pose).toBeUndefined();
  await page.locator('#album-button').click();
  const oldPhoto=page.locator('.album-card img');
  await expect.poll(()=>oldPhoto.evaluate(img=>img.naturalWidth)).toBe(180);
  await expect.poll(()=>oldPhoto.evaluate(img=>img.src!==JSON.parse(localStorage.getItem('petal-princess-album-v1'))[0].thumb)).toBe(true);
  await oldPhoto.click();await expect(doll.locator('#accessory-layer')).toHaveAttribute('data-action',/竹笛/);
  const worn=await saved();expect(worn).toMatchObject({...selected,accessory:39});
  await page.locator('#photo-button').click();await page.locator('#save-album-button').click();
  await expect(page.locator('#album-count')).toHaveText('2');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('petal-princess-album-v1'))[0].originalFigure)).toBe(true);
  await page.getByRole('button',{name:'继续换装',exact:true}).click();
  await page.locator('#clear-look-button').click();
  await page.locator('#album-button').click();await page.locator('.album-card').first().click();
  expect(await saved()).toEqual(worn);
  await page.reload();await expect(doll).toHaveAttribute('data-pose','stand');
  expect(await saved()).toEqual(worn);
});

test('every costume uses its original painted arms and ignores stored and intermediate poses',async({page})=>{
  test.setTimeout(90000);
  await page.goto('/');
  const result=await page.evaluate(async()=>{
    const D=PrincessData,R=PrincessRenderer;
    const canvas=document.createElement('canvas');canvas.width=362;canvas.height=724;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    async function upperBody(url){
      ctx.clearRect(0,0,362,724);ctx.drawImage(await R.loadImage(url),0,0);
      return ctx.getImageData(0,230,362,330).data;
    }
    const errors=[],poses=['stand','bow','sleeves','step','kite','turn'];
    for(let dress=-1;dress<D.dress.length;dress++){
      const look={...D.defaultLook,dress,accessory:[39,25,37,34,6,29][(dress+1)%6]};
      const src=await R.forPhoto(look),xml=R.render(look,src);
      if(poses.some(p=>R.render({...look,pose:p,_poseFrom:'bow',_poseT:.4},src)!==xml))errors.push([dress,'legacy gesture']);
      const doc=new DOMParser().parseFromString(xml,'image/svg+xml'),sprite=doc.getElementById('princess-sprite');
      const layer='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 362 724"><defs>'+(doc.getElementById('cloth-hem')?.outerHTML||'')+'</defs>'+sprite.outerHTML+'</svg>';
      const original=await upperBody(src.garment),actual=await upperBody('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(layer));
      if(actual.some((v,i)=>v!==original[i]))errors.push([dress,'changed shoulder, arm, sleeve or hand pixels']);
      const fingers=doc.querySelector('#holding-hand-layer image');
      if(doc.getElementById('supporting-hand-layer')||(fingers&&(fingers.getAttribute('href')!==src.garment||fingers.closest('[transform]'))))errors.push([dress,'additional or moved hand']);
    }
    return {checked:D.dress.length+1,errors};
  });
  expect(result.checked).toBe(58);expect(result.errors).toEqual([]);
});
