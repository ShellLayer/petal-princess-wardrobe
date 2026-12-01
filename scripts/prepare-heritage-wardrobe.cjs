/* Register the illustrated wardrobe on the same eyes, wrists and ankle line as the original doll. */
const fs=require('node:fs');
const path=require('node:path');
const sharp=require('sharp');
const {registeredPortrait}=require('./prepare-v4-assets.cjs');
const {writeHeadMask,regions,skinHue,expand}=require('./prepare-fitting-assets.cjs');
const root=path.resolve(__dirname,'..');
const folder='assets/v4.11/wardrobe';
const filename=name=>folder+'/'+name;
const W=362,H=724,raw={width:W,height:H,channels:4};
const bitmap=pixels=>sharp(pixels,{raw});
const manifest=JSON.parse(fs.readFileSync(path.join(root,'asset-manifest.json'),'utf8'));
const media={hair:[],hairstyles:[],headMasks:[],garments:[],dresses:[],garmentMasks:[],handMasks:[]};
const options={quality:90,alphaQuality:100,effort:6};
const readRGBA=file=>sharp(path.join(root,file)).ensureAlpha().raw().toBuffer();
const save=(image,file,settings=options)=>image.webp(settings).toFile(path.join(root,file));

async function heads(){
  for(let i=0;i<6;i++){
    const {portrait}=await registeredPortrait(filename('heads-original.png'),i);
    // A long braid in the row above can leave a detached tip at the edge of a cell.
    const islands=regions(p=>portrait[p*4+3]>4).sort((a,b)=>b.length-a.length);
    const top=islands[0].reduce((first,p)=>Math.min(first,p/W|0),H);
    for(const island of islands.slice(1)){
      if(island.every(p=>(p/W|0)<top))for(const p of island)portrait[p*4+3]=0;
    }
    const head=filename('head-'+i+'.webp'),thumb=filename('hair-thumb-'+i+'.webp'),mask=filename('hair-weight-'+i+'.webp');
    await save(bitmap(portrait),head);
    const upper=await bitmap(portrait).extract({left:28,top:0,width:306,height:302}).png().toBuffer();
    await save(sharp(upper).trim({threshold:8}).resize({width:190,height:188,fit:'inside'}),thumb);
    await writeHeadMask(head,mask);
    media.hair.push(head);media.hairstyles.push(thumb);media.headMasks.push(mask);
  }
}

