/* Attachment points in the original 362 by 724 standing illustration. */
(() => {
  'use strict';
  const marks=window.PrincessWearableLandmarks;
  const layout=window.PrincessAdornmentLayout;
  const whole=[0,0,1,1];
  const point=(m,x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
  const corners=([x,y,w,h])=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
  const rad=Math.PI/180;

  function mount(row,crop,width,height,anchor,pivot,angle=0,flip=false){
    const [,x,y,w,h]=row;
    const box=[x+crop[0]*w,y+crop[1]*h,crop[2]*w,crop[3]*h];
    const ox=box[0]+box[2]*pivot[0],oy=box[1]+box[3]*pivot[1];
    const sx=width/box[2]*(flip?-1:1),sy=height/box[3];
    const cs=Math.cos(angle*rad),sn=Math.sin(angle*rad);
    const a=cs*sx,b=sn*sx,c=-sn*sy,d=cs*sy;
    const matrix=[a,b,c,d,anchor[0]-a*ox-c*oy,anchor[1]-b*ox-d*oy];
    return {box,matrix,bounds:corners(box).map(p=>point(matrix,...p))};
  }

  // Width, insertion point on the original shaft or teeth, and resting angle.
  const pins={
    6:[67,.69,.63,-7],7:[66,.70,.52,-8],8:[71,.69,.38,-5],9:[63,.65,.33,-7],
    12:[61,.68,.38,-4],13:[65,.66,.47,-8],14:[55,.62,.49,-6],15:[65,.65,.43,-4],
    22:[66,.66,.49,-3],27:[54,.65,.40,-9],31:[66,.67,.34,-5],34:[68,.64,.44,-8],
    35:[60,.65,.44,-7],37:[60,.65,.52,-7],43:[59,.66,.46,-6],45:[64,.67,.31,-5],
    48:[64,.65,.51,4],51:[66,.66,.41,-4]
  };
  const combs={32:[47,.5,.55,10],39:[50,.50,.50,9],42:[49,.5,.52,9],49:[46,.50,.47,13]};
  const crowns={1:.71,3:.68,10:.69,21:.74,24:.68,36:.73,38:.84,41:.73};
  const clips={4:[46,.50,.47],16:[46,.52,.63],26:[22,.50,.09],47:[27,.50,.13]};
  function headMounts(index,hair){
    const row=layout.headwear[index];
    if(!row)return [];
    const [lx,ly,rx,ry,sx,sy,crown,headWidth,fringe,cx,cy,bandWidth]=marks.hair[hair]||marks.hair[0];
    const rigid=marks.rigidSockets[hair]||{},single=rigid.pin||[sx,sy];
    const left=single[0]<181,sign=left?-1:1;
    const aspect=marks.aspects[index];
    function fit(crop,width,anchor,pivot,angle=0,flip=false,depth='all',cut=0,height){
      const h=height??width*aspect*crop[3]/crop[2];
      return {...mount(row,crop,width,h,anchor,pivot,angle,flip),anchor,depth,cut};
    }
    const slices=marks.pairs[index];
    if(slices){
      const shaft=index===23||index===30;
      const width={18:30,23:61,30:55,33:30,40:17,44:27}[index];
      return slices.map((slice,i)=>{
        const root=i?[rx,ry]:[lx,ly],anchor=index===40?root:rigid.pair?.[i]||root,side=i?1:-1;
        if(shaft)return fit(slice,width,anchor,[.66,.50],-side*10,!i,'shaft',.58);
        if(index===44)return fit(slice,width,anchor,[.5,.39],side*14,false,'teeth',.45);
        if(index===40)return fit(slice,width,anchor,[.5,.10],side*2,false,'loop',.09);
        return fit(slice,width,anchor,[.5,.63],side*7,false,'teeth',.79);
      });
    }
    if(combs[index]){
      const [w,u,v,tilt]=combs[index],anchor=rigid.comb||[cx,cy],side=anchor[0]<181?-1:1;
      const angle=Math.abs(anchor[0]-181)<18?side*5:side*(tilt+12);
      return [fit(whole,w,anchor,[u,v],angle,side<0,'teeth',v+.06)];
    }
    if(pins[index]){
      const [w,u,v,tilt]=pins[index];
      return [fit(whole,w,single,[u,v],sign*tilt,left,'shaft',u-.09)];
    }
    if(clips[index]){
      const [w,u,v]=clips[index],hangs=index===26||index===47;
      const anchor=index===16?single:[sx,sy],flip=anchor[0]<181;
      return [fit(whole,w,anchor,[u,v],hangs?0:(flip?-5:5),flip,hangs?'loop':index===16?'shaft':'all',hangs?.08:.44)];
    }
    if(index===17||index===25){
      const width=headWidth+16,brim=130+(fringe-95)*.14;
      return [fit(whole,width,[181,brim],[.5,.97],0,false,'all',0,118+(headWidth-147)*.2)];
    }
    if([11,20,28].includes(index)){
      if(index===28)return [fit(whole,headWidth*.94,[181,fringe*.30+64],[.5,.16],-2,false,'all',0,81)];
      const y=Math.min(131,fringe*.36+89);
      return [fit(whole,bandWidth+7,[181,y],[.5,.94],0,false,'chain',0,49)];
    }
    const angle=Math.max(-3,Math.min(3,(ry-ly)*.045));
    if(marks.rings[index]){
      const w=bandWidth+(index===46?5:13);
      const h=index===2?w*.40:index===46?w*.32:w*.37;
      // Roses on the upper half of the rose wreath face out. On the camellia
      // wreath and the braided band the decorated rim is the lower half.
      const depth=index===2?'upperFlowers':'lowerRim';
      return [fit(whole,w,[181,crown+14],[.5,.56],angle,false,depth,0,h)];
    }
    if(crowns[index]){
      const w=headWidth*crowns[index];
      const height=Math.min(index===38?60:64,w*aspect),base=index===38?.63:.88;
      const y=Math.max(crown+7,height*base+w*.5*Math.abs(Math.sin(angle*rad))+4);
      return [fit(whole,w,[181,y],[.5,base],angle,false,'ends',.84,height)];
    }
    const w=index===19?headWidth*.99:headWidth*(index===29?1.18:1.06);
    const h=index===29?100:index===5?81:63;
    const bottom=crown+(index===19?44:57);
    return [fit(whole,w,[181,bottom],[.5,.92],angle,false,index===19?'ends':'headband',.79,h)];
  }

  const suspended=new Set([11,12,13,21,32,33,41,45,46,49,50,51,53,54,56,57]);
  const fanIds=new Set([6,7,8,9,10,30,31,42,48,52,55]);

  function grip(index){
    if(!window.PrincessPropActions[index])return null;
    if(window.PrincessPropActions[index].belt)return {type:'belt'};
    if(suspended.has(index)||window.PrincessPropActions[index].loop)return {type:'suspended',x:318,y:415};
    if(fanIds.has(index))return {type:'fan',x:316,y:406};
    return {type:'handle',x:315,y:405};
  }
  // Transparent lower corners of an open parasol contain only air.
  const canopyEdges={"14":[[0.994,0.336],[0.975,0.423],[0.921,0.503],[0.538,0.99],[0.522,0.997],[0.494,0.987],[0.082,0.513],[0.025,0.44],[0.006,0.352],[0.025,0.255],[0.085,0.164],[0.186,0.087],[0.314,0.03],[0.459,0.003],[0.601,0.01],[0.723,0.04],[0.833,0.091],[0.921,0.164],[0.975,0.252]],"34":[[0.981,0.119],[0.994,0.191],[0.731,0.973],[0.719,0.986],[0.681,0.99],[0.053,0.618],[0.006,0.57],[0.016,0.382],[0.122,0.208],[0.288,0.099],[0.453,0.038],[0.659,0.007],[0.85,0.031],[0.966,0.092]]};
  function onTexture(mounted,uv){
    const [x,y,w,h]=mounted.box;
    return point(mounted.matrix,x+w*uv[0],y+h*uv[1]);
  }
  function beltPoint(index,dress){
    const [side,fraction,rise]=window.PrincessPropActions[index].belt;
    const [lx,rx,y]=window.PrincessCostumeFit[dress+1];
    const centre=(lx+rx)/2,edge=side<0?lx:rx;
    return [centre+(edge-centre)*fraction,y+rise+7];
  }
  function handPoint(look,side='right'){
    if(side==='left')return window.PrincessCostumeFit[look.dress+1].slice(3,5);
    const g=grip(look.accessory),[dx,dy]=window.PrincessData.handOffsetFor(look.dress);
    return [(g?.x??315)+dx,(g?.y??405)+dy];
  }
  function propMount(index,dress){
    const action=window.PrincessPropActions[index],row=layout.accessory[index];
    if(!action||!row)return null;
    let anchor=handPoint({accessory:index,dress}),beltLoop;
    if(action.belt){
      const [x,y]=beltPoint(index,dress);
      beltLoop=[x,y-7];anchor=beltLoop.map((value,i)=>value+action.cord[i]);
    }
    const height=action.height;
    const item=mount(row,whole,height*row[3]/row[4],height,anchor,action.pivot,action.tilt);
    if(canopyEdges[index])item.bounds=canopyEdges[index].map(uv=>onTexture(item,uv));
    if(beltLoop)item.beltLoop=beltLoop;
    return item;
  }
  window.PrincessWearableFit=Object.freeze({headMounts,propMount,onTexture,beltPoint,grip,handPoint});
})();
