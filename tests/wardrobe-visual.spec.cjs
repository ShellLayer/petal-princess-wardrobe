const {test,expect}=require('@playwright/test');

test('the standalone first view keeps the full stage, tool buttons and single-line page number',async({page})=>{
  await page.goto('/');
  await page.locator('#photo-shortcut:enabled').waitFor();
  for(const [width,height] of [[320,568],[568,320],[768,1024],[1024,768],[1366,768]]){
    await page.setViewportSize({width,height});
    for(const large of [false,true]){
      const size=page.locator('#size-button');
      if(await size.getAttribute('aria-pressed')!==String(large))await size.click();
      const layout=await page.evaluate(async()=>{
        window.scrollTo(0,0);
        await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
        const box=selector=>document.querySelector(selector).getBoundingClientRect();
        const tools=document.querySelectorAll('.site-header button,.welcome button,.scene button');
        const blocked=[...tools].filter(button=>{
          const r=button.getBoundingClientRect();
          return r.width>0&&(r.bottom>innerHeight+1||r.right>innerWidth+1||r.left<0||r.top<0||
            !button.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)));
        }).map(button=>button.id);
        return {
          blocked,stageFits:box('#scene').bottom<=innerHeight+1,
          pageFits:box('#page-status').height<28,
          overflow:document.documentElement.scrollWidth-innerWidth
        };
      });
      expect(layout,[width,height,large].join(' / ')).toEqual({blocked:[],stageFits:true,pageFits:true,overflow:0});
    }
  }
});
