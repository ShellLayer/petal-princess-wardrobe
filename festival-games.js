/* The same dressed figure, hand anchor and stage layout are used for play and photographs. */
(() => {
  'use strict';
  const D=window.PrincessData, R=window.PrincessRenderer;
  const games={
    kiteFlight:{name:'放纸鸢',hint:'挑一只纸鸢，试试放线和收线。',group:'festival',cover:4,finish:'我们把纸鸢放上天啦。'},
    sleeveDance:{name:'踏歌起舞',hint:'选三个舞步，请小公主跳给你看。',group:'festival',cover:0,finish:'谢谢大家来看我跳舞。'}
  };
  const welcome='想放纸鸢，还是跳支舞？';
  const kites=['燕子纸鸢','蝴蝶纸鸢','金鱼纸鸢'];
  const steps={sleeves:'舒袖',step:'踏歌',turn:'侧身回望',bow:'行礼'};
  const isGame=kind=>Object.hasOwn(games,kind);
  function createRound(kind){
    if(kind==='kiteFlight')return {kind,kite:null,level:0,flown:false};
    return {kind,steps:[],selected:null,pose:null,playing:false,paused:false,beat:0};
  }
  function photoPose(r,wardrobePose){
    if(r?.kind==='kiteFlight')return r.kite===null?(wardrobePose||'stand'):'kite';
    return r?.pose||wardrobePose||'stand';
  }
  function promptFor(r){
    if(r.kind==='kiteFlight'){
      if(r.kite===null)return '挑一只喜欢的纸鸢。';
      if(r.level===0)return '迎着风，举起纸鸢。';
      return r.level===3?'纸鸢飞得真高。':'纸鸢飞起来了。点放线，让它飞高一点。';
    }
    if(r.playing||r.paused)return '来跳我们编的舞。';
    if(r.steps.length===3&&r.selected===null)return '舞步排好啦。点开始表演。';
    return r.steps.length?'再选一个舞步。':'选三个舞步，排一支自己的舞。';
  }
  function stage(kind,w,h){
    const dance=kind==='sleeveDance';
    const width=Math.min(w*(dance?.68:.55),h*(dance?.44:.415));
    const foot=h*.960;
    const cx=w*(dance?.50:.68);
    return {width,height:2*width,x:cx-width/2,y:foot-2*width,cx,foot};
  }
  // Each height has enough clearance for the artwork and its long paper tail.
  function kiteBox(level,w,h){
    const [x,y,size]=[[.34,.68,.26],[.34,.49,.32],[.27,.33,.30],[.24,.205,.268]][level];
    const side=Math.min(w*size,h*(level===3?.35:.44));
    return {cx:w*x,cy:h*y,side};
  }
  function kiteLine(look,actor,box){
    const hand=R.poseHand(look,'kite','left');
    const x=actor.x+hand.x*actor.width/362, y=actor.y+hand.y*actor.height/724;
    const tipX=box.cx, tipY=box.cy-box.side*.05;
    const dx=tipX-x, dy=tipY-y;
    const sag=Math.min(actor.width*.2,Math.abs(dx)*.25);
    return [x,y,x+dx*.30,y+dy*.22+sag,x+dx*.72,y+dy*.68+sag,tipX,tipY];
  }
  function fitImage(image,x,y,w,h){
    const scale=Math.min(w/image.naturalWidth,h/image.naturalHeight);
    const width=image.naturalWidth*scale,height=image.naturalHeight*scale;
    return [x+(w-width)/2,y+(h-height)/2,width,height];
  }
  function kiteUrl(index){return R.files.festivalArt[index];}
  function curtainUrl(){return R.files.festivalArt[3];}
  // The brocade valance, tassels and foot mouldings keep their drawn proportions.
  // Only the straight lengths of the two posts extend on a portrait stage.
  function curtainBands(w,h){
    const width=Math.min(w,h*1.95),scale=width/1080,x=(w-width)/2;
    const top=328*scale,foot=30*scale,bottom=h*.975;
    return [
      {srcY:0,srcH:328,x,y:0,width,height:top},
      {srcY:328,srcH:182,x,y:top,width,height:bottom-top-foot},
      {srcY:510,srcH:30,x,y:bottom-foot,width,height:foot}
    ];
  }
  function shadowGeometry(actor){
    return {x:actor.cx,y:actor.foot-actor.height*.045,rx:actor.width*.28,ry:actor.width*.043};
  }
  async function drawPhoto(ctx,r,look,doll,w,h){
    const actor=stage(r.kind,w,h);
    ctx.save();
    try{
      if(r.kind==='sleeveDance'){
        const curtain=await R.loadImage(curtainUrl());
        for(const b of curtainBands(w,h))ctx.drawImage(curtain,0,b.srcY,1080,b.srcH,b.x,b.y,b.width,b.height);
      }
      const s=shadowGeometry(actor);
      ctx.fillStyle='rgba(73,55,41,.23)';ctx.beginPath();ctx.ellipse(s.x,s.y,s.rx,s.ry,0,0,Math.PI*2);ctx.fill();
      if(r.kind==='kiteFlight'&&r.kite!==null){
        const box=kiteBox(r.level,w,h),line=kiteLine(look,actor,box),kite=await R.loadImage(kiteUrl(r.kite));
        ctx.beginPath();ctx.moveTo(line[0],line[1]);ctx.bezierCurveTo(...line.slice(2));
        ctx.lineWidth=2.3;ctx.strokeStyle='#71543d';ctx.stroke();
        ctx.drawImage(kite,...fitImage(kite,box.cx-box.side/2,box.cy-box.side/2,box.side,box.side));
      }
      ctx.drawImage(doll,actor.x,actor.y,actor.width,actor.height);
    }finally{ctx.restore();}
  }
  const reduced=()=>document.body.classList.contains('quiet')||matchMedia('(prefers-reduced-motion: reduce)').matches;
  const svgNs='http://www.w3.org/2000/svg';
  function svgNode(name,attrs){
    const node=document.createElementNS(svgNs,name);
    for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
    return node;
  }
  function image(source){
    const img=new Image();img.alt='';img.draggable=false;
    if(source)img.src=source;
    return img;
  }
  function posedThumbnail(look,pose){
    const img=image();
    R.poseImage(look,pose).then(source=>{img.src=source;}).catch(()=>{});
    return img;
  }
  const symbols={
    rise:'<path d="M12 20V4m-7 7 7-7 7 7"/>',
    down:'<path d="M12 4v16m7-7-7 7-7-7"/>',
    play:'<path d="m7 4 13 8-13 8z" fill="currentColor" stroke="none"/>',
    pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
    change:'<path d="M5 7h13l-3-3m4 13H6l3 3M4 7v5m16 5v-5"/>',
    finish:'<path d="m5 13 5 5L20 6"/>',
    undo:'<path d="M9 5 4 9l5 5M5 9h8a6 6 0 0 1 0 12"/>'
  };
  function actionIcon(key){
    if(!symbols[key])return D.icon(key);
    return '<svg viewBox="0 0 24 24" aria-hidden="true">'+symbols[key]+'</svg>';
  }
  function cover(id,look){
    return id==='sleeveDance'?posedThumbnail(look,'sleeves'):image(kiteUrl(0));
  }
  function mount(ui,sound){
    const {field,controls,feedback,prompt,button,el}=ui;
    const actorNode=document.getElementById('outing-princess');
    // This layer is immediately behind the child so the end of the line sits under her fingers.
    const backdrop=el('div','festival-scenery');
    backdrop.setAttribute('aria-hidden','true');backdrop.hidden=true;
    field.insertBefore(backdrop,actorNode);
    let timer=0,flight=0,flightBox=null,sceneRound=null,visualKey='',stepMotion=null;
    let stageSvg,thread,kite,shade,curtains,animatedBeat=null;
    function cancelFlight(){cancelAnimationFrame(flight);flight=0;}
    function clearClock(){
      clearTimeout(timer);timer=0;
      stepMotion?.cancel();stepMotion=null;
    }
    function clearScene(){
      clearClock();cancelFlight();sceneRound=null;flightBox=null;visualKey='';animatedBeat=null;
      backdrop.replaceChildren();backdrop.hidden=true;
      delete field.dataset.festivalPose;
    }
    function makeScene(r){
      clearScene();sceneRound=r;
      stageSvg=svgNode('svg',{width:'100%',height:'100%','aria-hidden':'true'});
      if(r.kind==='sleeveDance'){
        const defs=svgNode('defs',{});
        defs.append(svgNode('image',{href:curtainUrl(),id:'festival-arch-art',width:1080,height:540}));
        stageSvg.append(defs);
        curtains=Array.from({length:3},()=>{
          const section=svgNode('svg',{class:'festival-curtain',preserveAspectRatio:'none',overflow:'hidden'});
          section.append(svgNode('use',{href:'#festival-arch-art'}));stageSvg.append(section);
          return section;
        });
      }
      shade=svgNode('ellipse',{fill:'rgba(73,55,41,.23)'});stageSvg.append(shade);
      if(r.kind==='kiteFlight'){
        thread=svgNode('path',{class:'festival-line',fill:'none',stroke:'#71543d','stroke-width':'1.65','stroke-linecap':'round'});
        kite=svgNode('image',{class:'festival-flying-kite',preserveAspectRatio:'xMidYMid meet'});
        stageSvg.append(thread,kite);
      }
      backdrop.replaceChildren(stageSvg);backdrop.hidden=false;
    }
    function drawFlight(box,look,actor){
      flightBox=box;
      const line=kiteLine(look,actor,box);
      thread.setAttribute('d','M'+line.slice(0,2).join(' ')+' C'+line.slice(2).join(' '));
      kite.setAttribute('x',box.cx-box.side/2);kite.setAttribute('y',box.cy-box.side/2);
      kite.setAttribute('width',box.side);kite.setAttribute('height',box.side);
    }
    function paint(r){
      if(sceneRound!==r)makeScene(r);
      const w=field.clientWidth,h=field.clientHeight;if(!w||!h)return;
      const key=[w,h,r.kite,r.level].join('/');
      if(key===visualKey)return;
      const resizing=stageSvg.getAttribute('viewBox')!=='0 0 '+w+' '+h;
      visualKey=key;stageSvg.setAttribute('viewBox','0 0 '+w+' '+h);
      const actor=stage(r.kind,w,h),s=shadowGeometry(actor);
      for(const name of ['x','y','width','height'])field.style.setProperty('--festival-'+name,actor[name]+'px');
      for(const [name,val] of Object.entries({cx:s.x,cy:s.y,rx:s.rx,ry:s.ry}))shade.setAttribute(name,val);
      if(r.kind==='sleeveDance'){
        curtainBands(w,h).forEach((b,i)=>{
          const section=curtains[i];
          section.setAttribute('viewBox','0 '+b.srcY+' 1080 '+b.srcH);
          for(const prop of ['x','y','width','height'])section.setAttribute(prop,b[prop]);
          section.style.width=b.width+'px';section.style.height=b.height+'px';
        });return;
      }
      cancelFlight();
      if(r.kite===null){
        thread.setAttribute('visibility','hidden');kite.setAttribute('visibility','hidden');flightBox=null;return;
      }
      const source=kiteUrl(r.kite);
      const changed=kite.getAttribute('href')!==source;
      if(changed)kite.setAttribute('href',source);
      thread.setAttribute('visibility','visible');kite.setAttribute('visibility','visible');
      const look=ui.getLook(),next=kiteBox(r.level,w,h);
      if(changed||!flightBox||resizing||reduced()||document.hidden){drawFlight(next,look,actor);return;}
      const from=flightBox,started=performance.now();
      function move(now){
        const t=Math.min(1,(now-started)/510),ease=t*t*(3-2*t);
        const tween=key=>from[key]+(next[key]-from[key])*ease;
        drawFlight({cx:tween('cx'),cy:tween('cy'),side:tween('side')},look,actor);
        flight=t<1?requestAnimationFrame(move):0;
      }
      flight=requestAnimationFrame(move);
    }
    new ResizeObserver(()=>{if(sceneRound&&ui.getRound()===sceneRound&&!field.hidden)paint(sceneRound);}).observe(field);
    function action(name,label,icon,primary=false){
      const b=button(name,null,'festival-action'+(primary?' primary':''),label);
      b.innerHTML=actionIcon(icon);b.append(el('span','',label));return b;
    }
    function moves(r,done){
      const strip=el('div','festival-score');strip.setAttribute('role','group');strip.setAttribute('aria-label','我的三个舞步');
      const look=ui.getLook();
      for(let i=0;i<3;i++){
        const id=r.steps[i],name=id?'第'+(i+1)+'步 '+steps[id]:'等待第'+(i+1)+'个舞步';
        const b=button('dance-slot',i,'festival-slot',name);
        const active=r.playing||r.paused?i===r.beat:r.selected===i;
        b.disabled=!id||r.playing;b.setAttribute('aria-pressed',String(active));
        const dot=el('span','festival-count',String(i+1));dot.setAttribute('aria-hidden','true');b.append(dot);
        if(id)b.append(posedThumbnail(look,id),el('span','',steps[id]));
        else{b.append(el('span','festival-empty','＋'));}
        strip.append(b);
      }
      controls.append(strip);
      if(done)return;
      if(r.playing||r.paused){
        controls.append(action(r.playing?'dance-pause':'dance-resume',r.playing?'暂停表演':'接着跳',r.playing?'pause':'play',true));
        if(r.paused)controls.append(action('dance-edit','重新编舞','change'));
        return;
      }
      const grid=el('div','festival-moves');
      for(const [id,name] of Object.entries(steps)){
        const b=button('dance-add',id,'festival-dance-card',name);
        b.disabled=r.steps.length===3&&r.selected===null;
        b.append(posedThumbnail(look,id),el('span','',name));grid.append(b);
      }
      controls.append(grid);
      const row=el('div','festival-actions');
      const undo=action('dance-undo','撤回一步','undo');undo.disabled=!r.steps.length;
      const play=action('dance-play','开始表演','play',true);play.disabled=r.steps.length!==3;
      row.append(undo,play);controls.append(row);
    }
    function fly(r){
      if(r.kite===null){
        const choices=el('div','festival-kite-choices');
        kites.forEach((name,i)=>{
          const b=button('kite-pick',i,'festival-kite-card',name);
          b.append(image(kiteUrl(i)),el('span','',name));choices.append(b);
        });controls.append(choices);return;
      }
      const row=el('div','festival-actions');
      if(r.level===0){
        row.append(action('kite-launch','迎风放飞','paper-kite',true));
      }else{
        const up=action('kite-out','放线','rise',true);up.disabled=r.level===3;
        row.append(up,action('kite-in','收线','down'));
      }
      controls.append(row);
      const extra=el('div','festival-actions secondary');
      extra.append(action('kite-change','换只纸鸢','change'));
      if(r.flown)extra.append(action('kite-finish','收好纸鸢','finish'));
      controls.append(extra);
    }
    function render(r,done){
      if(!done)prompt.textContent=promptFor(r);
      if(r.kind==='sleeveDance')moves(r,done);
      else if(!done)fly(r);
      if(r.message)feedback.textContent=r.message;
      const listen=action('festival-listen','听玩法','sound-on');listen.classList.add('festival-listen');controls.append(listen);
    }
    function change(r,message,spoken){
      r.message=message||'';ui.refresh();
      if(spoken)ui.speak(spoken);
    }
    function suspend(){
      clearClock();cancelFlight();
      const r=ui.getRound();
      if(r?.kind==='kiteFlight'){visualKey='';}
      if(r?.kind==='sleeveDance'&&r.playing){
        r.playing=false;r.paused=true;r.message='表演暂停了';ui.refresh();
      }
    }
    async function showActor(r,look,url,valid){
      const from=field.dataset.festivalPose;
      const canMove=()=>valid()&&!document.hidden&&!reduced()&&(r.playing||r.curtainCall);
      if(r.kind==='sleeveDance'&&from&&from!==look.pose&&canMove()){
        // Paint two actual joint positions between the poses, then hold the final
        // frame. The child can pause or leave while either image is being made.
        for(const fraction of [.34,.70]){
          let source;
          try{source=await R.poseImage({...look,_poseFrom:from,_poseT:fraction},look.pose);}
          catch{break;}
          if(!canMove())break;
          actorNode.src=source;
          await new Promise(resolve=>setTimeout(resolve,88));
          if(!canMove())break;
        }
      }
      if(valid()&&actorNode.getAttribute('src')!==url)actorNode.src=url;
    }
    function afterPose(r,pose){
      if(ui.getRound()!==r||sceneRound!==r)return;
      field.dataset.festivalPose=pose;
      if(r.kind!=='sleeveDance'||!r.playing||timer||document.hidden)return;
      if(!reduced()&&animatedBeat!==r.beat){
        const sign=r.beat%2?-1:1;
        stepMotion?.cancel();stepMotion=actorNode.animate(
          [{transform:'translateY(0) rotate(0)'},{transform:'translateY(-2%) rotate('+sign*2+'deg)'},{transform:'translateY(0) rotate(0)'}],
          {duration:780,easing:'ease-in-out'}
        );
      }
      animatedBeat=r.beat;
      timer=setTimeout(()=>{
        timer=0;
        if(ui.getRound()!==r||!r.playing||document.hidden)return;
        if(r.beat<2){r.beat++;r.pose=r.steps[r.beat];ui.refresh();}
        else{r.playing=false;r.paused=false;r.curtainCall=true;r.pose='bow';r.selected=null;r.message='';ui.advance(true);}
      },1500);
    }
    function act(r,name,value,done){
      if(name==='festival-listen'){
        sound.guide(done?games[r.kind].finish:promptFor(r));return true;
      }
      if(r.kind==='kiteFlight'&&!done){
        if(name==='kite-pick'&&r.kite===null&&['0','1','2'].includes(value)){
          r.kite=Number(value);change(r,kites[r.kite],'迎着风，举起纸鸢。');return true;
        }
        if(name==='kite-change'&&r.kite!==null){
          r.kite=null;r.level=0;r.flown=false;change(r,'',promptFor(r));return true;
        }
        if(name==='kite-launch'&&r.kite!==null&&!r.level){
          r.level=1;r.flown=true;change(r,'',promptFor(r));return true;
        }
        if(name==='kite-out'&&r.level>0&&r.level<3){
          r.level++;const text=r.level===3?'纸鸢飞得真高。':'飞得更高啦。';change(r,text,text);return true;
        }
        if(name==='kite-in'&&r.level>0){
          r.level--;change(r,'收回一点线。','收回一点线。');return true;
        }
        if(name==='kite-finish'&&r.flown){r.message='';ui.advance(true);return true;}
      }
      if(r.kind!=='sleeveDance')return false;
      if(name==='dance-slot'&&!r.playing&&['0','1','2'].includes(value)&&r.steps[Number(value)]){
        r.curtainCall=false;r.selected=Number(value);if(r.paused)r.beat=r.selected;
        r.pose=r.steps[r.selected];change(r,done?'':'选一个动作来换这一步。',steps[r.pose]);return true;
      }
      if(done)return false;
      if(name==='dance-add'&&!r.playing&&!r.paused&&Object.hasOwn(steps,value)){
        if(r.selected!==null)r.steps[r.selected]=value;
        else if(r.steps.length<3)r.steps.push(value);
        else return false;
        r.selected=null;r.pose=value;change(r,'',r.steps.length===3?promptFor(r):steps[value]);return true;
      }
      if(name==='dance-undo'&&!r.playing&&!r.paused&&r.steps.length){
        r.steps.pop();r.selected=null;r.pose=r.steps.at(-1)||null;change(r,'',promptFor(r));return true;
      }
      if(name==='dance-play'&&r.steps.length===3&&!r.playing&&!r.paused){
        clearClock();animatedBeat=null;r.selected=null;r.playing=true;r.beat=0;r.pose=r.steps[0];ui.chime();
        change(r,'','来跳我们编的舞。');return true;
      }
      if(name==='dance-pause'&&r.playing){suspend();return true;}
      if(name==='dance-resume'&&r.paused){
        r.paused=false;r.playing=true;r.pose=r.steps[r.beat];change(r,'');return true;
      }
      if(name==='dance-edit'&&r.paused){r.playing=false;r.paused=false;r.selected=null;change(r,'');return true;}
      return false;
    }
    return {render,act,paint,showActor,afterPose,clearScene,suspend};
  }
  window.PrincessFestival=Object.freeze({games,welcome,isGame,createRound,photoPose,drawPhoto,cover,mount});
})();
