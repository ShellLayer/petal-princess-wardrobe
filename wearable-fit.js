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
  const crowns={1:.71,3:.68,10:.69,21:.74,24:.68,36:.73,38:.81,41:.70};
  const bands={2:.88,5:1.00,19:.95,29:.95,46:.91,50:.90};
  const clips={4:[46,.5,.43],16:[47,.48,.62],26:[30,.5,.15],47:[30,.5,.15]};
  function headMounts(index,hair){
    const row=layout.headwear[index];
    if(!row)return [];
    const [lx,ly,rx,ry,sx,sy,crown,headWidth,fringe]=marks.hair[hair]||marks.hair[0];
    const single=[sx,sy],left=sx<181,sign=left?-1:1;
    const aspect=row[4]/row[3];
    function fit(crop,width,anchor,pivot,angle=0,flip=false,depth='all',cut=0,height){
      const h=height??width*aspect*crop[3]/crop[2];
      return {...mount(row,crop,width,h,anchor,pivot,angle,flip),depth,cut};
    }
    const pair=marks.pairs[index];
    if(pair){
      const [axis,split]=pair,stacked=axis===0;
      const slices=stacked?[[0,0,1,split],[0,split,1,1-split]]:[[0,0,split,1],[split,0,1-split,1]];
      const width={18:29,23:57,30:53,33:32,40:26,44:29}[index];
      return slices.map((slice,i)=>fit(slice,width,i?[rx,ry]:[lx,ly],
        stacked?[.68,.51]:[.5,index===40||index===44?.17:.48],
        i?4:-4,stacked&&!i,stacked?'shaft':'all',.60,
        index===40?43:index===44?49:undefined));
    }
    if(pins[index]||combs[index]){
      const comb=!!combs[index], [w,u,v,tilt]=pins[index]||combs[index];
      // Sweep the fastener into the centre of the bun on either side.
      return [fit(whole,w,single,[u,v],sign*tilt,left,comb?'teeth':'shaft',comb?v+.10:u-.09)];
    }
    if(clips[index]){
      const [w,u,v]=clips[index];return [fit(whole,w,single,[u,v],sign*5,left)];
    }
    if(index===17||index===25){
      const width=headWidth+16;
      return [fit(whole,width,[181,130],[.5,.97],0,false,'all',0,112+(headWidth-147)*.2)];
    }
    if([11,20,28].includes(index)){
      const width=headWidth*(index===28?.95:.89);
      return [fit(whole,width,[181,Math.min(128,fringe+24)],[.5,index===28?.65:.92],
        index===28?-3:0,false,'all',0,index===28?68:51)];
    }
    if(crowns[index]){
      const w=headWidth*crowns[index];
      const height=Math.min(61,w*aspect),angle=(ry-ly)*.035;
      const y=Math.max(crown+5,height*.87+w*.5*Math.abs(Math.sin(angle*rad))+3);
      return [fit(whole,w,[180+(rx+lx-362)*.10,y],[.5,.87],angle,false,'all',0,height)];
    }
    const w=headWidth*(bands[index]||.9);
    if(index===2||index===46||index===50)
      return [fit(whole,w,[180,crown+12],[.5,.78],(ry-ly)*.045,false,'circlet',.33,w*.34)];
    return [fit(whole,w,[181,crown+28],[.5,.82],(ry-ly)*.035,false,'all',0,w*aspect*.80)];
  }

  // Painted height in doll pixels and point of grasp or fastening (u,v).
  const props=[null,
    [98,.56,.86],[94,.51,.86],[81,.54,.85],
    [121,.50,.96],[94,.50,.88],[111,.51,.84],
    [107,.50,.85],[112,.51,.84],[61,.51,1.13],
    [63,.50,1.12],[68,.46,.051],[75,.49,.045],
    [68,.50,.047],[182,.51,.91],[105,.49,.88],
    [74,.56,.83],[74,.49,.68],[101,.50,.85],
    [85,.46,.84],[95,.50,.87],[53,.51,.049],
    [63,.50,-.095],[68,.50,.86],[80,.52,.57],
    [94,.86,.061],[48,.50,.048],[96,.52,1.16],
    [49,.50,-.095],[43,.50,.054],[102,.50,.85],
    [63,.51,1.12],[67,.56,.055],[48,.45,.048],
    [181,.69,.89],[94,.48,.92],[40,.52,.052],
    [64,.50,-.095],[86,.50,.87],[104,.19,.54],
    [89,.50,.87],[54,.50,.04],[103,.50,.84],
    [74,.51,.85],[38,.51,.054],[51,.51,.043],
    [58,.49,.048],[63,.49,.64],[109,.50,.84],
    [46,.54,.046],[52,.50,.04],[58,.49,.049]
  ];
  const suspended=new Set([11,12,13,21,32,33,41,45,46,49,50,51]);
  const fanIds=new Set([6,7,8,9,10,30,31,42,48]);

  function grip(index){
    const p=props[index];if(!p)return null;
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
    if(!props[index])return null;
    const action=window.PrincessPropActions[index],row=layout.accessory[index];
    const [height,u,v]=props[index];
    let anchor=handPoint({accessory:index,dress}),beltLoop;
    if(action.belt){
      const [x,y]=beltPoint(index,dress);
      beltLoop=[x,y-7];anchor=beltLoop.map((value,i)=>value+action.cord[i]);
    }
    const fit=scale=>{
      const item=mount(row,whole,scale*height*row[3]/row[4],scale*height,anchor,[u,v],action.tilt);
      if(canopyEdges[index])item.bounds=canopyEdges[index].map(uv=>onTexture(item,uv));
      if(beltLoop)item.beltLoop=beltLoop;
      return item;
    };
    const mounted=fit(1);
    const right=Math.max(...mounted.bounds.map(p=>p[0]))-anchor[0];
    const room=359-anchor[0];
    return right>room?fit(room/right):mounted;
  }
  window.PrincessWearableFit=Object.freeze({headMounts,propMount,onTexture,beltPoint,grip,handPoint});
})();
