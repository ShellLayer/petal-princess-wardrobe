/* Cut and register all 46 individual shoe paintings, and derive a local fabric dye layer. */
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const root = path.resolve(__dirname, '..');
const folder = 'assets/v4.12/footwear';
const output = path.join(root, folder);
const sheets = [
  ['fairy', 3, 2, [0, 1, 2, 3, 4, 5]],
  ['silk', 4, 3, [6, 7, 8, 9, 10, 11, 15, 16, 17, 18, 19, 20]],
  ['woven', 3, 3, [21, 22, 24, 25, 26, 27, 29, 30, 31]],
  ['stitches', 5, 2, [32, 34, 35, 36, 37, 38, 40, 42, 43, 44]],
  ['boots', 3, 3, [12, 13, 14, 23, 28, 33, 39, 41, 45]]
];

// CIE Lab chroma distinguishes foreground embroidery from the body of the shoe
// even where the body fabric falls into shadow.
const srgb = Array.from({length:256}, (_,i) => {
  const c=i/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
});
function lab(r,g,b) {
  r=srgb[r];g=srgb[g];b=srgb[b];
  const f=v=>v>.008856?Math.cbrt(v):7.787*v+16/116;
  const x=f((.4124564*r+.3575761*g+.1804375*b)/.95047);
  const y=f(.2126729*r+.7151522*g+.072175*b);
  const z=f((.0193339*r+.119192*g+.9503041*b)/1.08883);
  return [116*y-16,500*(x-y),200*(y-z)];
}
const clamp=(value,low=0,high=1)=>Math.max(low,Math.min(high,value));
const boots=new Set([12,13,14,23,28,33,39,41,45]);
// Front rim height measured from each individual painting, as a percentage.
const openings=[51,47,48,44,45,48,47,49,46,49,43,45,17,17,15,46,46,44,43,43,44,51,53,19,49,49,46,36,17,55,47,32,43,17,38,35,37,49,39,12,36,17,38,42,36,17];

function entryMask(data,width,height,id) {
  // This matte makes the rear wall disappear behind the ankle. The dyed cord,
  // petal tongues, bindings and cross straps lying in front stay in the painting.
  const boot=boots.has(id),depth=openings[id]/100,out=Buffer.alloc(width*height*4,255);
  const samples=[];
  for(const x of [.39,.46,.5,.54,.61]){
    for(const y of boot?[.055,.08]:[.11,.15,.19]){
      const j=(Math.round(y*height)*width+Math.round(x*width))*4;
      if(data[j+3]>220)samples.push([data[j]-data[j+1],data[j+1]-data[j+2]]);
    }
  }
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const p=(y*width+x)*4,dy=(y+.5)/height;
    const u=Math.abs((x+.5)/width-.50)/(boot ? .294 : .285);
    if(u>=1.02||dy>depth+.09)continue;
    const front=depth+(boot ? .025 : .066)-u**3*(boot ? .085 : .20);
    const rim=(boot ? .042 : .092)+u**4*(boot ? .065 : .15);
    const side=clamp((1.018-u)*23),end=clamp((front+.012-dy)*65);
    const red=data[p]-data[p+1],yellow=data[p+1]-data[p+2];
    const distance=Math.min(...samples.map(([a,b])=>Math.hypot(red-a,yellow-b)));
    const lining=clamp((25-distance)/11);
    const back=clamp((rim+.016-dy)*54);
    out[p+3]=Math.round(255*(1-side*end*Math.max(lining,back)));
  }
  return out;
}

function silhouette(raw,width,height) {
  // Retain only the shoe; a neighbouring cell can have a few antialiased pixels
  // straddling the mathematical grid. Very faint halos are also removed.
  const n=width*height,seen=new Uint8Array(n),queue=new Int32Array(n);
  let largest=[];
  for(let p=0;p<n;p++){
    if(seen[p]||raw[p*4+3]<30)continue;
    let tail=1;queue[0]=p;seen[p]=1;
    for(let i=0;i<tail;i++){
      const at=queue[i],x=at%width;
      for(const next of [x?at-1:-1,x+1<width?at+1:-1,at-width,at+width]){
        if(next<0||next>=n||seen[next]||raw[next*4+3]<30)continue;
        seen[next]=1;queue[tail++]=next;
      }
    }
    if(tail>largest.length)largest=queue.slice(0,tail);
  }
  if(largest.length<n*.10)throw Error('No registered shoe in this cell');
  seen.fill(0);
  let minX=width,minY=height,maxX=0,maxY=0;
  for(const p of largest){
    const x=p%width,y=Math.floor(p/width);
    minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
    seen[p]=1;
  }
  for(let p=0;p<n;p++)if(!seen[p])raw[p*4+3]=0;
  // The physical resting edge is a strip of sole, not the last speck of paint.
  const minContact=(maxX-minX+1)*.18;
  for(let y=maxY;y>minY;y--){
    let count=0;
    for(let x=minX;x<=maxX;x++)if(raw[(y*width+x)*4+3]>144)count++;
    if(count>=minContact){maxY=y;break;}
  }
  return {left:minX,top:minY,width:maxX-minX+1,height:maxY-minY+1};
}