// Local pixel coordinates in each cell of the original 2×2 garment sheet.
// Each pair of palms maps to its two original painted hands. Collar and hem set the two vertical scales.
const garments=[
  {original:8,palms:[71,472,330],target:[49,308,403],collar:33,hem:698},
  {original:38,palms:[76,481,332],target:[49,308,402],collar:33,hem:700},
  {original:22,palms:[71,477,333],target:[48,315,402],collar:32,hem:696},
  {original:28,palms:[75,485,334],target:[49,313,402],collar:33,hem:695}
];
async function registerGarment(atlas,i,fit){
  const {width,height}=await sharp(atlas).metadata();
  const column=i%2,row=Math.floor(i/2),left=Math.round(width*column/2),top=Math.round(height*row/2);
  const crop={left,top,width:Math.round(width*(column+1)/2)-left,height:Math.round(height*(row+1)/2)-top};
  const source=await sharp(atlas).extract(crop).png().toBuffer();
  const [sourceLeft,sourceRight,palmY]=fit.palms,[targetLeft,targetRight,targetY]=fit.target;
  const sx=(targetRight-targetLeft)/(sourceRight-sourceLeft),tx=targetLeft-sourceLeft*sx;
  const image=`<image href="data:image/png;base64,${source.toString('base64')}" width="${crop.width}" height="${crop.height}"/>`;
  const section=(id,topY,endY,targetTop,targetEnd)=>{
    const sy=(targetEnd-targetTop)/(endY-topY),ty=targetTop-topY*sy;
    return `<defs><clipPath id="${id}"><rect x="0" y="${targetTop}" width="${W}" height="${targetEnd-targetTop}"/></clipPath></defs><g clip-path="url(#${id})"><g transform="matrix(${sx} 0 0 ${sy} ${tx} ${ty})">${image}</g></g>`;
  };
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${section('upper',fit.collar,palmY,214,targetY)}${section('lower',palmY,fit.hem+8,targetY,640)}</svg>`;
  return sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
}
function handZone(p){
  const x=p%W,y=(p/W)|0;
  return y>357&&y<440&&(x>17&&x<92||x>268&&x<345);
}
function restoreHands(pixels,original,weights){
  // Remove the atlas painter's two hands including their antialiased border.
  // Then paste the registered skin from the original outfit, including its painted finger details.
  const newHands=new Uint8Array(W*H);
  const parts=regions(p=>handZone(p)&&skinHue(pixels,p,false));
  for(const x of [49,310]){
    const hand=parts.filter(a=>a.some(p=>Math.abs(p%W-x)<7&&Math.abs((p/W|0)-402)<7)).sort((a,b)=>b.length-a.length)[0];
    if(!hand)throw new Error('Missing painted wrist at '+x);
    for(const p of hand)newHands[p]=255;
  }
  const cut=expand(newHands,1);
  for(let p=0;p<W*H;p++){
    if(!handZone(p))continue;
    const k=p*4;
    const x=p%W,y=p/W|0,fromWrist=-.58*(Math.min(x,W-x)-60)+.815*(y-386);
    // Keep the short painted wrist entering the cuff. Trim only the extra fingertips in open air.
    if(cut[p]&&fromWrist>10&&original[k+3]<20)pixels[k+3]=0;
    if(weights[k+3]<235&&original[k+3]>5)original.copy(pixels,k,k,k+4);
  }
}
function garmentWeight(pixels,donorMask){
  const weights=Buffer.alloc(W*H*4,255);
  for(let p=0;p<W*H;p++)if(handZone(p)){
    weights[p*4+3]=donorMask[p*4+3];
    const x=p%W,y=p/W|0,dx=Math.min(x,W-x)-60,dy=y-386;
    const along=-.58*dx+.815*dy,across=.815*dx+.58*dy;
    if(along>-11&&along<13&&Math.abs(across)<16&&skinHue(pixels,p,false))weights[p*4+3]=0;
  }
  // Only the connected triangle at the top of the collar is exposed neck.
  for(let y=214;y<244;y++){
    const center=y*W+181;
    if(!skinHue(pixels,center,false))continue;
    for(const direction of [-1,1])for(let x=181;x>148&&x<212;x+=direction){
      const p=y*W+x;
      if(!skinHue(pixels,p,false))break;
      weights[p*4+3]=0;
    }
  }
  return weights;
}
async function clothing(){
  const atlas=path.join(root,filename('garments-original.png'));
  for(const [i,fit] of garments.entries()){
    const pixels=await registerGarment(atlas,i,fit);
    const [original,donorMask]=await Promise.all([readRGBA(manifest.garments[fit.original]),readRGBA(manifest.garmentMasks[fit.original])]);
    restoreHands(pixels,original,donorMask);
    const file=filename('garment-'+i+'.webp'),thumb=filename('dress-'+i+'.webp'),mask=filename('fabric-weight-'+i+'.webp'),hand=filename('right-hand-'+i+'.webp');
    await save(bitmap(pixels),file,{lossless:true,effort:6});
    await save(bitmap(pixels).extract({left:0,top:212,width:W,height:430}).resize({width:190,height:205,fit:'inside'}),thumb);
    await save(bitmap(garmentWeight(pixels,donorMask)),mask,{lossless:true,effort:6});
    fs.copyFileSync(path.join(root,manifest.handMasks[fit.original]),path.join(root,hand));
    media.garments.push(file);media.dresses.push(thumb);media.garmentMasks.push(mask);media.handMasks.push(hand);
  }
}
async function main(){
  await Promise.all([heads(),clothing()]);
  fs.writeFileSync(path.join(root,filename('media.json')),JSON.stringify(media,null,2)+'\n');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
