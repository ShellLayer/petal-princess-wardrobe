const {test,expect}=require('@playwright/test');

test('a child can see all six dressed poses, wear one, undo, clear and return to an album photograph',async({page})=>{
  await page.setViewportSize({width:320,height:660});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>{
    if(localStorage.getItem('petal-princess-look-v1'))return;
    localStorage.setItem('petal-princess-edition','3');
    localStorage.setItem('petal-princess-look-v1',JSON.stringify({dress:54,hair:37,shoes:43,accessory:48,scene:24,mask:30,headwear:49,wings:37,makeup:6,colors:{shoes:2,headwear:3}}));
  });
  await page.goto('/');
  const doll=page.locator('#character .rig-art');
  await expect(doll).toHaveAttribute('data-pose','stand');
  const open=()=>page.getByRole('button',{name:'摆动作',exact:true}).click();
  await open();
  const cards=page.locator('#pose-options button');
  await expect(cards).toHaveCount(6);
  await expect.poll(()=>cards.evaluateAll(nodes=>nodes.every(b=>{
    const img=b.querySelector('img'),r=b.getBoundingClientRect();
    return img.complete&&img.naturalWidth>0&&r.width>=44&&r.height>=44&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  }))).toBe(true);
  await page.getByRole('button',{name:'舒袖',exact:true}).click();
  await expect(doll).toHaveAttribute('data-pose','sleeves');
  await page.getByRole('button',{name:'撤销上一次搭配',exact:true}).click();
  await expect(doll).toHaveAttribute('data-pose','stand');
  await open();await page.getByRole('button',{name:'行礼',exact:true}).click();
  await expect(doll).toHaveAttribute('data-pose','bow');
  await page.reload();
  await expect(doll).toHaveAttribute('data-pose','bow');
  await page.locator('#photo-button').click();
  await page.getByRole('button',{name:'放进相册',exact:true}).click();
  await expect(page.locator('#album-count')).toHaveText('1');
  await page.getByRole('button',{name:'继续换装',exact:true}).click();
  await page.locator('#clear-look-button').click();
  await expect(doll).toHaveAttribute('data-pose','stand');
  await page.locator('#album-button').click();await page.locator('.album-card').click();
  await expect(doll).toHaveAttribute('data-pose','bow');
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('petal-princess-look-v1')));
  expect(saved).toMatchObject({pose:'bow',dress:54,accessory:48,mask:30,wings:37,colors:{shoes:2,headwear:3}});
});

test('every gesture leaves a painted hand at the line anchor and keeps different hems and props inside the portrait',async({page})=>{
  test.setTimeout(90000);
  await page.goto('/');
  const report=await page.evaluate(async()=>{
    const D=PrincessData,R=PrincessRenderer,P=PrincessPoses;
    const c=document.createElement('canvas');c.width=362;c.height=724;
    const ctx=c.getContext('2d',{willReadFrequently:true}),fail=[],sets=[];
    // Include a short tunic and trousers, a full skirt, trailing sleeves and the newest outerwear.
    for(const dress of [-1,0,10,35,54,56]){
      const centres=[];
      for(const {id} of P.moves){
        const look={...D.defaultLook,dress,shoes:43,headwear:49,hair:37,mask:30,wings:0,accessory:0,pose:id};
        const img=await R.loadImage(await R.poseImage(look,id));
        ctx.clearRect(0,0,362,724);ctx.drawImage(img,0,0);
        const data=ctx.getImageData(0,0,362,724).data;
        for(const side of ['left','right']){
          const {x,y}=R.poseHand(look,id,side);
          if(side==='left')centres.push([x,y]);
          let skin=0;
          for(let j=-5;j<=5;j++)for(let i=-5;i<=5;i++){
            const p=4*((Math.round(y)+j)*362+Math.round(x)+i);
            if(data[p+3]>160&&data[p]>125&&data[p]>data[p+1]+12&&data[p+1]>data[p+2]+6)skin++;
          }
          if(skin<30)fail.push([dress,id,side,'hand',skin]);
        }
        const dressed={...look,accessory:id==='kite'?34:48,wings:37};
        const full=await R.loadImage(await R.poseImage(dressed,id));
        ctx.clearRect(0,0,362,724);ctx.drawImage(full,0,0);
        const edge=ctx.getImageData(0,0,362,724).data;
        let trim=0;
        for(let y=0;y<724;y++)if(edge[4*y*362+3]>32||edge[4*(y*362+361)+3]>32)trim++;
        if(trim)fail.push([dress,id,'clipped',trim]);
      }
      const rise=centres[0][1]-Math.min(...centres.map(p=>p[1]));
      const reach=Math.max(...centres.map(p=>p[0]))-Math.min(...centres.map(p=>p[0]));
      sets.push([dress,rise,reach]);
    }
    return {fail,sets};
  });
  expect(report.fail).toEqual([]);
  for(const [,rise,reach] of report.sets){expect(rise).toBeGreaterThan(70);expect(reach).toBeGreaterThan(65);}
});
