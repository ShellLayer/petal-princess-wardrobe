/* Small watercolor prints reuse the same illustrations as the garden games. */
(() => {
  'use strict';
  const {files,loadImage}=window.PrincessRenderer;
  const {art}=window.PrincessPrimer;
  const primerStart=12+window.PrincessPlaybook.names.length;
  const picture=id=>files.primerPieces[id-primerStart];
  const styles=[
    {id:'plain',name:'原图'},
    {id:'peony',name:'花蝶',ink:'#9f4054',paper:'#fbe5d7',images:[files.playPieces[0],files.playPieces[5]]},
    {id:'bamboo',name:'竹燕',ink:'#245f55',paper:'#dcedd8',images:[picture(art.bamboo),picture(art.swallows)]},
    {id:'moon',name:'月兔',ink:'#4a507f',paper:'#eee8f5',images:[picture(art.rabbit),picture(art.fullMoon)]}
  ];

  function paint(ctx,style,main,accent){
    // Keep the original 720 x 1040 print and leave the entire figure and caption clear.
    ctx.save();
    try{
      const border=ctx.createLinearGradient(0,0,720,1040);
      border.addColorStop(0,style.ink);
      border.addColorStop(.56,style.paper);
      border.addColorStop(1,style.ink);
      ctx.fillStyle=border;
      const inner=new Path2D('M41 17 H679 Q703 17 703 41 V999 Q703 1023 679 1023 H41 Q17 1023 17 999 V41 Q17 17 41 17 Z');
      const rim=new Path2D(inner);
      rim.rect(0,0,720,1040);
      ctx.fill(rim,'evenodd');
      ctx.lineWidth=3;
      ctx.strokeStyle='#eac07d';
      ctx.stroke(inner);
      ctx.strokeStyle='#ffefbf';
      ctx.lineWidth=1.5;
      ctx.strokeRect(7,7,706,1026);
      ctx.fillStyle=style.ink;
      ctx.fillRect(19,928,682,3);
      // A pair of gilded fretwork corners runs in from the top edge.
      for(const right of [false,true]){
        ctx.save();
        if(right){ctx.translate(720,0);ctx.scale(-1,1);}
        const fret=new Path2D('M 133 26 H 50 V 43 H 71 V 26 H 26 V 71 H 43 V 50 H 26 V 133');
        ctx.lineWidth=7;ctx.strokeStyle=style.ink;ctx.stroke(fret);
        ctx.lineWidth=3;ctx.strokeStyle='#ffeeac';ctx.stroke(fret);
        ctx.restore();
      }
      ctx.shadowColor='#5e3d2438';
      ctx.shadowBlur=5;
      ctx.shadowOffsetY=3;
      ctx.drawImage(accent,568,28,118,118);
      ctx.drawImage(main,25,883,130,130);
      ctx.translate(720,0);ctx.scale(-1,1);
      ctx.drawImage(main,36,924,88,88);
    }finally{ctx.restore();}
  }

  function create(container,choose){
    let locked=true;
    function setBusy(value){
      locked=value;
      for(const button of container.children)button.disabled=locked||button.hasAttribute('aria-busy');
    }
    function reset(){
      // Defer illustrations until a photo is opened. Later photos share the image cache.
      locked=true;
      container.replaceChildren();
      for(const style of styles){
        const button=document.createElement('button');
        button.type='button';button.disabled=true;button.dataset.decor=style.id;
        button.setAttribute('aria-pressed',String(style.id==='plain'));
        let art;
        if(style.images){
          button.style.setProperty('--frame-color',style.ink);
          button.style.setProperty('--frame-paper',style.paper);
          button.setAttribute('aria-busy','true');
          const image=new Image();
          image.alt='';image.src=style.images[0];image.draggable=false;button.append(image);
          Promise.all(style.images.map(loadImage)).then(images=>{
            art=images;button.removeAttribute('aria-busy');button.disabled=locked;
          }).catch(()=>{button.hidden=true;});
        }else button.innerHTML=window.PrincessData.icon('camera');
        button.append(style.name);
        button.addEventListener('click',()=>{
          if(button.disabled||button.getAttribute('aria-pressed')==='true')return;
          if(!choose(style.id,ctx=>{if(art)paint(ctx,style,...art);}))return;
          for(const option of container.children)option.setAttribute('aria-pressed',String(option===button));
        });
        container.append(button);
      }
    }
    return {reset,setBusy};
  }
  window.PrincessPhotoDecor=Object.freeze({create});
})();
