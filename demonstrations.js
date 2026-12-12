/* Only create a player after a child taps a film button. The exercise stays mounted below it. */
(() => {
  'use strict';
  const demos={
    dress:{index:0,title:'照着圆圈找衣裳、头饰和小物'},
    fish:{index:1,title:'小鱼游到一起，逐条点数，再找一样多的圆点'},
    wood:{index:2,title:'从树枝和树根看懂木字'}
  };

  function init({voicePlayer,music,muted}){
    const dialog=document.getElementById('demo-dialog');
    const screen=document.getElementById('demo-screen');
    const toggle=document.getElementById('demo-toggle');
    const speaker=document.getElementById('demo-audio');
    const status=document.getElementById('demo-status');
    const files=window.PrincessRenderer.files;
    const icon=window.PrincessData.icon;
    let video=null,step=0,slides=null,loading=null;

    function controls(state){
      const [symbol,label]={
        playing:['pause','暂停示范'],paused:['play','继续播放'],finished:['replay','再看一次']
      }[state];
      toggle.setAttribute('aria-label',label);
      toggle.innerHTML=icon(symbol);
      dialog.dataset.state=state;
    }
    function soundButton(){
      speaker.innerHTML=icon(muted?'sound-off':'sound-on');
      speaker.setAttribute('aria-label',muted?'打开示范声音':'关闭示范声音');
      if(video)video.muted=muted;
    }
    function stop(){
      clearTimeout(loading);
      clearInterval(slides);
      const player=video;
      video=null;
      if(player){
        player.pause();
        player.removeAttribute('src');
        player.load();
      }
      screen.replaceChildren();
      screen.removeAttribute('aria-busy');
    }
    function playSteps(){
      clearInterval(slides);
      if(step===3)step=0;
      const show=()=>screen.firstChild.style.transform='translateX('+(-25*step)+'%)';
      show();
      controls('playing');
      slides=setInterval(()=>{
        step++;
        show();
        if(step===3){
          clearInterval(slides);
          controls('finished');
        }
      },2400);
    }
    function fallback(player,index){
      if(player!==video||!dialog.open)return;
      stop();
      const strip=new Image();
      strip.alt=dialog.getAttribute('aria-label');
      strip.onerror=()=>{
        if(strip.parentElement!==screen)return;
        clearInterval(slides);
        toggle.hidden=true;
        screen.textContent='示范还没准备好，可以先回去试一试。';
      };
      strip.onload=()=>{
        if(strip.parentElement!==screen)return;
        toggle.disabled=false;
        if(document.hidden)controls('paused');else playSteps();
      };
      strip.src=files.demoSteps[index];
      screen.append(strip);
      speaker.hidden=true;
      toggle.disabled=true;
      status.textContent='这里改用图片示范。';
      step=0;
    }
    function play(){
      const player=video;
      if(!player){playSteps();return;}
      const index=demos[dialog.dataset.film].index;
      screen.setAttribute('aria-busy','true');
      controls('playing');
      clearTimeout(loading);
      loading=setTimeout(()=>fallback(player,index),10000);
      player.play().catch(error=>{
        if(player!==video||error.name==='AbortError')return;
        if(error.name==='NotAllowedError'){
          clearTimeout(loading);
          screen.removeAttribute('aria-busy');
          controls('paused');
        }else fallback(player,index);
      });
    }
    function pause(){
      clearInterval(slides);
      clearTimeout(loading);
      screen.removeAttribute('aria-busy');
      video?.pause();
      controls('paused');
    }
    function open(name){
      if(dialog.open||!Object.hasOwn(demos,name))return;
      const {index,title}=demos[name];
      stop();
      voicePlayer.stop();
      music.setVoice(true);
      dialog.dataset.film=name;
      dialog.setAttribute('aria-label',title);
      status.textContent='';
      toggle.hidden=speaker.hidden=false;
      toggle.disabled=false;
      const player=document.createElement('video');
      video=player;
      player.playsInline=true;
      player.preload='none';
      player.volume=.82;
      player.setAttribute('aria-label',title);
      player.addEventListener('playing',()=>{
        if(video!==player)return;
        clearTimeout(loading);
        screen.removeAttribute('aria-busy');
        controls('playing');
      });
      player.addEventListener('ended',()=>{if(video===player)controls('finished');});
      player.addEventListener('error',()=>fallback(player,index));
      soundButton();
      controls('playing');
      screen.append(player);
      dialog.showModal();
      player.src=files.demoVideos[index];
      play();
    }
    for(const trigger of document.querySelectorAll('.demo-trigger')){
      trigger.addEventListener('click',()=>open(trigger.dataset.film));
    }
    toggle.addEventListener('click',()=>dialog.dataset.state==='playing'?pause():play());
    speaker.addEventListener('click',()=>{muted=!muted;soundButton();});
    dialog.addEventListener('close',()=>{
      if(dialog.open)return;
      stop();
      music.setVoice(Boolean(voicePlayer.reading));
    });
    const suspend=()=>{if(dialog.open&&dialog.dataset.state==='playing')pause();};
    document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();});
    window.addEventListener('pagehide',suspend);
  }
  window.PrincessDemos=Object.freeze({init});
})();
