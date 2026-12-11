// Render the same layered figures as the fitting room. Cards load only these small previews.
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const {launchOptions} = require('../playwright.config.cjs').use;

async function main(){
  const root=path.resolve(__dirname,'..');
  const browser=await chromium.launch(launchOptions);
  try{
    const page=await browser.newPage();
    await page.goto(process.argv[2]||'http://127.0.0.1:4173/');
    await page.locator('#photo-button:enabled').waitFor();
    const catalog=await page.evaluate(()=>PrincessData.invitations);
    const dir=path.join(root,'assets','v4.19','invitations');
    fs.mkdirSync(dir,{recursive:true});
    const previews=[];
    for(const {look} of catalog){
      const data=await page.evaluate(async outfit=>{
        const renderer=PrincessRenderer;
        const img=await renderer.loadImage(await renderer.poseImage(outfit));
        const canvas=document.createElement('canvas');
        canvas.height=576;
        canvas.width=Math.round(img.naturalWidth*canvas.height/img.naturalHeight);
        const ctx=canvas.getContext('2d');
        ctx.imageSmoothingQuality='high';
        ctx.drawImage(img,0,0,canvas.width,canvas.height);
        return canvas.toDataURL('image/webp',.9).split(',')[1];
      },look);
      const file=path.join(dir,'look-'+previews.length+'.webp');
      fs.writeFileSync(file,Buffer.from(data,'base64'));
      previews.push(path.relative(root,file).split(path.sep).join('/'));
    }
    const manifest=JSON.parse(fs.readFileSync(path.join(root,'asset-manifest.json'),'utf8'));
    manifest.invitationLooks=previews;
    fs.writeFileSync(path.join(root,'asset-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
    fs.writeFileSync(path.join(root,'assets.js'),'window.PrincessAssetFiles = '+JSON.stringify(manifest)+';\n');
    console.log('Rendered',previews.length,'invitation outfits.');
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
