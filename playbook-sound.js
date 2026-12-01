/* A single audio channel follows the current activity, including offline recordings. */
(() => {
  'use strict';
  const {poems} = window.PrincessPlaybook;
  function create({changed, failed}) {
    let reading=null, audio=null, audioContext=null, decodedSource=null, decodedGain=null, spoken=null, ticket=0;
    const timers=new Set(), fading=new Map();
    const contextClass=window.AudioContext||window.webkitAudioContext;
    function context(){
      if(!contextClass)return null;
      try{return audioContext ||= new contextClass();}catch{return null;}
    }
    const percussion=window.PrincessPercussion.create(context,failed);
    let storyTrack=null;
    function release(track){
      track.pause();track.removeAttribute('src');track.load();
    }
    function stop(soft=false) {
      ticket++;
      const active=audio;
      reading=null; audio=null;
      if (active) {
        active.onended=null;active.ontimeupdate=null;active.onerror=null;active.onstalled=null;
        if(soft&&!active.paused){
          const initial=active.volume,start=performance.now();
          const fade=setInterval(()=>{
            const amount=Math.min(1,(performance.now()-start)/75);
            active.volume=initial*(1-amount);
            if(amount===1){clearInterval(fade);fading.delete(active);release(active);}
          },12);fading.set(active,fade);
        }else release(active);
      }
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
      if(decodedSource){
        const node=decodedSource,gain=decodedGain;decodedSource=null;decodedGain=null;
        node.onended=()=>{node.disconnect();gain.disconnect();};
        const time=node.context.currentTime;
        if(soft)gain.gain.setTargetAtTime(0,time,.012);
        try{node.stop(time+(soft ? .065 : 0));}catch{node.disconnect();gain.disconnect();}
      }
      if(spoken){spoken.onend=null;spoken.onerror=null;window.speechSynthesis.cancel();spoken=null;}
      if(!soft)for(const [track,timer] of fading){clearInterval(timer);release(track);fading.delete(track);}
      percussion.stop();
      changed(null);
    }
    function playRecording(kind,index,source,lines,cues,onEnd) {
      stop(!!reading&&!['primer','tale'].includes(reading.kind)&&!['primer','tale'].includes(kind));
      if (document.hidden) return;
      if ('speechSynthesis' in window) speechSynthesis.cancel();
      // A local viewer may reject data URLs later, after the original tap has ended.
      if(source.startsWith('data:')&&contextClass&&!audioContext)context()?.resume().catch(()=>{});
      const track=kind==='tale'?(storyTrack ||= new Audio()):new Audio(), request=ticket;
      const finish=()=>{if(request===ticket){stop();onEnd?.();}};
      audio=track; reading={kind,index,line:Math.max(0,index)};track.volume=.82;
      let retrying=false;
      const problem=async()=>{
        if(request!==ticket||retrying)return;
        retrying=true;
        track.ontimeupdate=null;track.pause();
        // Some single-file viewers reject media data URLs but can decode the same bytes with Web Audio.
        if(contextClass){
          try{
            audioContext ||= new contextClass();
            await audioContext.resume();
            const bytes=source.startsWith('data:')?Uint8Array.from(atob(source.split(',')[1]),char=>char.charCodeAt(0)).buffer:
              await fetch(source).then(r=>{if(!r.ok)throw Error('recording '+r.status);return r.arrayBuffer();});
            const buffer=await audioContext.decodeAudioData(bytes);
            if(request!==ticket)return;
            const node=audioContext.createBufferSource(),volume=audioContext.createGain();
            node.buffer=buffer;volume.gain.value=.82;node.connect(volume);volume.connect(audioContext.destination);
            decodedSource=node;decodedGain=volume;node.onended=()=>{
              node.disconnect();volume.disconnect();
              if(request===ticket){decodedSource=null;decodedGain=null;finish();}
            };
            node.start();
            if(index===-1)cues.slice(1).forEach((seconds,i)=>{
              const id=setTimeout(()=>{timers.delete(id);if(request===ticket){reading.line=i+1;changed(reading);}},seconds*1000);
              timers.add(id);
            });
            return;
          }catch{if(request!==ticket)return;}
        }
        const synth=window.speechSynthesis,voice=synth?.getVoices().find(v=>v.localService&&/^zh(?:-|_)(?:CN|Hans)/i.test(v.lang));
        if(voice&&kind!=='tale'){
          spoken=new SpeechSynthesisUtterance(index===-1?lines.join(''):lines[index]);
          spoken.voice=voice;spoken.lang=voice.lang;
          spoken.rate=kind==='primer' ? .78 : .62;
          if(index===-1)spoken.onboundary=e=>{
            if(request!==ticket)return;
            let offset=0,line=0;
            while(line+1<lines.length&&offset+lines[line].length<=e.charIndex)offset+=lines[line++].length;
            if(reading.line!==line){reading.line=line;changed(reading);}
          };
          spoken.onend=finish;
          spoken.onerror=()=>{if(request===ticket){stop();failed('可以继续看图，或用浏览器打开在线版听朗读。');}};
          synth.speak(spoken);return;
        }
        stop();failed('这个浏览器没能播放录音。可以继续看图，或用浏览器打开在线版听朗读。');
      };
      track.onended=()=>{if(audio===track)finish();};track.onerror=problem;
      if(source.startsWith('data:'))track.onstalled=()=>{if(track.readyState<2&&track.currentTime===0)problem();};
      if (index===-1) track.ontimeupdate=()=>{
        if(audio!==track)return;
        let line=0;
        while(line+1<cues.length && track.currentTime>=cues[line+1])line++;
        if(reading.line!==line){reading.line=line;changed(reading);}
      };
      track.src=source;changed(reading);track.play().catch(problem);
    }
    function read(kind,index){
      const poem=poems[kind];
      playRecording(kind,index,window.PrincessRenderer.files.poemAudio[poem.firstClip+index+1],poem.lines,window.PrincessPoemCues[kind]);
    }
    function sayWord(key){
      const primer=window.PrincessPrimer, i=primer.voiceKeys.indexOf(key);
      if(i>=0)playRecording('primer',0,window.PrincessRenderer.files.primerAudio[i],[primer.voice[key]]);
    }
    function narrate(id,page,onEnd){
      const catalog=window.PrincessTales, key=id.toLowerCase()+'-'+(page+1);
      const source=window.PrincessRenderer.files.storyAudio[catalog.voiceKeys.indexOf(key)];
      playRecording('tale',0,source,[catalog.tales[id].pages[page].text],[],onEnd);
    }
    return {stop,read,sayWord,narrate,instrument:percussion.hit,demo:percussion.demo,prepareMusic:percussion.prepare,get reading(){return reading;}};
  }
  window.PrincessPlaySound = Object.freeze({create});
})();
