(() => {
  'use strict';
  const {art:a,poems} = window.PrincessPlaybook;
  const instruments=[a.drum,a.bell,a.sticks];
  const directions={
    north:{name:'北',arrow:'↑',pos:[73,42]},west:{name:'西',arrow:'←',pos:[57,61]},
    east:{name:'东',arrow:'→',pos:[87,61]},south:{name:'南',arrow:'↓',pos:[73,79]}
  };
  const gooseSpots=[[.54,.57],[.25,.16],[.60,.56],[.49,.90]];
  const sprite=(id,x,y,size,lift=0)=>({id,x,y,size,lift});
  function createRound(kind,shuffle) {
    const round={kind,step:0};
    if(kind==='dawn'||poems[kind]?.mode==='picture')round.choices=poems[kind].steps.map(s=>shuffle([s.picture,s.other]));
    if(kind==='snacks'){round.orders=shuffle([a.bun,a.peach,a.roll]);round.count=0;}
    if(kind==='music'){
      const [x,y,z]=shuffle(instruments);
      round.songs=[[x],[y,z],[x,z,x]];round.beat=0;
    }
    if(kind==='brocade'){
      const [x,y,z]=shuffle([0,a.fish,a.lotus]);
      round.patterns=[[x,y,x,y],[z,x,z,x,z],[y,y,z,y,y,z]];
      round.choices=round.patterns.map(row=>shuffle([...new Set(row)]));
    }
    return round;
  }
  function length(round) {return poems[round.kind]?.steps.length||3;}
  function pieces(round) {
    const {kind,step}=round;
    const poem=poems[kind];
    if(poem?.mode==='breeze'){
      return poem.steps.slice(0,Math.min(step+1,poem.steps.length)).map((s,i)=>({
        ...sprite(s.picture,...s.point,i===step?32:26),
        motion:i===step&&round.blowing?s.motion:null
      }));
    }
    if(poem?.mode){
      const places=[[65,27],[82,47],[61,66],[83,78]];
      return poem.steps.slice(0,step).map((s,i)=>sprite(s.picture,...(s.point||places[i]),i===0?28:23));
    }
    if(kind==='goose'){
      const items=[sprite(a.ripple,74,69,43),sprite(a.goose,73,52,43)];
      if(step>=3)items.push(sprite(a.feather,59,78,12));
      if(step===4)items.push(sprite(a.ripple,82,79,23));
      return items;
    }
    if(kind==='dawn')return [
      sprite(a.sunrise,75,22,30),sprite(a.bird,65,46,24),sprite(a.rain,85,36,22),sprite(a.petals,73,73,29)
    ].slice(0,step);
    if(kind==='pond')return [
      sprite(a.spring,61,77,31),sprite(a.willow,77,26,33),sprite(a.bud,75,65,30),sprite(a.dragonfly,84.5,65,22,.61)
    ].slice(0,step);
    if(kind==='river'){
      const pond=[sprite(a.pod,80,46,21)];
      if(step===0)return [];
      if(step>=2)pond.push(sprite(a.leaf,62,62,27),sprite(a.leaf,81,73,26),sprite(a.lotus,84,56,20));
      if(step>=3){
        const moved=poems.river.steps[Math.min(step-1,6)].direction;
        pond.push(sprite(a.fish,...(moved?directions[moved].pos:[70,65]),24));
      }
      return pond;
    }
    if(kind==='snacks'){
      const order=round.orders[Math.min(step,2)], basket=sprite(a.steamer,74,67,46);
      const spots=[[67,66],[81,66],[74,60]], count=step>=3?3:round.count;
      return [basket,...spots.slice(0,count).map(([x,y])=>sprite(order,x,y,18)),{...basket,frontFrom:.61}];
    }
    if(kind==='music'){
      const score=round.free?instruments:round.songs[Math.min(step,round.songs.length-1)];
      const positions=score.length===1?[[72,52,34]]:score.length===2?[[61,39,24],[84,62,24]]:
        [[56,58,20],[72,32,20],[86,60,20]];
      return score.map((id,i)=>sprite(id,...positions[i]));
    }
    const placed=round.patterns[Math.min(step,2)], shown=step===3?placed:placed.slice(0,-1);
    const positions=[[62,.65],[73,.65],[84,.65],[62,-.37],[73,-.37],[84,-.37]];
    return [sprite(a.frame,73,57,49),...shown.map((id,i)=>sprite(id,positions[i][0],57,10,positions[i][1])),
      sprite(a.shuttle,79,80,20)];
  }

  function mount(ui) {
    const {controls,targets,prompt,feedback,el,button,toy,textButton,names,position} = ui;
    const sound=window.PrincessPlaySound.create({changed:markReading,failed:ui.voiceFailed});
    let breezeTimer=null;
    function stop() {
      if(breezeTimer!==null){
        clearTimeout(breezeTimer);breezeTimer=null;
        const round=ui.getRound();
        if(round?.blowing){round.blowing=false;ui.refresh();}
      }
      sound.stop();markBeat(-1);
    }
    function versePicture(step){
      const picture=el('span','poem-line-picture');
      picture.append(toy(step.picture??a.fish));
      if(step.direction){
        picture.dataset.arrow=directions[step.direction].arrow;
      }
      return picture;
    }
    function markReading(reading) {
      ui.readingChanged?.(reading);
      const round=ui.getRound(),poem=poems[round?.kind];
      if(!poem)return;
      const active=reading?.kind===round.kind?reading:null;
      // The child can be on a different puzzle while the whole recording runs.
      // Keep its picture and replay target together and put the current cue in the byline.
      const cue=controls.querySelector('.poem-cue');
      if(cue){
        const different=active&&active.line!==round.step;
        cue.hidden=!different;
        controls.querySelector('.poem-author').hidden=!!different;
        if(different&&cue.dataset.lineIndex!==String(active.line)){
          cue.replaceChildren(versePicture(poem.steps[active.line]),el('span','','在读'),el('span','poem-now',poem.lines[active.line]));
          cue.dataset.lineIndex=active.line;
        }else if(!different&&cue.firstChild){
          cue.replaceChildren();delete cue.dataset.lineIndex;
        }
      }
      controls.querySelectorAll('button[data-line]').forEach(node=>{
        const playing=active?.line===Number(node.dataset.line);
        node.classList.toggle('reading',playing);
        node.querySelector('.poem-verse').classList.toggle('poem-now',playing);
      });
      const whole=controls.querySelector('[data-action="hear-all"]');
      if(whole){
        const playing=active?.index===-1;
        whole.textContent=playing?'■ 停一下':'▷ 听全诗';whole.setAttribute('aria-label',playing?'停一下':'听全诗');
        whole.setAttribute('aria-pressed',String(playing));
      }
    }
    function poemCard(round,done) {
      const poem=poems[round.kind],box=el('div','poem-card');
      const top=el('div','poem-byline');
      top.append(el('span','poem-author',poem.author));
      if(!done)top.append(el('span','poem-cue'),el('span','',(round.step+1)+' / '+poem.lines.length));
      box.append(top);
      if(done){
        const lines=el('div','poem-lines');
        lines.classList.toggle('long-lines',poem.lines.some(line=>line.length>7));
        poem.lines.forEach((text,i)=>{
          const line=button('hear-verse',i,'poem-replay-line','重听第'+(i+1)+'句，'+text);
          line.dataset.line=i;
          line.append(versePicture(poem.steps[i]),el('span','poem-verse',text));lines.append(line);
        });
        box.append(lines);
      }else{
        const listen=button('hear-line',null,'poem-picture-button','听这句');
        listen.dataset.line=round.step;
        listen.setAttribute('aria-description',poem.lines[round.step]);
        const speaker=el('span','poem-picture-speaker');
        speaker.innerHTML=window.PrincessData.icon('sound-on');
        speaker.append(el('span','','听这句'));
        listen.append(versePicture(poem.steps[round.step]),el('span','poem-current poem-verse',poem.lines[round.step]),speaker);
        box.append(listen);
      }
      const buttons=el('div','poem-listen');
      const whole=textButton('hear-all','听全诗');whole.textContent='▷ 听全诗';buttons.append(whole);
      if(!done){
        const hint=textButton('hear-game','听玩法');
        const speaker=el('span','poem-hint-speaker');speaker.innerHTML=window.PrincessData.icon('sound-on');
        hint.prepend(speaker);buttons.append(hint);
      }
      if(!done)box.append(buttons);
      else if(poem.lines.length%2)box.querySelector('.poem-lines').append(buttons);
      else top.append(buttons);
      controls.append(box);markReading(sound.reading);
    }
    function tile(action,value,picture,label,primary=false){
      const b=button(action,value,primary?'playbook-main':'outing-tile',label);
      b.append(toy(picture),el('span','',label));return b;
    }
    function choices(action,ids){
      const row=el('div','outing-tiles playbook-options');row.style.setProperty('--choices',ids.length);
      ids.forEach(id=>row.append(tile(action,id,id,names[id])));controls.append(row);
    }
    function strip(ids,label,active=-1){
      const row=el('div','playbook-strip');row.setAttribute('aria-label',label);
      ids.forEach((id,i)=>{
        const cell=el('span','pattern-cell');
        cell.dataset.position=i;
        if(i===active)cell.classList.add('next');
        if(id===null)cell.textContent='？';else {const image=toy(id);image.alt=names[id];cell.append(image);}
        row.append(cell);
      });
      return row;
    }
    function spot(action,label,x,y,size,local=[.5,.5],glyph=''){
      const anchor=el('span','poem-anchor');position(anchor,x,y,size);
      const b=button(action,null,'poem-spot',label);b.textContent=glyph;
      b.style.left=local[0]*100+'%';b.style.top=local[1]*100+'%';anchor.append(b);targets.append(anchor);
    }
    function renderPoem(round,done){
      const {kind,step}=round, poem=poems[kind];poemCard(round,done);
      if(done)return;
      const s=poem.steps[step];prompt.textContent=s.hint;
      if(kind==='goose'){
        spot('poem-touch',s.action,73,52,43,gooseSpots[step]);
        controls.append(tile('poem-touch',null,s.picture,s.action,true));
      }else if(poem.mode==='breeze'){
        if(!round.blowing)spot('blow-wind',s.action,...s.point,31);
        const blow=tile('blow-wind',null,s.picture,s.action,true);
        blow.disabled=!!round.blowing;controls.append(blow);
      }else if(kind==='dawn'||poem.mode==='picture'){
        choices('poem-picture',round.choices[step]);
      }else if(kind==='pond'||poem.mode==='place'){
        if(!round.picked)controls.append(tile('take-sticker',null,s.picture,'拿起'+names[s.picture],true));
        else{
          prompt.textContent=s.place;spot('add-sticker',s.place,...s.point,18,[.5,.5],'+');
          controls.append(tile('add-sticker',null,s.picture,s.place,true));
        }
      }else if(s.direction){
        const compass=el('div','lotus-compass');
        for(const [dir,d] of Object.entries(directions)){
          const b=button('swim',dir,'lotus-direction','游向'+d.name);
          b.dataset.direction=dir;b.classList.toggle('suggested',dir===s.direction);
          b.append(toy(a.leaf),el('span','',d.arrow+' '+d.name));compass.append(b);
        }
        const fish=toy(a.fish);fish.className='compass-fish';compass.append(fish);controls.append(compass);
      }else controls.append(tile('river-touch',null,s.picture,s.action,true));
    }
    function markBeat(index) {
      const round=ui.getRound();
      controls.querySelectorAll('.demo-beat').forEach(node=>node.classList.remove('demo-beat'));
      const stage=ui.field.querySelector('#outing-props');
      stage.querySelector('.sounding')?.classList.remove('sounding');
      if(round?.kind!=='music'||index<0||round.step>=3)return;
      stage.children[index]?.classList.add('sounding');
      if(round.free)return;
      controls.querySelector('.pattern-cell[data-position="'+index+'"]')?.classList.add('demo-beat');
      controls.querySelector('[data-action="beat"][data-value="'+round.songs[round.step][index]+'"]')?.classList.add('demo-beat');
    }
    function renderWorkshop(round){
      const {kind,step}=round;
      if(kind==='snacks'){
        const id=round.orders[step], goal=step+1; prompt.textContent='装 '+goal+' 个'+names[id];
        const row=strip(Array(goal).fill(id),'食单，需要 '+goal+' 个'+names[id]);
        controls.append(row,tile('add-bun',null,id,'放一个'+names[id],true));
        const actions=el('div','playbook-actions'),minus=textButton('remove-bun','拿回一个');
        minus.disabled=round.count===0;actions.append(minus,textButton('serve','端给公主',true));controls.append(actions);
        feedback.textContent='蒸笼里有 '+round.count+' 个。';
      }else if(kind==='music'){
        prompt.textContent=round.free?'选一件乐器敲敲看':'跟着小图敲一敲';
        const song=round.songs[step];
        if(!round.free)controls.append(strip(song,'从左往右敲：'+song.map(id=>names[id]).join('、'),round.beat));
        choices('beat',instruments);
        const modes=el('div','playbook-actions');
        if(!round.free)modes.append(textButton('demo','听一遍'));
        modes.append(textButton('music-mode',round.free?'跟着敲':'自由敲敲'));controls.append(modes);
        if(!round.free)feedback.textContent='轮到'+names[song[round.beat]]+'。';
      }else{
        const row=round.patterns[step];prompt.textContent='接下来织哪朵花纹？';
        controls.append(strip([...row.slice(0,-1),null],'排列：'+row.slice(0,-1).map(id=>names[id]).join('、')+'，下一格？'));
        choices('weave',round.choices[step]);
      }
    }
    function readingStep(round){
      if(poems[round.kind]&&ui.readAlong())sound.read(round.kind,-1);
    }
    function next(round) {
      // A previous instruction or single-line replay belongs only to that step.
      if(!poems[round.kind] || (sound.reading && sound.reading.index!==-1))stop();
      round.step++;
      if(round.kind==='pond'||poems[round.kind]?.mode==='place')round.picked=false;
      if(round.kind==='snacks')round.count=0;
      const done=round.step===length(round);
      ui.advance(done);
    }
    function help(message,id){
      const choice=controls.querySelector('[data-value="'+id+'"]');
      if(choice)choice.dataset.hint='true';
      feedback.textContent=message;
      if((!sound.reading||sound.reading.kind==='guide')&&ui.getRound().kind!=='music')ui.speak(message);
    }
    function act(round,action,value,done){
      const {kind,step}=round,poem=poems[kind],id=Number(value);
      if(poem&&(action==='hear-line'||action==='hear-all'||(done&&action==='hear-verse'))){
        const index=action==='hear-all'?-1:action==='hear-verse'?id:Math.min(step,poem.lines.length-1);
        if(!Number.isInteger(index)||index < -1||index>=poem.lines.length)return false;
        if(index===-1&&sound.reading?.index===-1)sound.stop(true);else sound.read(kind,index);
        return true;
      }
      if(done)return false;
      const s=poem?.steps[step];
      if(action==='hear-game'&&s){
        sound.guide(round.picked&&s.place?s.place:s.hint);
      }else if(action==='blow-wind'&&poem?.mode==='breeze'){
        if(round.blowing)return true;
        if(document.body.classList.contains('quiet')||matchMedia('(prefers-reduced-motion: reduce)').matches)next(round);
        else{
          round.blowing=true;ui.refresh();
          breezeTimer=setTimeout(()=>{
            breezeTimer=null;round.blowing=false;
            if(ui.getRound()===round&&!document.hidden)next(round);
          },850);
        }
      }else if((kind==='goose'&&action==='poem-touch')||(kind==='river'&&action==='river-touch'&&!s.direction)){
        next(round);
      }else if((kind==='dawn'||poem?.mode==='picture')&&action==='poem-picture'){
        if(id===s.picture)next(round);else help(window.PrincessPlaybook.retryHint(s.hint),s.picture);
      }else if((kind==='pond'||poem?.mode==='place')&&(action==='take-sticker'||action==='add-sticker')){
        if(action==='take-sticker'&&!round.picked){
          round.picked=true;ui.refresh();
          if(sound.reading?.kind==='guide')sound.guide(s.place);
          else if(!sound.reading)ui.speak(s.place);
        }
        else if(action==='add-sticker'&&round.picked)next(round);
      }else if(kind==='river'&&action==='swim'&&s.direction){
        if(value===s.direction)next(round);else help(s.hint+'。',s.direction);
      }else if(kind==='snacks'&&(action==='add-bun'||action==='remove-bun'||action==='serve')){
        if(action==='serve'){
          if(round.count===step+1)next(round);
          else help(round.count<step+1?'还差 '+(step+1-round.count)+' 个，再放一点。':'多了 '+(round.count-step-1)+' 个，可以拿回来。');
        }else{
          round.count=Math.max(0,Math.min(3,round.count+(action==='add-bun'?1:-1)));
          ui.refresh();ui.chime();ui.speak('现在有'+round.count+'个。');
        }
      }else if(kind==='music'&&action==='music-mode'){
        stop();round.free=!round.free;ui.refresh();
      }else if(kind==='music'&&(action==='demo'||action==='beat')){
        const song=round.songs[step];
        if(action==='demo'){if(!round.free)sound.demo(song,markBeat);return true;}
        if(!instruments.includes(id))return false;
        sound.instrument(id);
        if(round.free){markBeat(instruments.indexOf(id));feedback.textContent=names[id];return true;}
        if(id!==song[round.beat])help('看看亮框，轮到'+names[song[round.beat]]+'。',song[round.beat]);
        else if(++round.beat===song.length){
          // Let the final struck note ring while the following score appears.
          round.step++;round.beat=0;ui.advance(round.step===length(round));
        }else ui.refresh();
      }else if(kind==='brocade'&&action==='weave'){
        const row=round.patterns[step],wanted=row[row.length-1];
        if(id===wanted)next(round);else help('从头看一遍，找找'+names[wanted]+'。',wanted);
      }else return false;
      return true;
    }
    return {
      render(round,done){if(poems[round.kind])renderPoem(round,done);else if(!done)renderWorkshop(round);},
      act,stop,readingStep,sound
    };
  }
  window.PrincessActivities=Object.freeze({createRound,pieces,mount});
})();
