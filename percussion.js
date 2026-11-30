/* Demo beats are scheduled on the audio clock. Child taps use the same recorded strikes. */
(() => {
  'use strict';
  const {drum,bell,sticks}=window.PrincessPlaybook.art, ids=[drum,bell,sticks],beatSeconds=.75;
  function create(getContext,failed){
    const voices=new Set(), buffers=new Map(), fallbacks=new Set(), timers=new Set();
    let frame=0, generation=0, pattern=0, clearMark=null;
    const url=id=>window.PrincessRenderer.files.instrumentAudio[ids.indexOf(id)];
    function load(ctx,id){
      if(!buffers.has(id)){
        const source=url(id);
        const bytes=source.startsWith('data:')?
          Promise.resolve().then(()=>Uint8Array.from(atob(source.split(',')[1]),c=>c.charCodeAt(0)).buffer):
          fetch(source).then(r=>{if(!r.ok)throw Error('sample '+r.status);return r.arrayBuffer();});
        buffers.set(id,bytes.then(data=>ctx.decodeAudioData(data)).catch(error=>{buffers.delete(id);throw error;}));
      }
      return buffers.get(id);
    }
    function prepare(){
      const ctx=getContext();
      if(ctx)for(const id of ids)load(ctx,id).catch(()=>{});
    }
    function finish(node){
      voices.delete(node);node.source.disconnect();node.gain.disconnect();
    }
    function mute(node){
      if(node.muted)return;
      node.muted=true;
      const now=node.source.context.currentTime;
      node.gain.gain.cancelScheduledValues(now);
      node.gain.gain.setTargetAtTime(0,now,.009);
      try{node.source.stop(now+.04);}catch{}
    }
    function sample(ctx,buffer,when,demo){
      if(voices.size>=12)mute(voices.values().next().value);
      const source=ctx.createBufferSource(),gain=ctx.createGain(),node={source,gain,demo};
      source.buffer=buffer;gain.gain.value=.70;source.connect(gain);gain.connect(ctx.destination);
      voices.add(node);source.onended=()=>finish(node);source.start(when);
    }
    function fallback(id,demo){
      const audio=new Audio(url(id)),entry={audio,demo};audio.volume=.70;
      if(fallbacks.size>=12){const oldest=fallbacks.values().next().value;oldest.audio.pause();fallbacks.delete(oldest);}
      fallbacks.add(entry);
      const unavailable=()=>{
        if(!fallbacks.delete(entry))return;
        audio.pause();failed('这里没能播放乐器。可以继续看图敲，也可以用浏览器打开在线版听。');
      };
      audio.onended=()=>fallbacks.delete(entry);audio.onerror=unavailable;
      if(audio.src.startsWith('data:'))audio.onstalled=()=>{if(audio.readyState<2&&audio.currentTime===0)unavailable();};
      audio.play().catch(unavailable);
    }
    function stopDemo(){
      pattern++;cancelAnimationFrame(frame);frame=0;
      for(const timer of timers)clearTimeout(timer);timers.clear();
      for(const node of voices)if(node.demo)mute(node);
      for(const f of fallbacks)if(f.demo){f.audio.pause();fallbacks.delete(f);}
      clearMark?.(-1);clearMark=null;
    }
    function stop(){
      generation++;stopDemo();
      for(const node of voices)mute(node);
      for(const f of fallbacks)f.audio.pause();fallbacks.clear();
    }
    async function hit(id){
      if(!ids.includes(id)||document.hidden)return;
      stopDemo();
      const token=generation,ctx=getContext();
      if(ctx)try{
        const [,buffer]=await Promise.all([ctx.resume(),load(ctx,id)]);
        if(token===generation&&!document.hidden)sample(ctx,buffer,ctx.currentTime,false);
        return;
      }catch{}
      if(token===generation&&!document.hidden)fallback(id,false);
    }
    async function demo(seq,mark){
      stopDemo();
      if(document.hidden||!seq.length)return;
      const token=pattern, ctx=getContext();
      clearMark=mark;
      let clock=()=>performance.now()/1000, base;
      if(ctx)try{
        const [,clips]=await Promise.all([ctx.resume(),Promise.all(seq.map(id=>load(ctx,id)))]);
        if(token!==pattern||document.hidden)return;
        clock=()=>ctx.currentTime;base=clock()+.035;
        clips.forEach((clip,i)=>sample(ctx,clip,base+i*beatSeconds,true));
      }catch{}
      if(token!==pattern||document.hidden)return;
      if(base===undefined){
        base=clock()+.035;
        seq.forEach((id,i)=>{
          const timer=setTimeout(()=>{timers.delete(timer);if(token===pattern)fallback(id,true);},
            Math.max(0,(base+i*beatSeconds-clock())*1000));timers.add(timer);
        });
      }
      let previous=-1;
      function paint(){
        if(token!==pattern)return;
        const i=Math.floor((clock()-base)/beatSeconds);
        if(i>=seq.length){mark(-1);frame=0;return;}
        if(i>=0&&i!==previous){mark(i);previous=i;}
        frame=requestAnimationFrame(paint);
      }
      paint();
    }
    return {prepare,hit,demo,stop};
  }
  window.PrincessPercussion={create};
})();
