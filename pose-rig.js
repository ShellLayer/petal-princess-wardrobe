/* Original paper doll coordinates. The mesh below shapes only the loose silk. */
(() => {
  'use strict';
  const W=362,H=724,pad=100;
  const F=window.PrincessWearableFit;
  const matrix=m=>'matrix('+m.map(x=>Number(x.toFixed(5))).join(' ')+')';
  function hand(look,id,side='right'){
    const [x,y]=F.handPoint(look,side);return {x,y};
  }
  function detailBounds(look){
    const mount=F.propMount(look.accessory,look.dress);
    const anchor=mount?.beltLoop||F.handPoint(look);
    const points=[anchor,...(mount?.bounds||[])];
    // Include the wrist and fingertips that hold a handle or carrying loop.
    if(!mount?.beltLoop)points.push([anchor[0]-22,anchor[1]-25],[anchor[0]+15,anchor[1]+13]);
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
    return {x:(left+right)/2,y:(top+bottom)/2,width:right-left,height:bottom-top};
  }
  function paintMesh(ctx,src,box,map,spacing,frontAt){
    const outWidth=ctx.canvas.width;
    const frame=ctx.createImageData(outWidth,H),dest=frame.data;
    const back=frontAt?ctx.createImageData(outWidth,H):null,rear=back?.data;
    const [xl,yt,xr,yb]=box;
    function tri(s0,s1,s2){
      const [[x0,y0],[x1,y1],[x2,y2]]=[s0[2],s1[2],s2[2]];
      const ax=x1-x0,ay=y1-y0,bx=x2-x0,by=y2-y0,det=ax*by-ay*bx;
      if(Math.abs(det)<.001)return;
      const loY=Math.max(0,Math.floor(Math.min(y0,y1,y2))),hiY=Math.min(H-1,Math.ceil(Math.max(y0,y1,y2)));
      const loX=Math.max(-pad,Math.floor(Math.min(x0,x1,x2))),hiX=Math.min(outWidth-pad-1,Math.ceil(Math.max(x0,x1,x2)));
      for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){
        const u=((x+.5-x0)*by-(y+.5-y0)*bx)/det,v=(ax*(y+.5-y0)-ay*(x+.5-x0))/det;
        if(u<-.00001||v<-.00001||u+v>1.00001)continue;
        const sx=s0[0]+(s1[0]-s0[0])*u+(s2[0]-s0[0])*v-.5,sy=s0[1]+(s1[1]-s0[1])*u+(s2[1]-s0[1])*v-.5;
        const xx=Math.min(W-2,Math.max(0,Math.floor(sx))),yy=Math.min(H-2,Math.max(0,Math.floor(sy)));
        const fx=Math.max(0,Math.min(1,sx-xx)),fy=Math.max(0,Math.min(1,sy-yy)),p=4*(yy*W+xx),q=p+4*W;
        const a0=(1-fx)*(1-fy)*src[p+3],a1=fx*(1-fy)*src[p+7],a2=(1-fx)*fy*src[q+3],a3=fx*fy*src[q+7],alpha=a0+a1+a2+a3;
        if(alpha<.75)continue;
        const off=4*(y*outWidth+x+pad);
        const front=frontAt?frontAt(sx+.5,sy+.5,x+.5,y+.5):1;
        const ink=front===0?rear:dest;
        for(let c=0;c<3;c++)ink[off+c]=(src[p+c]*a0+src[p+4+c]*a1+src[q+c]*a2+src[q+4+c]*a3)/alpha;
        dest[off+3]=alpha*front;
        if(rear){
          // Split coverage after sampling. Where there is no sleeve between
          // layers, source-over reconstructs the original translucent silk.
          if(front>0&&front<1){
            for(let c=0;c<3;c++)rear[off+c]=ink[off+c];
          }
          const near=dest[off+3];
          rear[off+3]=front===1||near===255?0:255*(alpha-near)/(255-near);
        }
      }
    }
    let old;
    for(let y=yt;;y=Math.min(y+spacing,yb)){
      const row=[];
      for(let x=xl;;x=Math.min(x+spacing,xr)){row.push([x,y,map(x,y)]);if(x===xr)break;}
      if(old)for(let i=1;i<row.length;i++){
        tri(old[i-1],old[i],row[i-1]);tri(old[i],row[i],row[i-1]);
      }
      old=row;if(y===yb)break;
    }
    ctx.putImageData(frame,0,0);
    return back;
  }
  window.PrincessPoses=Object.freeze({matrix,pad,hand,detailBounds,paintMesh});
})();