// These three earth-toned grounds are close in hue to their embroidery. The
// higher lightness of the gold thread and red yarn separate them from the leather.
const warmBrocades = {
  12: {threadLight: 62, redContrast: 175},
  13: {threadLight: 59, redContrast: 58},
  41: {threadLight: 60, redContrast: 85}
};
function dyeLayer(raw,width,height,swatch,brocade) {
  const [,a,b]=lab(...swatch);
  const levels=new Uint32Array(256),out=Buffer.alloc(raw.length);
  let total=0;
  for(let p=0;p<raw.length;p+=4){
    const alpha=raw[p+3];if(!alpha)continue;
    const [light,green,blue]=lab(raw[p],raw[p+1],raw[p+2]);
    const distance=Math.hypot(green-a,blue-b),y=Math.floor(p/4/width)/height;
    const match=clamp((29-distance)/15);
    const aroundSole=clamp((.95-y)/.065);
    const ground=brocade
      ? clamp((brocade.threadLight-light)/11)*clamp((brocade.redContrast-raw[p]+raw[p+1])/10)
      : 1;
    const weight=Math.round(alpha*match*aroundSole*ground);
    const level=Math.round(clamp(light/100)*255);
    out[p]=out[p+1]=out[p+2]=level;out[p+3]=weight;
    levels[level]+=weight;total+=weight;
  }
  if(!total)throw Error('No textile matches the swatch');
  let median=0,sum=levels[0];while(sum<total/2&&median<254)sum+=levels[++median];
  median=clamp(median,1,254);
  for(let p=0;p<out.length;p+=4){
    const v=out[p];
    out[p]=out[p+1]=out[p+2]=Math.round(v<median?127*v/median:127+128*(v-median)/(255-median));
  }
  return out;
}

// Textile midtone sampled from the drawing. Thread, lining, beads and soles
// keep their different colours because they fall outside this material range.
const swatches = [
  'dca7a2','a5c8dc','d8c6a3','d2a253','8c9d68','b6a0bc',
  'e1ccae','344f69','a8ac83','d4939f','bd9cb3','d2ac64',
  'a46139','7f694a','487f88','d3cdbf','b44635','d6a29b','a3a48c','916689','d98938','557f83','9e5240','ac503e',
  'd7c6a2','c9827e','bab08b','a4b8aa','82a8bd','d7a18e','99ad73','a7473e','a596b0','83545a','517674','3c5365',
  'b6675c','999b74','c48147','667994','4d7b8c','a97246','583d3b','a7beb2','d4a097','4a637d'
];
const rgb=hex=>hex.match(/../g).map(channel=>parseInt(channel,16));
async function main(){
  const manifest={footwearArt:[],footwearDyes:[],footwearFits:[]};
  for(const [name,columns,rows,ids] of sheets){
    const source=path.join(output,name+'-original.png'),meta=await sharp(source).metadata();
    for(const [cell,id] of ids.entries()){
      const col=cell%columns,row=Math.floor(cell/columns);
      const left=Math.round(meta.width*col/columns),top=Math.round(meta.height*row/rows);
      const width=Math.round(meta.width*(col+1)/columns)-left,height=Math.round(meta.height*(row+1)/rows)-top;
      const raw=await sharp(source).extract({left,top,width,height}).ensureAlpha().raw().toBuffer();
      const bounds=silhouette(raw,width,height);
      const crop=await sharp(raw,{raw:{width,height,channels:4}}).extract(bounds)
        .resize({width:184,height:232,fit:'inside',withoutEnlargement:true}).raw().toBuffer({resolveWithObject:true});
      const {data,info}=crop;
      const artFile=`${folder}/shoe-${id}.webp`,dyeFile=`${folder}/dye-${id}.webp`;
      await sharp(data,{raw:info}).webp({quality:86,alphaQuality:96,effort:6}).toFile(path.join(root,artFile));
      const dye=dyeLayer(data,info.width,info.height,rgb(swatches[id]),warmBrocades[id]);
      await sharp(dye,{raw:info}).webp({quality:80,alphaQuality:90,effort:5}).toFile(path.join(root,dyeFile));
      const fitFile=`${folder}/fit-${id}.webp`,fit=entryMask(data,info.width,info.height,id);
      await sharp(fit,{raw:info}).resize({width:118,height:152,fit:'inside',withoutEnlargement:true})
        .webp({lossless:true,effort:6}).toFile(path.join(root,fitFile));
      manifest.footwearArt[id]=artFile;manifest.footwearDyes[id]=dyeFile;
      manifest.footwearFits[id]=fitFile;
    }
  }
  if(manifest.footwearArt.length!==46||Object.keys(manifest.footwearArt).length!==46)throw Error('Incomplete footwear atlas');
  fs.writeFileSync(path.join(output,'media.json'),JSON.stringify(manifest,null,2)+'\n','utf8');
  console.log('Prepared 46 individual footwear paintings with ankle mattes and fabric dye layers.');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
