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
  const stickers=[
    {id:'peony',name:'牡丹',src:files.playPieces[0],x:105,y:220},
    {id:'butterfly',name:'蝴蝶',src:files.playPieces[5],x:615,y:300},
    {id:'rabbit',name:'小兔',src:picture(art.rabbit),x:615,y:780}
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

  function stickerPlaces(foreground){
    // Sample just the margin of a tiny copy. Avoid the frame ornaments, feet and caption.
    const mini=document.createElement('canvas');mini.width=72;mini.height=93;
    const ctx=mini.getContext('2d');
    ctx.drawImage(foreground,0,0,72,93);
    const pixels=ctx.getImageData(0,0,72,93).data;
    const corners=[[105,220],[615,758],[616,245],[101,740],[100,394],[615,414],[100,572],[615,586]];
    const spots=corners.map(([x,y])=>{
      let covered=0;
      for(let j=Math.round(y/10)-6;j<=Math.round(y/10)+6;j++){
        for(let i=Math.round(x/10)-6;i<=Math.round(x/10)+6;i++){
          if(pixels[(j*72+i)*4+3]>40)covered++;
        }
      }
      return {x,y,covered};
    });
    const open=spots.filter(spot=>spot.covered<27);
    return open.length>=3?open:spots.sort((a,b)=>a.covered-b.covered).slice(0,3);
  }

  function cutout(image){
    const stamp=document.createElement('canvas');stamp.width=stamp.height=150;
    const ctx=stamp.getContext('2d');
    const size=132/Math.max(image.naturalWidth,image.naturalHeight);
    const w=image.naturalWidth*size,h=image.naturalHeight*size;
    // A paper edge keeps the illustrations legible in both bright and dark scenes.
    for(let i=0;i<16;i++){
      const angle=i*Math.PI/8;
      ctx.drawImage(image,75-w/2+5*Math.cos(angle),75-h/2+5*Math.sin(angle),w,h);
    }
    ctx.globalCompositeOperation='source-in';ctx.fillStyle='#fffdf5';ctx.fillRect(0,0,150,150);
    ctx.globalCompositeOperation='source-over';ctx.drawImage(image,75-w/2,75-h/2,w,h);
    return stamp;
  }

  function create(container,choose,guide){
    const preview=document.getElementById('photo-preview'),title=document.getElementById('photo-title');
    const toggle=document.createElement('button');
    toggle.type='button';toggle.id='photo-mode';toggle.setAttribute('aria-controls',container.id);
    title.before(toggle);
    const stamps=new Map();
    let locked=true,editing=false,frame,places,marks=[],history=[],frameButtons,stickerButtons;
    let explainedMove=false;

    function setBusy(value){
      locked=value;
      toggle.disabled=locked;
      for(const b of container.children)b.disabled=locked||b.hasAttribute('aria-busy')||(b.id==='sticker-undo'&&!history.length);
    }

    function draw(next,items){
      const key=[next.id,...items.map(m=>m.id+'-'+m.place).sort()].join('|');
      return choose(key,(ctx,foreground)=>{
        ctx.save();
        ctx.shadowColor='#51281350';ctx.shadowBlur=6;ctx.shadowOffsetY=4;
        for(const item of items){
          const {x,y}=places[item.place];
          ctx.drawImage(stamps.get(item.id),x-75,y-75);
        }
        ctx.restore();
        ctx.drawImage(foreground,0,0);
        if(next.images)paint(ctx,next,...next.images);
      });
    }

    function update(){
      for(const button of frameButtons)button.setAttribute('aria-pressed',String(button.dataset.decor===frame.id));
      for(const b of stickerButtons||[]){
        if(b.dataset.sticker)b.setAttribute('aria-pressed',String(marks.some(m=>m.id===b.dataset.sticker)));
      }
      const canMove=editing&&marks.length>0;
      title.textContent=editing?(canMove?'点照片挪一挪':'给照片贴一贴'):'给照片选个相框';
      preview.classList.toggle('movable',canMove);
      if(canMove){
        preview.setAttribute('role','button');preview.tabIndex=0;
        preview.setAttribute('aria-label','挪动刚贴的贴纸');
      }else{
        preview.removeAttribute('role');preview.removeAttribute('tabindex');preview.removeAttribute('aria-label');
      }
      setBusy(locked);
    }
    function nearest(x,y,freeOnly){
      let bestDistance=Infinity,target;
      places.forEach((p,i)=>{
        if(freeOnly&&marks.some(m=>m.place===i))return;
        const distance=Math.hypot(p.x-x,p.y-y);
        if(distance<bestDistance){bestDistance=distance;target=i;}
      });
      return target;
    }
    function change(items,undo=false){
      if(locked||!draw(frame,items))return;
      if(undo)history.pop();
      else{
        history.push(marks);
        if(history.length>24)history.shift();
      }
      const added=items.length>marks.length;
      marks=items;
      update();
      if(!undo&&added&&!explainedMove){explainedMove=true;guide('move');}
      else if(!marks.length)guide('stop');
    }
    function stickerButton(sticker){
      const b=document.createElement('button');
      b.type='button';b.dataset.sticker=sticker.id;
      b.setAttribute('aria-label',sticker.name);
      const icon=new Image();icon.alt='';icon.draggable=false;icon.src=sticker.src;
      b.append(icon,sticker.name);
      b.setAttribute('aria-busy','true');
      loadImage(sticker.src).then(img=>{
        if(!stamps.has(sticker.id))stamps.set(sticker.id,cutout(img));
        b.removeAttribute('aria-busy');b.disabled=locked;
      }).catch(()=>{b.hidden=true;});
      b.onclick=()=>{
        const rest=marks.filter(m=>m.id!==sticker.id);
        if(rest.length===marks.length){
          const place=nearest(sticker.x,sticker.y,true);
          rest.push({id:sticker.id,place});
        }
        change(rest);
      };
      return b;
    }
    function frameButton(style){
      const button=document.createElement('button');
      button.type='button';button.dataset.decor=style.id;
      button.setAttribute('aria-label',style.name);
      const selection={id:style.id};
      if(style.images){
        button.style.setProperty('--frame-color',style.ink);
        button.style.setProperty('--frame-paper',style.paper);
        button.setAttribute('aria-busy','true');
        const image=new Image();
        image.alt='';image.src=style.images[0];image.draggable=false;button.append(image);
        Promise.all(style.images.map(loadImage)).then(images=>{
          Object.assign(selection,style,{images});
          button.removeAttribute('aria-busy');button.disabled=locked;
        }).catch(()=>{button.hidden=true;});
      }else button.innerHTML=window.PrincessData.icon('camera');
      button.append(style.name);
      button.onclick=()=>{
        if(frame.id===style.id||!draw(selection,marks))return;
        frame=selection;update();
      };
      return button;
    }

    function showTools(stick){
      editing=stick;
      if(stick&&!stickerButtons){
        const undo=document.createElement('button');
        undo.type='button';undo.id='sticker-undo';undo.innerHTML=window.PrincessData.icon('undo')+'撤销';
        undo.onclick=()=>{if(history.length)change(history.at(-1),true);};
        stickerButtons=[...stickers.map(stickerButton),undo];
      }
      container.replaceChildren(...(stick?stickerButtons:frameButtons));
      container.setAttribute('aria-label',stick?'选择贴纸':'选择相框');
      toggle.innerHTML=window.PrincessData.icon(stick?'camera':'flower')+(stick?'相框':'贴纸');
      update();
    }
    toggle.onclick=()=>{
      showTools(!editing);
      guide(editing?(marks.length?'move':'start'):'stop');
    };
    function move(target){
      if(!editing||locked||!marks.length)return;
      const last=marks.at(-1);
      if(last.place===target)return;
      change(marks.map(m=>{
        if(m===last)return {...m,place:target};
        if(m.place===target)return {...m,place:last.place};
        return m;
      }));
    }
    preview.addEventListener('click',event=>{
      if(!editing||locked||!marks.length)return;
      const rect=preview.getBoundingClientRect();
      const x=(event.clientX-rect.left)*720/rect.width,y=(event.clientY-rect.top)*1040/rect.height;
      move(nearest(x,y,false));
    });
    preview.addEventListener('keydown',event=>{
      if(!editing||locked||!marks.length||!['Enter',' '].includes(event.key))return;
      event.preventDefault();
      move((marks.at(-1).place+1)%places.length);
    });
    function reset(){
      locked=true;marks=[];history=[];frame=styles[0];
      frameButtons=styles.map(frameButton);stickerButtons=null;
      showTools(false);
    }
    function ready(foreground){
      places=stickerPlaces(foreground);
      setBusy(false);
    }
    return {reset,setBusy,ready};
  }
  window.PrincessPhotoDecor=Object.freeze({create});
})();
