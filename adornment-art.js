/* Fit the painted objects to the same rig for dress-up, outings and photographs. */
(() => {
  'use strict';
  const previous=window.PrincessData;
  const layout=window.PrincessAdornmentLayout;
  const files=(window.PRINCESS_ASSETS||window.PrincessAssetFiles)?.adornmentPieces;
  const fit=window.PrincessWearableFit;
  // Register to the crease between the original thumb and fingers on each
  // garment. Index zero is the base outfit, then follow the saved dress IDs.
  const handOffsets=[
    [-1,-1],[-5,-4],[-4,-4],[-4,-4],[-5,-4],[-4,-3],[-3,-3],[2,-1],[0,-1],[-4,-1],
    [2,0],[0,0],[-4,0],[3,0],[8,0],[11,0],[6,0],[8,0],[10,1],[7,0],[4,0],[0,-1],
    [7,-1],[5,-1],[1,-1],[5,-2],[4,-1],[2,-2],[5,-2],[4,-2],[2,-2],[5,-1],[5,-1],
    [5,-2],[4,-1],[5,-1],[5,-1],[0,-2],[-1,-2],[-4,-2],[1,0],[-1,0],[-3,0],[2,1],
    [0,1],[-3,2],[3,0],[0,0],[-3,0],[1,-1],[0,-2],[-1,-1],[1,-1],[1,0],[-4,-1],
    [-4,-2],[5,-1],[4,-2]
  ];
  const offsetFor=dress=>handOffsets[dress+1]||[0,0];
  const slot={
    headwear:'paintedHeadwear',mask:'paintedMask',
    wings:'paintedShoulderwear',accessory:'paintedProp'
  };
  const rowFor=(kind,index)=>layout?.[kind]?.[index];
  function layerAssets(kind,index,colorIndex=0){
    const row=rowFor(kind,index);
    if(!row||!files)return previous.layerAssets?.(kind,index,colorIndex)||{};
    const name=slot[kind],source=row[0];
    return colorIndex ? {[name]:files[source],[name+'Dye']:files[source+1]} : {[name]:files[source]};
  }
  function handlesLayerTint(kind,index){
    return !!(files&&rowFor(kind,index))||!!previous.handlesLayerTint?.(kind,index);
  }
  function gripFor(index){
    return fit.grip(index);
  }
  function handheldTransform(index,dress){
    if(!files||!rowFor('accessory',index))return previous.handheldTransform?.(index,dress);
    return window.PrincessPoses.matrix(fit.propMount(index,dress).matrix);
  }
  function handOverlapPath(index,dress){
    if(!files||!gripFor(index))return previous.handOverlapPath?.(index,dress);
    const [dx,dy]=offsetFor(dress);
    // Keep the original thumb and curled fingertips above the fan. The shaft
    // passes in front of the cuff and the proximal palm before disappearing
    // along the existing crease. The player's original hand supplies the edge.
    return `M${285+dx} ${392+dy}q11 1 19 9c6 3 7.4 9.2 9.2 13.1q1.6 2.9 4.1 3.4c.9-2.6 1.4-7.5-.2-11.5 4.9.7 7.4 4.1 11.7 8.7q2.2 2.3 7.4 2.3l15 28h-72z`;
  }
  const picture=(url,rect,attributes='')=>{
    const [x,y,w,h]=rect;
    return `<image href="${url}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none" ${attributes}/>`;
  };
  function wornHead(index,hair,phase,art,id){
    let defs='',pieces='';
    fit.headMounts(index,hair).forEach(({box,matrix,depth,cut},i)=>{
      const [x,y,w,h]=box,f=x+w*cut,t=y+h*cut;
      if(depth==='all'&&phase==='back')return;
      const full=`M${x} ${y}h${w}v${h}h${-w}Z`;
      let rear='';
      if(depth==='shaft'){
        const [top,low,endTop,endLow]=window.PrincessWearableLandmarks.shafts[index][i].map(v=>Math.max(0,Math.min(1,v)));
        rear=`M${x} ${y+h*top}L${f} ${y+h*endTop}V${y+h*endLow}L${x} ${y+h*low}Z`;
      }
      if(depth==='teeth')rear=`M${x} ${t}Q${x+w*.5} ${t+h*.17} ${x+w} ${t}V${y+h}H${x}Z`;
      if(depth==='loop')rear=`M${x} ${y}h${w}V${t}H${x}Z`;
      if(depth==='chain')rear=`M${x} ${y}h${w*.12}l${-w*.05} ${h*.42}H${x}Z M${x+w} ${y}h${-w*.12}l${w*.05} ${h*.42}H${x+w}Z`;
      if(depth==='headband')rear=`M${x} ${y+h*.58}Q${x+w*.5} ${y+h*.94} ${x+w} ${y+h*.58}V${y+h}H${x}Z`;
      if(depth==='ends')rear=`M${x} ${t}q${w*.12} ${h*.03} ${w*.18} ${y+h-t}H${x}Z M${x+w} ${t}q${-w*.12} ${h*.03} ${-w*.18} ${y+h-t}H${x+w}Z`;
      if(depth==='upperFlowers'||depth==='lowerRim'){
        const cutLine=window.PrincessWearableLandmarks.rings[index];
        const line=cutLine.map((v,j)=>(x+w*j/(cutLine.length-1))+' '+(y+h*v)).join('L');
        const edge=depth==='upperFlowers'?y+h:y;
        rear=`M${line}V${edge}H${x}Z`;
      }
      const region=phase==='back'?rear:phase==='front'?full+' '+rear:full;
      const clip=id+'-'+i;
      defs+=`<clipPath id="${clip}"><path clip-rule="evenodd" d="${region}"/></clipPath>`;
      pieces+=`<g transform="${window.PrincessPoses.matrix(matrix)}"><g clip-path="url(#${clip})">${art}</g></g>`;
    });
    return pieces?`<defs>${defs}</defs>${pieces}`:'';
  }
  function renderLayer(kind,index,thumbnail=false,phase,sources,tint,look,rig){
    const row=rowFor(kind,index);
    if(!row||!files)return previous.renderLayer(kind,index,thumbnail,phase,sources,tint);
    const [source,...rect]=row,name=slot[kind];
    const [x,y,w,h]=rect;
    const artURL=sources?.[name]||files[source];
    const id='painted-'+kind+'-'+index+'-'+(phase||'whole');
    let art=picture(artURL,rect),defs='';
    if(!thumbnail&&tint){
      const maskURL=sources?.[name+'Dye']||files[source+1];
      defs+=`<mask id="${id}-dye" maskUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}" mask-type="alpha">${picture(maskURL,rect)}</mask>`;
      art+=`<g mask="url(#${id}-dye)">${picture(artURL,rect,`filter="${tint.filter}"`)}</g>`;
    }
    if(!thumbnail&&kind==='headwear'){
      art=wornHead(index,look?.hair??previous.defaultLook.hair,phase,art,id);
      if(!art)return '';
    }
    if(!thumbnail&&kind==='wings'&&phase){
      if(index<=5&&phase==='front')return '';
      if(index>5){
        const fitted=phase==='front'?sources?.wornSilkFront:sources?.wornSilkBack;
        if(!fitted)return '';
        const pad=window.PrincessPoses.pad;
        art=picture(fitted,[-pad,0,362+2*pad,724]);defs='';
      }
    }
    if(!thumbnail&&kind==='accessory'){
      if(window.PrincessPropActions[index]?.canopy&&(phase==='handle'||phase==='canopy')){
        const split=y+h*(index===14?.66:.68);
        const top=phase==='handle'?split:y,bottom=phase==='handle'?y+h:split;
        defs+=`<clipPath id="${id}-part"><rect x="${x}" y="${top}" width="${w}" height="${bottom-top}"/></clipPath>`;
        art=`<g clip-path="url(#${id}-part)">${art}</g>`;
      }
      if(window.PrincessPropActions[index]?.loop){
        const cx=x+w*.50,top=y-h*.095;
        art=`<path d="M${x+w*.30} ${y+h*.17}Q${cx-1} ${top-h*.265} ${x+w*.70} ${y+h*.17}" fill="none" stroke="#a4734d" stroke-width="2.8" stroke-linecap="round"/>${art}`;
      }
      if(rig?.beltLoop){
        const source=new DOMPoint(...rig.beltLoop).matrixTransform(new DOMMatrix(rig.matrix).inverse());
        const cx=x+w*.50,top=y+h*.05;
        art=`<path d="M${source.x-1.5} ${source.y}Q${source.x-3} ${top-h*.12} ${cx} ${top+1}Q${source.x+2} ${top-h*.10} ${source.x+1.5} ${source.y}" stroke="#916545" stroke-width="1.9" fill="none"/>${art}`;
      }
      // An open folding fan's pivot is in the blade. Its two short guard
      // sticks continue past the pivot, between the thumb and fingertips.
      if([9,10,31].includes(index)){
        const cx=x+w*.506;
        art=`<path d="M${cx-2} ${y+h*.88}l1 ${h*.36} 3.2 .1 -.3 ${-h*.36}Z" fill="#9d6638" stroke="#795735" stroke-width=".8"/><path d="M${cx+.3} ${y+h*.94}l.8 ${h*.28}" fill="none" stroke="#e8c686" stroke-width="1.2"/>${art}`;
      }
      if(index===27){
        art=`<path d="M${x+w*.50} ${y+h*.32}Q${x+w*.42} ${y+h*.80} ${x+w*.52} ${y+h*1.23}" fill="none" stroke="#8e7359" stroke-width="1.6"/>${art}`;
      }
    }
    const margin=Math.max(w,h)*.055;
    const view=thumbnail?[x-margin,y-margin,w+2*margin,h+2*margin].join(' '):'0 0 362 724';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" aria-hidden="true"><defs>${defs}</defs>${art}</svg>`;
  }
  window.PrincessData=Object.freeze({...previous,layerAssets,handlesLayerTint,gripFor,handheldTransform,handOverlapPath,handOffsetFor:offsetFor,renderLayer});
})();
