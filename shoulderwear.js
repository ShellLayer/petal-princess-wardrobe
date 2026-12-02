/* Bend the actual woven artwork over the neckline, shoulders and forearms.
   Divide the fitted cloth at the actual neckline and sleeve seams. */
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
    74,83,73,78,229,108,245,77,237,79,237,147,228,82,158,153,78,156,245,80,142,199];
  const widths={14:204,15:210,16:195,17:207,23:189,29:201,32:190,33:211,38:199,
    18:159,19:155,20:158,21:153,25:159,27:155,31:163,34:155,35:172,37:157};
  const loops=new Set([6,7,36]);
  // The two streamers of a looped pibo do not take the same route around the arms.
  const outwardSide={6:1,7:-1,36:1};
  const knots=[0,.12,.25,.42,.60,.78,1];
  function at(x,positions,values){
    let i=0;while(i<positions.length-2&&x>positions[i+1])i++;
    return mix(values[i],values[i+1],unit((x-positions[i])/(positions[i+1]-positions[i])));
  }
  function sample(line,position){
    const t=Math.max(0,Math.min(line.length-1,position)),i=Math.min(line.length-2,Math.floor(t));
    return mix(line[i],line[i+1],t-i);
  }
  function geometry(index,dress){
    const cape=capes.has(index),collar=collars.has(index),stole=index===39;
    const scarf=!cape&&!collar&&!stole,loop=loops.has(index),brooch=index===12;
    const [, ...tails]=M.silks[index];
    const row=M.shoulders[dress+1]?dress+1:0;
    const shoulder=M.shoulders[row],outer=M.sleeves[row];
    const costume=window.PrincessCostumeFit[row],skyline=M.silkTops[index];
    const height=lengths[index];
    const width=widths[index]||(stole?118:loop?211:brooch?203:216);
    const drop=loop?[0,14,34,66,111,165,height]:[0,height*.11,height*.24,height*.41,height*.60,height*.78,height];
    const outerReach=[27,44,58,78,99,125,152];
    const innerReach=[27,38,45,49,48,47,54];
    // Across the centre the original weave keeps its horizontal scale. Only
    // the side panel bends towards its own route; tassels at the fastening stay slender.
    function radius(v,side,xDistance){
      const natural=xDistance*width;
      if(!scarf||v<.12)return natural;
      const strand=Math.max(.24,Math.abs(at(v,[.28,.47,.66,.84,.96],
        side===0?leftTail:rightTail)-.5));
      const floats=outwardSide[index]===(side?1:-1);
      let rail=at(v,knots,floats?outerReach:innerReach);
      if(floats){
        const y=(side?shoulder[3]:shoulder[2])+1+at(v,knots,drop);
        const elbow=181-sample(outer[side],(Math.min(y,374)-240)/8);
        rail=mix(rail,elbow+10+12*ease(.73,1,v),ease(.25,.58,v));
      }
      if(brooch)rail+=7;
      const inner=.13*width;
      let fitted=xDistance<=.13?natural:xDistance<strand
        ?mix(inner,rail,(xDistance-.13)/(strand-.13)):rail+(xDistance-strand)*width;
      if(loop){
        // Once the two tails separate, move the whole embroidered panel. The
        // bend takes place in the open space between them, not through a flower.
        const split=index===36?.51:index===7?.37:.40;
        const across=width*.81;
        const shift=rail-strand*across;
        const translated=xDistance*across+shift*ease(0,index===36?.20:.10,xDistance);
        fitted=mix(fitted,translated,ease(split,split+.11,v));
      }
      return mix(natural,fitted,ease(.12,.49,v));
    }
    const leftTail=tails.filter((_,i)=>i%2===0),rightTail=tails.filter((_,i)=>i%2===1);
    function neutral(u,v){
      const side=u<.5?0:1,sign=side?1:-1,d=Math.abs(u-.5);
      const r=radius(v,side,d),x=181+sign*r;
      const base=side?shoulder[3]:shoulder[2],mid=side?shoulder[4]:shoulder[1],tip=side?shoulder[5]:shoulder[0];
      const neckY=base+1;
      const surface=at(r,[0,22,42,65,90,113],[neckY,base+1,mid+1,tip+1,tip+29,tip+62]);
      const first=sample(skyline,unit((u-.015)/.97)*32);
      // Seat the weave at the shoulder, preserving the asymmetric hem and the
      // rounded outer edge of a fur cape instead of flattening every column.
      const contact=ease(15,40,r)*(1-ease(70,108,r));
      const adjust=Math.max(-17,Math.min(24,surface-neckY-at(first,knots,drop)))*contact;
      let y=neckY+at(v,knots,drop)+adjust*(1-ease(first,Math.max(first+.24,.77),v));
      if(stole)y+=3*sign*ease(.35,1,v);
      return [x,y];
    }
    function frontAmount(u,v,x,y){
      const side=x<181?0:1,r=Math.abs(x-181);
      const lip=index===23?sample(skyline,unit((u-.015)/.97)*32)+.055:
        loop||stole?.115:brooch?.055:collar?.14:.12;
      const neckRadius=loop?33:stole?20:21;
      const nape=1-(1-ease(neckRadius-4,neckRadius+2,r))*(1-ease(lip-.012,lip+.012,v));
      if(collar||y<268||y>costume[5]+2)return nape;
      // The free end may be in front of the bodice, under a sleeve, or visible
      // in open air. Follow the particular garment's outer and inner sleeve edges.
      const hem=sample(costume[6+side],(y-230)/6);
      const outside=sample(outer[side],(y-240)/8);
      const floats=outwardSide[index]===(side?1:-1);
      const under=floats?ease(349,389,y):ease(cape?291:305,cape?353:370,y);
      const edge=mix(outside-2,hem,under);
      const lateral=side?362-x:x;
      return Math.min(nape,ease(edge-1,edge+1,lateral));
    }
    return {neutral,frontAmount,inFront:(u,v,x,y)=>frontAmount(u,v,x,y)>=.5};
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
    const pixels=tile(art),weight=mask&&tile(mask);
    const colour=window.PrincessData.colorPalettes.wings[look.colors?.wings||0]?.color;
    if(weight&&colour){
      const rgb=colour.match(/[0-9a-f]{2}/gi).map(c=>parseInt(c,16)/255);
      for(let p=0;p<pixels.length;p+=4){
        if(!pixels[p+3]||!weight[p+3])continue;
        const luma=.2126*pixels[p]+.7152*pixels[p+1]+.0722*pixels[p+2];
        for(let c=0;c<3;c++){
          const low=rgb[c]*.3+.02,high=rgb[c]*.72+.28;
          pixels[p+c]=mix(pixels[p+c],255*low+luma*(high-low),weight[p+3]/255);
        }
      }
    }
    const P=window.PrincessPoses,g=geometry(look.wings,look.dress);
    const canvas=document.createElement('canvas');canvas.width=W+2*P.pad;canvas.height=H;
    const ctx=canvas.getContext('2d');
    const back=P.paintMesh(ctx,pixels,[X,Y,X+S,Y+S],(x,y)=>g.neutral((x-X)/S,(y-Y)/S),6,
      (sx,sy,x,y)=>g.frontAmount((sx-X)/S,(sy-Y)/S,x,y));
    const wornSilkFront=canvas.toDataURL('image/png');
    ctx.putImageData(back,0,0);
    return {wornSilkBack:canvas.toDataURL('image/png'),wornSilkFront};
  }
  function prepare(look,source,dye,load){
    const key=[look.wings,look.dress,look.colors?.wings||0].join('/');
    if(cache.has(key))return cache.get(key);
    const work=make(look,source,dye,load).catch(error=>{cache.delete(key);throw error;});
    cache.set(key,work);if(cache.size>7)cache.delete(cache.keys().next().value);
    return work;
  }
  function framing(index,dress){
    if(index<=5){
      const row=window.PrincessAdornmentLayout.wings[index];
      return row?[[row[1],row[2]],[row[1]+row[3],row[2]+row[4]]]:[[97,206],[265,309]];
    }
    const g=geometry(index,dress),points=[];
    // The tails can reach around either elbow. Follow the warped outer edges
    // down to the hem, including asymmetric capes and the end of a stole.
    for(let i=0;i<=24;i++)points.push(g.neutral(0,i/24),g.neutral(1,i/24));
    return points;
  }
  window.PrincessShoulderwear=Object.freeze({geometry,prepare,framing});
})();
