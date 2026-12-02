/* Bend the actual woven artwork over the neckline, shoulders and forearms.
   Each transparent pixel is assigned to the front or rear before posing. */
(() => {
  'use strict';
  const M=window.PrincessWearableLandmarks;
  const mix=(a,b,t)=>a+(b-a)*t;
  const unit=x=>Math.min(1,Math.max(0,x));
  const ease=(a,b,x)=>{const t=unit((x-a)/(b-a));return t*t*(3-2*t);};
  const capes=new Set([14,15,16,17,23,29,32,33,38]);
  const collars=new Set([18,19,20,21,25,27,31,34,35,37]);
  // Finished length from the nape in rig pixels. Tassels keep their own length.
  const lengths=[0,0,0,0,0,0,249,243,233,237,253,230,223,235,121,146,161,150,
    67,76,63,68,229,95,245,70,237,72,237,140,228,75,119,149,70,113,223,73,136,179];
  const widths={14:204,15:210,16:195,17:207,23:189,29:201,32:172,33:211,38:199,
    18:159,19:155,20:158,21:153,25:159,27:155,31:163,34:155,35:151,37:157};
  function geometry(index,dress,rig){
    const cape=capes.has(index),collar=collars.has(index),stole=index===39;
    const scarf=!cape&&!collar&&!stole;
    const [neck,...tails]=M.silks[index];
    const shoulder=M.shoulders[dress+1]||M.shoulders[0];
    const skyline=M.silkTops[index];
    const height=lengths[index];
    function at(x,knots,values){
      let j=0;while(j<knots.length-2&&x>knots[j+1])j++;
      return mix(values[j],values[j+1],unit((x-knots[j])/(knots[j+1]-knots[j])));
    }
    const scarfRows=[0,.10,.23,.32,.49,.64,.76,1];
    const reach=[17,34,58,71,89,107,126,145];
    const drop=[0,8,24,39,72,108,144,height];
    function tailCenter(left,v){
      const anchors=[.28,.47,.66,.84,.96];
      let j=0;while(j<3&&v>anchors[j+1])j++;
      const side=left?0:1;
      return mix(tails[j*2+side],tails[(j+1)*2+side],unit((v-anchors[j])/(anchors[j+1]-anchors[j])));
    }
    function neutral(u,v){
      const left=u<.5,sign=left?-1:1,base=left?shoulder[2]:shoulder[3];
      const shoulderY=left?shoulder[0]:shoulder[5];
      const neckY=Math.max(211,Math.min(221,base+1));
      const width=widths[index]||(stole?112:184);
      const distance=Math.abs(u-.5);
      const neckRadius=stole?15:20;
      const radius=distance<=neck?neckRadius*distance/neck
        :mix(neckRadius,width/2,(distance-neck)/(.5-neck));
      let x=181+sign*radius;
      if(scarf){
        const centre=tailCenter(left,v);
        const actualCentre=Math.abs(centre-.5);
        const targetRadius=at(v,scarfRows,reach)+(distance-actualCentre)*155;
        const contact=ease(.035,.24,v)*ease(.018,.13,distance);
        x=mix(x,181+sign*targetRadius,contact);
        const rise=(shoulderY-241)*ease(18,60,Math.abs(x-181))*(1-ease(.32,.76,v));
        return [x,neckY+at(v,scarfRows,drop)+rise+ease(25,71,radius)*(1-ease(.15,.50,v))*4];
      }
      // Pin the top edge in each column to the actual slope of this outfit.
      // A thick fur cape and a petal collar have very different upper contours.
      const col=unit((u-.015)/.97)*32,lo=Math.min(31,Math.floor(col));
      const firstInk=mix(skyline[lo],skyline[lo+1],col-lo);
      const seam=at(radius,[0,22,42,65,87,111],[neckY,base+1,
        (left?shoulder[1]:shoulder[4])+2,shoulderY+2,shoulderY+32,shoulderY+73]);
      const offset=Math.max(-36,Math.min(25,seam-(neckY+height*firstInk)));
      const fall=1-ease(firstInk,Math.max(firstInk+.18,.95),v);
      const y=neckY+height*v+offset*fall*(stole?.28:collar?.68:.96);
      return [x,y];
    }
    function posed(u,v){
      const [x,y]=neutral(u,v);
      if(!rig)return [x,y];
      if(collar||stole)return rig.cloth(x,y);
      if(cape){
        const body=rig.body(x,y),arm=rig.cloth(x,y);
        const move=ease(29,77,Math.abs(x-181))*(1-ease(324,405,y));
        return [mix(body[0],arm[0],move),mix(body[1],arm[1],move)];
      }
      const sleeve=rig.cloth(x,y);
      if(v<.55)return sleeve;
      // Cloth below the bend hangs from the moving forearm, even when it rises.
      const left=u<.5;
      const wrap=.70+(left?.02:-.02),centre=tailCenter(left,wrap);
      const [ax,ay]=neutral(centre,wrap);
      const moving=rig.cloth(ax,ay);
      const t=ease(.53,.79,v)*ease(.025,.18,Math.abs(u-.5));
      return [mix(sleeve[0],moving[0]+x-ax,t),mix(sleeve[1],moving[1]+y-ay,t)];
    }
    function inFront(u,v,x,y){
      const r=Math.abs(x-181);
      // Rear lip passes underneath the neck. The two forward tips remain on the collarbones.
      if(v<.085&&r<21*(1-v/.12))return false;
      if(index===23&&r<22){
        const t=unit((u-.015)/.97)*32,j=Math.min(31,Math.floor(t));
        const neckline=mix(skyline[j],skyline[j+1],t-j);
        if(v<neckline+.085*(1-r/26))return false;
      }
      if(collar)return true;
      if(stole)return true;
      if(cape){
        // Upper arms emerge at the lower side opening of a cape.
        return y<313 || r<78+.38*(y-306);
      }
      const left=u<.5;
      const cross=(u-tailCenter(left,v))*(left?-1:1);
      const fold=v+cross*.62+(left?.022:-.018);
      if([6,7,36].includes(index)&&v<.16&&r<36-v*64)return false;
      // One continuous turn of cloth crosses the sleeve, then slips underneath
      // the cuff. Its free end is still visible beside the silhouette.
      return fold<.78;
    }
    return {neutral,posed,inFront};
  }
  const cache=new Map();
  const S=312,X=24,Y=3,W=362,H=724;
  function tile(image){
    const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
    const c=canvas.getContext('2d',{willReadFrequently:true});
    c.drawImage(image,X,Y,S,S);
    return c.getImageData(0,0,W,H).data;
  }
  async function make(look,source,dye,load){
    const [art,mask]=await Promise.all([load(source),dye?load(dye):null]);
    const front=tile(art),rear=new Uint8ClampedArray(front.length),weight=mask&&tile(mask);
    const colour=window.PrincessData.colorPalettes.wings[look.colors?.wings||0]?.color;
    const rgb=weight&&colour.match(/[0-9a-f]{2}/gi).map(c=>parseInt(c,16)/255);
    const P=window.PrincessPoses;
    const rig=P.articulated(look)?P.skeleton(look):null;
    const g=geometry(look.wings,look.dress,rig);
    for(let y=Y;y<Y+S;y++)for(let x=X;x<X+S;x++){
      const p=4*(y*W+x);
      if(!front[p+3])continue;
      if(rgb&&weight[p+3]){
        const luma=.2126*front[p]+.7152*front[p+1]+.0722*front[p+2];
        for(let c=0;c<3;c++){
          const low=rgb[c]*.3+.02,high=rgb[c]*.72+.28;
          front[p+c]=mix(front[p+c],255*low+luma*(high-low),weight[p+3]/255);
        }
      }
      const u=(x+.5-X)/S,v=(y+.5-Y)/S;
      if(!g.inFront(u,v,...g.neutral(u,v))){
        rear[p]=front[p];rear[p+1]=front[p+1];rear[p+2]=front[p+2];rear[p+3]=front[p+3];
        front[p+3]=0;
      }
    }
    const map=(x,y)=>g.posed((x-X)/S,(y-Y)/S);
    function render(pixels){
      const canvas=document.createElement('canvas');canvas.width=W+2*P.pad;canvas.height=H;
      P.paintMesh(canvas.getContext('2d'),pixels,[X,Y,X+S,Y+S],map,8);
      return canvas.toDataURL('image/png');
    }
    return {wornSilkBack:render(rear),wornSilkFront:render(front)};
  }
  function prepare(look,source,dye,load){
    const key=[look.wings,look.dress,look.colors?.wings||0,look.pose,look._poseFrom,look._poseT,
      look.accessory].join('/');
    if(cache.has(key))return cache.get(key);
    const work=make(look,source,dye,load).catch(error=>{cache.delete(key);throw error;});
    cache.set(key,work);if(cache.size>7)cache.delete(cache.keys().next().value);
    return work;
  }
  window.PrincessShoulderwear=Object.freeze({geometry,prepare});
})();
