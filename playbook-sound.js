/* A single audio channel follows the current activity, including offline recordings. */
(() => {
  'use strict';
  const {art,poems} = window.PrincessPlaybook;
  function create({changed, failed}) {
    let reading=null, audio=null, audioContext=null, decodedSource=null, decodedGain=null, spoken=null, ticket=0;
    const tones=new Set(), timers=new Set(), samples=new Set();
    const contextClass=window.AudioContext||window.webkitAudioContext;
    function stop() {
      ticket++;
      const active=audio;
      reading=null; audio=null;
      if (active) {
        active.onended=null;active.ontimeupdate=null;active.onerror=null;
        active.pause();active.removeAttribute('src');active.load();
      }
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
      if(decodedSource){decodedSource.onended=null;try{decodedSource.stop();}catch{} decodedSource.disconnect();decodedSource=null;}
      if(decodedGain){decodedGain.disconnect();decodedGain=null;}
      if(spoken){spoken.onend=null;spoken.onerror=null;window.speechSynthesis.cancel();spoken=null;}
      for(const sample of samples){sample.onended=null;sample.onerror=null;sample.pause();}
      samples.clear();
      for (const tone of tones) {try { tone.stop(); } catch {}}
      tones.clear();
      changed(null);
    }
    function playRecording(kind,index,source,lines,cues) {
      stop();
      if (document.hidden) return;
      if ('speechSynthesis' in window) speechSynthesis.cancel();
      const track=new Audio(), request=ticket;
      audio=track; reading={kind,index,line:Math.max(0,index)};track.volume=.82;
      let retrying=false;
      const problem=async()=>{
        if(request!==ticket||retrying)return;
        retrying=true;
        // Some single-file viewers reject media data URLs but can decode the same bytes with Web Audio.
        if(contextClass&&source.startsWith('data:')){
          try{
            audioContext ||= new contextClass();
            await audioContext.resume();
            const bytes=Uint8Array.from(atob(source.split(',')[1]),char=>char.charCodeAt(0));
            const buffer=await audioContext.decodeAudioData(bytes.buffer);
            if(request!==ticket)return;
            const node=audioContext.createBufferSource(),volume=audioContext.createGain();
            node.buffer=buffer;volume.gain.value=.82;node.connect(volume);volume.connect(audioContext.destination);
            decodedSource=node;decodedGain=volume;node.onended=()=>{if(request===ticket)stop();};
            node.start();
            if(index===-1)cues.slice(1).forEach((seconds,i)=>{
              const id=setTimeout(()=>{timers.delete(id);if(request===ticket){reading.line=i+1;changed(reading);}},seconds*1000);
              timers.add(id);
            });
            return;
          }catch{if(request!==ticket)return;}
        }
        const synth=window.speechSynthesis,voice=synth?.getVoices().find(v=>v.localService&&/^zh(?:-|_)(?:CN|Hans)/i.test(v.lang));
        if(voice){
          const recite=line=>{
            if(request!==ticket)return;
            reading.line=line;changed(reading);
            spoken=new SpeechSynthesisUtterance(lines[line]);spoken.voice=voice;spoken.lang=voice.lang;spoken.rate=.78;
            spoken.onend=()=>{if(request!==ticket)return;if(index===-1&&line+1<lines.length)recite(line+1);else stop();};
            spoken.onerror=()=>{if(request===ticket){stop();failed('可以继续看图，或用浏览器打开在线版听朗读。');}};
            synth.speak(spoken);
          };
          recite(Math.max(0,index));return;
        }
        stop();failed('这个浏览器没能播放录音。可以继续看图，或用浏览器打开在线版听朗读。');
      };
      track.onended=()=>{if(audio===track)stop();};track.onerror=problem;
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
    function instrument(id) {
      if(!contextClass){
        const index=[art.drum,art.bell,art.sticks].indexOf(id);
        if(index<0)return;
        const sample=new Audio(window.PrincessRenderer.files.instrumentAudio[index]);sample.volume=.56;samples.add(sample);
        sample.onended=sample.onerror=()=>samples.delete(sample);sample.play().catch(()=>samples.delete(sample));return;
      }
      try {
        audioContext ||= new contextClass();
        if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});
        const start=audioContext.currentTime;
        const note=(frequency,end,delay,duration,volume,type)=>{
          const tone=audioContext.createOscillator(),gain=audioContext.createGain(),at=start+delay;
          tones.add(tone);tone.type=type;tone.frequency.setValueAtTime(frequency,at);
          tone.frequency.exponentialRampToValueAtTime(end,at+duration);
          gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(volume,at+.006);
          gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
          tone.connect(gain);gain.connect(audioContext.destination);
          tone.onended=()=>{tones.delete(tone);tone.disconnect();gain.disconnect();};
          tone.start(at);tone.stop(at+duration+.015);
        };
        if(id===art.drum){note(170,66,0,.30,.19,'sine');note(230,96,.005,.10,.045,'triangle');}
        if(id===art.bell){note(780,775,0,.58,.075,'sine');note(1830,1815,0,.37,.034,'sine');}
        if(id===art.sticks){note(1120,540,0,.06,.085,'triangle');note(980,490,.095,.06,.07,'triangle');}
      } catch { /* The picture sequence also supports silent play. */ }
    }
    function demo(sequence, mark) {
      stop();
      const later=(fn,delay)=>{const id=setTimeout(()=>{timers.delete(id);fn();},delay);timers.add(id);};
      const beat=i=>{mark(i);instrument(sequence[i]);};
      beat(0);
      for(let i=1;i<sequence.length;i++)later(()=>beat(i),i*740);
      later(()=>mark(-1),sequence.length*740);
    }
    return {stop,read,sayWord,instrument,demo,get reading(){return reading;}};
  }
  window.PrincessPlaySound = Object.freeze({create});
})();
