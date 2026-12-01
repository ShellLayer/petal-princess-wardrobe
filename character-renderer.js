/* A single 362x724 rig renders both the live doll and exported photographs. */
(() => {
  'use strict';
  const D = window.PrincessData;
  const assetFiles = window.PRINCESS_ASSETS || window.PrincessAssetFiles;
  const loaded = new Map();
  const dataUrls = new Map();
  const coloured = new Map();
  const scenesLoaded = new Map();
  const poseImages = new Map();
  const P = window.PrincessPoses;
  const keep=(cache,key,value,limit)=>{cache.set(key,value);while(cache.size>limit)cache.delete(cache.keys().next().value);return value;};
  const escape = (value) => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const inner = (source) => source.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  function loadImage(source) {
    if(source.startsWith('data:image/svg+xml'))return new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('图片读取失败'));image.src=source;});
    if (!loaded.has(source)) keep(loaded,source, new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => { loaded.delete(source); reject(new Error('图片读取失败')); };
      image.src = source;
    }),40);
    return loaded.get(source);
  }
  function loadScene(source){
    if(!scenesLoaded.has(source))keep(scenesLoaded,source,new Promise((resolve,reject)=>{
      const image=new Image();image.decoding='async';image.alt='';image.draggable=false;
      const failed=()=>{scenesLoaded.delete(source);reject(new Error('背景读取失败'));};
      image.onload=()=>{const decoded=image.decode?image.decode():Promise.resolve();decoded.then(()=>resolve(image),failed);};image.onerror=failed;image.src=source;
    }),2);
    return scenesLoaded.get(source);
  }
  async function asData(source) {
    if (source.startsWith('data:')) return source;
    if (!dataUrls.has(source)) {
      const image = await loadImage(source);
      const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
      canvas.getContext('2d').drawImage(image, 0, 0);
      keep(dataUrls,source,canvas.toDataURL('image/png'),24);
    }
    return dataUrls.get(source);
  }
  function selectedSources(look) {
    const base = look.dress === -1;
    const sources = {
      avatar: assetFiles.hair[look.hair],
      garment: base ? assetFiles.baseGarment : assetFiles.garments[look.dress],
      scene: assetFiles.scenes[look.scene]
    };
    if (!base && look.colors?.dress) sources.garmentMask = assetFiles.garmentMasks[look.dress];
    if (look.colors?.hair || D.hatFor?.(look.headwear)) sources.hairMask = assetFiles.headMasks[look.hair];
    if (D.gripFor?.(look.accessory)) sources.handMask = base ? assetFiles.baseHandMask : assetFiles.handMasks[look.dress];
    if (look.shoes === -1) sources.feet = assetFiles.bareFeet;
    for (const kind of ['shoes','headwear','mask','wings','accessory']) {
      if (look[kind] >= 0) Object.assign(sources,D.layerAssets?.(kind,look[kind],look.colors?.[kind]||0));
    }
    return sources;
  }
  const imageTag = (source, x, y, w, h, extra = '') => `<image href="${escape(source)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none" ${extra}/>`;
  const luma = (pixels, p) => Math.round(.2126 * pixels[p] + .7152 * pixels[p + 1] + .0722 * pixels[p + 2]);
  function fabricTones(pixels, weights, rgb) {
    // Make the middle tone of the actual cloth equal the button's sRGB colour.
    const histogram = new Uint32Array(256);
    let count = 0;
    for (let p = 0; p < pixels.length; p += 4) {
      if (pixels[p + 3] > 240 && weights[p + 3] > 245) {
        histogram[luma(pixels, p)]++;
        count++;
      }
    }
    let middle = 0, sum = histogram[0];
    while (sum < count / 2 && middle < 255) sum += histogram[++middle];
    middle = Math.max(1, Math.min(254, middle));
    return rgb.map(channel => Uint8Array.from({length: 256}, (_, value) => Math.round(
      value <= middle
        ? channel * (1 - .94 * (middle - value) / middle)
        : channel + (255 - channel) * .94 * (value - middle) / (255 - middle)
    )));
  }
  async function recolour(source,maskSource,color,kind,options={}){
    const key=[source,maskSource,color,kind,JSON.stringify(options)].join('|');if(coloured.has(key))return coloured.get(key);
    const [original,mask]=await Promise.all([loadImage(source),loadImage(maskSource)]),canvas=document.createElement('canvas');canvas.width=362;canvas.height=724;
    const c=canvas.getContext('2d',{willReadFrequently:true});c.drawImage(mask,0,0);const weights=c.getImageData(0,0,362,724).data;
    c.clearRect(0,0,362,724);c.drawImage(original,0,0);const frame=c.getImageData(0,0,362,724),pixels=frame.data;
    const rgb=color?.match(/[0-9a-f]{2}/gi).map(v=>parseInt(v,16));
    const tones = kind === 'dress' ? fabricTones(pixels, weights, rgb) : null;
    const lum=[];if(kind==='hair')for(let p=0;p<pixels.length;p+=4)if(weights[p+3]>235&&pixels[p+3]>200){const y=.2126*pixels[p]+.7152*pixels[p+1]+.0722*pixels[p+2];if(y>12&&y<170)lum.push([y,p]);}
    lum.sort((a,b)=>a[0]-b[0]);const mid=lum[Math.floor(lum.length*.52)],baseRGB=mid?[pixels[mid[1]],pixels[mid[1]+1],pixels[mid[1]+2]]:[70,53,40];
    for(let p=0;p<pixels.length;p+=4){
      if(!pixels[p+3])continue;const amount=weights[p+3]/255;if(!amount)continue;
      const row=Math.floor(p/4/362);
      if(options.cutY&&row<options.cutY){pixels[p+3]=Math.round(pixels[p+3]*(1-amount));continue;}
      if(!rgb)continue;
      const y=luma(pixels,p);
      for(let channel=0;channel<3;channel++){
        const target=tones ? tones[channel][y] : pixels[p+channel]+rgb[channel]-baseRGB[channel];
        pixels[p+channel]=Math.round(pixels[p+channel]+(target-pixels[p+channel])*amount);
      }
    }
    // Replace RGB in one image. The original alpha and fine strand edges are preserved exactly.
    c.putImageData(frame,0,0);return keep(coloured,key,canvas.toDataURL('image/png'),16);
  }
  function colourFilter(kind,index){
    const color=D.colorPalettes[kind]?.[index]?.color;if(!color)return '';
    const rgb=color.match(/[0-9a-f]{2}/gi).map((n)=>parseInt(n,16)/255),hair=kind==='hair';
    return `<filter id="color-${kind}" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feComponentTransfer>${rgb.map((c,i)=>{const low=hair?c*.3:c*.3+.02,high=hair?Math.min(1,c+.37):c*.72+.28;return `<feFunc${['R','G','B'][i]} type="linear" slope="${high-low}" intercept="${low}"/>`;}).join('')}</feComponentTransfer></filter>`;
  }
  function render(look, sources = selectedSources(look)) {
    const colors=look.colors||D.defaultColors;
    const rig=P.articulated(look)?P.skeleton(look):null;
    const transform=(m,art)=>m&&art?`<g transform="${P.matrix(m)}">${art}</g>`:art;
    function layer(kind,value,phase) {
      const color=D.colorPalettes[kind]?.[colors[kind]]?.color;
      const tint=colors[kind]&&color ? {color,filter:`url(#color-${kind})`} : null;
      const art=inner(D.renderLayer(kind,value,false,phase,sources,tint,look));
      return art&&tint&&!D.handlesLayerTint?.(kind,value) ? `<g filter="${tint.filter}">${art}</g>` : art;
    }
    let handMask='';
    if(sources.handMask){
      const fingerPath=D.handOverlapPath?.(look.accessory,look.dress);
      const clip=fingerPath?'clip-path="url(#held-fingers)"':'';
      const fingers=fingerPath?`<clipPath id="held-fingers"><path d="${fingerPath}"/></clipPath>`:'';
      handMask=fingers+`<mask id="hand-in-front" mask-type="alpha" maskUnits="userSpaceOnUse" x="0" y="0" width="362" height="724">${imageTag(sources.handMask,0,0,362,724,clip)}</mask>`;
    }
    const heldItem=layer('accessory',look.accessory);
    const gripTransform=D.handheldTransform?.(look.accessory,look.dress,rig?.arms.right.wrist);
    const neck='<path d="M158 202h46v51q-23 11-46 0Z" fill="#e8b996"/>';
    const ankles=[151,190].map(x=>'<path d="M'+x+' 625h21v33q-10 8-21 0Z" fill="#e8b996"/>');
    let shoes=look.shoes === -1 ? imageTag(sources.feet,0,0,362,724) : layer('shoes',look.shoes);
    if(rig){
      const halves=rig.feet.map((m,i)=>transform(m,`<g clip-path="url(#posed-foot-${i})"><use href="#posed-feet-pair"/></g>`)).join('');
      shoes=`<defs><clipPath id="posed-foot-0"><rect width="181" height="724"/></clipPath><clipPath id="posed-foot-1"><rect x="181" width="181" height="724"/></clipPath><g id="posed-feet-pair">${shoes}</g></defs>${halves}`;
    }
    const layers=`
      <g id="wings-layer">${transform(look.wings>5?null:rig?.trunk,layer('wings',look.wings,'back'))}</g>
      <g id="neck-layer">${transform(rig?.trunk,neck)}${ankles.map((a,i)=>transform(rig?.feet[i],a)).join('')}</g>
      <g id="shoes-layer" data-baseline="${D.rig.soleY}">${shoes}</g>
      <g id="shoe-skin-layer">${look.shoes === -1 ? '' : inner(D.renderLayer('shoes',look.shoes,false,'skin',sources))}</g>
      <g id="princess-sprite" data-dress="${look.dress}" data-color="${colors.dress||0}">${sources.posedGarment?imageTag(sources.posedGarment,-P.pad,0,362+P.pad*2,724):imageTag(sources.garment,0,0,362,724)}</g>
      <g id="shawl-front-layer">${layer('wings',look.wings,'front')}</g>
      ${rig?`<g transform="${P.matrix(rig.head)}">`:''}
      <g id="headwear-back-layer">${layer('headwear',look.headwear,'back')}</g>
      <g id="hair-sprite" data-hair="${look.hair}" data-color="${colors.hair||0}"><g id="avatar-layer">${imageTag(sources.avatar, 0, 0, 362, 724)}</g></g>
      <g id="makeup-layer" data-makeup="${look.makeup||0}">${layer('makeup',look.makeup||0)}</g>
      <g id="mask-layer">${layer('mask', look.mask)}</g>
      <g id="headwear-layer">${layer('headwear', look.headwear,'front')}</g>
      ${rig?'</g>':''}
      <g id="accessory-layer" data-attachment="${D.gripFor?.(look.accessory)?.type||'rest'}">${gripTransform?`<g transform="${gripTransform}">${heldItem}</g>`:heldItem}</g>
      <g id="holding-hand-layer" data-original-hand="true">${transform(rig?.arms.right.wrist,sources.handMask?imageTag(sources.garment,0,0,362,724,'mask="url(#hand-in-front)"'):'')}</g>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 362 724" fill="none" stroke="none" aria-hidden="true" class="rig-art" data-pose="${rig?.id||'stand'}"><defs>${Object.keys(D.colorPalettes).filter(k=>k!=='hair'&&k!=='dress').map((kind)=>colourFilter(kind,colors[kind])).join('')}${handMask}</defs>${transform(rig?.fit,layers)}</svg>`;
  }
  async function prepare(look) {
    const sources=selectedSources(look);await Promise.all(Object.entries(sources).map(([key,source])=>key==='scene'?loadScene(source):loadImage(source)));
    let [garment,avatar]=await Promise.all([sources.garmentMask?recolour(sources.garment,sources.garmentMask,D.colorPalettes.dress[look.colors.dress].color,'dress'):sources.garment,sources.hairMask?recolour(sources.avatar,sources.hairMask,D.colorPalettes.hair[look.colors?.hair||0].color,'hair',D.hatFor?.(look.headwear)||{}):sources.avatar]);
    const {garmentMask,hairMask,...prepared}=sources;
    const result={...prepared,garment,avatar};
    const handSource=look.dress===-1?assetFiles.baseHandMask:assetFiles.handMasks[look.dress];
    const [posedGarment,silks]=await Promise.all([
      P.articulated(look)?P.garment(look,garment,handSource,loadImage):null,
      look.wings>5?window.PrincessShoulderwear.prepare(look,sources.paintedShoulderwear,sources.paintedShoulderwearDye,loadImage):null
    ]);
    if(posedGarment)result.posedGarment=posedGarment;
    return Object.assign(result,silks);
  }
  async function forPhoto(look) {
    const sources = await prepare(look);
    const entries = await Promise.all(Object.entries(sources).map(async ([key, source]) => [key, key==='scene'?source:await asData(source)]));
    return Object.fromEntries(entries);
  }
  function poseImage(look,id=look.pose){
    const selected={...look,pose:P.normalize(id)};
    const key=JSON.stringify({...selected,scene:0});
    if(poseImages.has(key))return poseImages.get(key);
    const pending=forPhoto(selected).then(async sources=>{
      const svg=render(selected,sources);
      const img=await loadImage('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg));
      const canvas=document.createElement('canvas');canvas.width=362;canvas.height=724;
      canvas.getContext('2d').drawImage(img,0,0,362,724);
      return canvas.toDataURL('image/webp',.94);
    }).catch(error=>{poseImages.delete(key);throw error;});
    return keep(poseImages,key,pending,8);
  }
  window.PrincessRenderer = Object.freeze({render,prepare,forPhoto,poseImage,poseHand:P.hand,loadImage,loadScene,files:assetFiles,sources:selectedSources});
})();
