/* Mounts are measured in the unposed doll's 362 x 724 drawing. The same
   transforms are used for screen, photo, and the outside edges of a pose. */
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
      return [fit(whole,w,[180+(rx+lx-362)*.10,crown+5],[.5,.87],(ry-ly)*.035,
        false,'all',0,Math.min(61,w*aspect))];
    }
    const w=headWidth*(bands[index]||.9);
    if(index===2||index===46||index===50)
      return [fit(whole,w,[180,crown+12],[.5,.78],(ry-ly)*.045,false,'circlet',.33,w*.34)];
    return [fit(whole,w,[181,crown+28],[.5,.82],(ry-ly)*.035,false,'all',0,w*aspect*.80)];
  }

  // Height in doll pixels, exact grasp on the artwork (u,v), angle from
  // vertical, and the fraction of a wrist turn transmitted to the object.
  // Suspended objects stay vertical. Stems, fan ribs and brushes turn in hand.
  const props=[null,
    [98,.56,.86,-17,.60],[94,.51,.86,-11,.60],[81,.54,.85,-23,.48],
    [121,.50,.96,-9,.10],[94,.50,.88,-21,.58],[111,.51,.84,-22,.50],
    [107,.50,.85,-16,.50],[112,.51,.84,-28,.48],[61,.51,1.13,-29,.46],
    [63,.50,1.12,-20,.50],[68,.46,.051,0,0],[75,.49,.045,0,0],
    [68,.50,.047,0,0],[128,.50,.88,-22,.28],[105,.49,.88,-27,.70],
    [74,.56,.83,-30,.53],[74,.49,.68,-27,.52],[101,.50,.85,-21,.52],
    [85,.46,.84,-30,.53],[95,.50,.87,-17,.50],[53,.51,.049,0,0],
    [65,.77,.83,-16,.27],[68,.50,.86,-28,.62],[80,.52,.57,-123,.52],
    [66,.80,.89,-21,.39],[48,.50,.048,0,0],[77,.52,1.16,-24,.24],
    [47,.76,.86,-9,.32],[43,.50,.054,0,0],[102,.50,.85,-27,.47],
    [63,.51,1.12,-32,.46],[67,.56,.055,0,0],[48,.45,.048,1,0],
    [119,.68,.88,-16,.30],[81,.48,.92,-29,.31],[40,.52,.052,0,0],
    [59,.78,.84,-12,.29],[86,.50,.87,-15,.56],[100,.21,.60,-57,.40],
    [89,.50,.87,-21,.54],[54,.50,.04,0,0],[103,.50,.84,-24,.47],
    [74,.51,.85,-36,.60],[38,.51,.054,0,0],[51,.51,.043,0,0],
    [58,.49,.048,0,0],[63,.49,.64,-57,.53],[109,.50,.84,-19,.49],
    [46,.54,.046,0,0],[52,.50,.04,0,0],[58,.49,.049,0,0]
  ];
  const fanIds=new Set([6,7,8,9,10,30,31,42,48]);
  const cradleIds=new Set([22,28,37]);
  function grip(index){
    const p=props[index];if(!p)return null;
    if(cradleIds.has(index))return {type:'cradle',x:310,y:402};
    if(!p[4])return {type:'suspended',x:318,y:415};
    if(fanIds.has(index))return {type:'fan',x:316,y:406};
    return {type:'handle',x:315,y:405};
  }
  function propMount(index,dress,wrist){
    const p=props[index],row=layout.accessory[index];if(!row||!p)return null;
    const [height,u,v,angle,wristShare]=p;
    const [dx,dy]=window.PrincessData.handOffsetFor(dress);
    const g=grip(index),hand=[g.x+dx,g.y+dy];
    const anchor=wrist?point(wrist,...hand):hand;
    const turn=wrist?Math.atan2(wrist[1],wrist[0])/rad:0;
    const w=height*row[3]/row[4];
    const fitted=mount(row,whole,w,height,anchor,[u,v],angle+turn*wristShare);
    if(wrist)return fitted;
    const extent=Math.max(...fitted.bounds.map(p=>p[0]))-hand[0];
    const scale=extent>0?Math.min(1,(359-hand[0])/extent):1;
    return scale===1?fitted:mount(row,whole,w*scale,height*scale,anchor,[u,v],angle);
  }
  window.PrincessWearableFit=Object.freeze({headMounts,propMount,grip,cradle:index=>cradleIds.has(index)});
})();
