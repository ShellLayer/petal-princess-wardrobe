/* Fit the painted objects to the same rig for dress-up, outings and photographs. */
(() => {
  'use strict';
  const previous=window.PrincessData;
  const layout=window.PrincessAdornmentLayout;
  const files=(window.PRINCESS_ASSETS||window.PrincessAssetFiles)?.adornmentPieces;
  const fans=new Set([6,7,8,9,10,30,31,42,48]);
  const hanging=new Set([11,12,13,21,26,29,32,33,36,41,44,45,46,49,50,51]);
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
  const heldAgainstPalm=new Set([22,28,37]);
  // The decorative end stays visible while the fastening disappears into hair.
  const horizontalPins=new Set([6,7,8,9,12,13,14,15,22,23,27,30,31,34,35,37,43,45,48,51]);
  const combs=new Set([32,39,42,49]);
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
    if(heldAgainstPalm.has(index))return {type:'cradle',x:314,y:400};
    return previous.gripFor(index);
  }
  function handheldTransform(index,dress){
    if(!files||!rowFor('accessory',index))return previous.handheldTransform?.(index,dress);
    const [dx,dy]=offsetFor(dress);
    const cx=fans.has(index)?316:314,cy=fans.has(index)?406:hanging.has(index)?408:400;
    const edge=window.PrincessAdornmentRightEdges[index];
    const scale=edge>cx ? Math.min(1,(359-dx-cx)/(edge-cx)) : 1;
    const shift=dx||dy ? `translate(${dx} ${dy})` : '';
    return scale<1 ? `${shift} translate(${cx} ${cy}) scale(${scale}) translate(${-cx} ${-cy})` : shift;
  }
  function handOverlapPath(index,dress){
    if(!files||!fans.has(index))return previous.handOverlapPath?.(index,dress);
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
  // The outer ends of long scarves fall behind the forearms. The collar and
  // central panels fall over the bodice. Two disjoint clips preserve gauze alpha.
  const shoulderFront='M0 0H362V335H276L260 422 252 724H110L102 422 86 335H0Z';
  function renderLayer(kind,index,thumbnail=false,phase,sources,tint){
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
    if(!thumbnail&&kind==='accessory'&&fans.has(index))art=`<g transform="rotate(-13 314 400)">${art}</g>`;
    if(!thumbnail&&kind==='accessory'&&(index===14||index===34))art=`<g transform="rotate(-16 314 400)">${art}</g>`;
    if(!thumbnail&&kind==='headwear'&&(horizontalPins.has(index)||index===44||combs.has(index))){
      const horizontal=horizontalPins.has(index);
      const gradient=horizontal?'x1="0%" y1="0%" x2="100%" y2="0%"':'x1="0%" y1="100%" x2="0%" y2="0%"';
      const start=horizontal ? .38 : index===44 ? .31 : .17;
      defs+=`<linearGradient id="${id}-fade" ${gradient}><stop offset="${start}" stop-color="white" stop-opacity="0"/><stop offset="${start+.14}" stop-color="white"/></linearGradient><mask id="${id}-fastener" maskUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}" mask-type="alpha"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id}-fade)"/></mask>`;
      art=`<g mask="url(#${id}-fastener)">${art}</g>`;
    }
    if(!thumbnail&&kind==='wings'&&phase){
      if(index<=5){
        if(phase==='front')return '';
      }else{
        const region=phase==='front'?shoulderFront:'M0 0H362V724H0Z '+shoulderFront;
        defs+=`<clipPath id="${id}-sides"><path clip-rule="evenodd" d="${region}"/></clipPath>`;
        art=`<g clip-path="url(#${id}-sides)">${art}</g>`;
        if(phase==='front'){
          // The rear lip of a collar disappears behind the child's neck.
          const neck='M161 212a20 16.5 0 1 0 40 0a20 16.5 0 1 0-40 0';
          defs+=`<clipPath id="${id}-neck"><path clip-rule="evenodd" d="M0 0H362V724H0Z ${neck}Z"/></clipPath>`;
          art=`<g clip-path="url(#${id}-neck)">${art}</g>`;
        }
      }
    }
    const margin=Math.max(w,h)*.055;
    const view=thumbnail?[x-margin,y-margin,w+2*margin,h+2*margin].join(' '):'0 0 362 724';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" aria-hidden="true"><defs>${defs}</defs>${art}</svg>`;
  }
  window.PrincessData=Object.freeze({...previous,layerAssets,handlesLayerTint,gripFor,handheldTransform,handOverlapPath,handOffsetFor:offsetFor,renderLayer});
})();
