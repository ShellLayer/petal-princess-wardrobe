/* An illustrated character cabinet. The historical ink comes from the cited facsimile drawings. */
(() => {
  'use strict';
  const {words,origins,sealNotes,originIds,originGroups}=window.PrincessPrimer;
  const stageName=era=>era==='seal'?'小篆':'甲骨文';
  const formUrl=(id,era)=>window.PrincessRenderer.files[era+'Forms'][originIds.indexOf(id)];
  function createRound(shuffle){
    return {kind:'origins',word:'tree',era:'oracle',phase:'compare',group:0,shuffle};
  }
  function pieces(r){
    const w=words[r.word],card={id:w.picture,x:74,y:53,size:40,glyph:w.glyph,origin:r.word,era:r.era};
    return r.phase==='quiz'?[{id:w.picture,x:74,y:54,size:35}]:[card];
  }
  function mount(ui,sound){
    const {el,button,textButton,controls,prompt,feedback,toy}=ui;
    const automatic=key=>{if(ui.readPrompts())sound.sayWord(key);};
    function readingStep(r){automatic('origin-'+r.word);}
    function ancient(id,era){
      const img=new Image();img.src=formUrl(id,era);img.alt=words[id].glyph+'的'+stageName(era);img.className='origin-ink';return img;
    }
    function tile(action,value,caption,graphic,spoken=caption){
      const b=button(action,value,'origin-tile',spoken);
      b.append(graphic,el('span','origin-caption',caption));return b;
    }
    function row(...items){const group=el('div','origin-actions');group.append(...items);return group;}
    function gallery(r){
      prompt.textContent='挑一个想看的字';
      const tabs=el('div','origin-tabs');
      originGroups.forEach((g,i)=>{
        const b=button('origin-group',i,'outing-exit',g.name);b.textContent=g.name;
        b.setAttribute('aria-pressed',String(i===r.group));tabs.append(b);
      });
      const tray=el('div','origin-gallery');
      for(const id of originGroups[r.group].ids)tray.append(tile('origin-select',id,words[id].glyph,toy(words[id].picture),'看'+words[id].glyph+'字'));
      controls.append(tabs,tray,textButton('origin-back','回到字卡'));
    }
    function render(r,done){
      const id=r.word,w=words[id];
      if(r.phase==='gallery'){gallery(r);return;}
      if(r.phase==='quiz'){
        prompt.textContent='哪个古字像'+w.term+'？';
        const display=el('div','origin-question');display.append(toy(w.picture),el('strong','',w.term));
        const choices=el('div','origin-pair');
        for(const [i,choice] of r.choices.entries()){
          const img=ancient(choice,'oracle');img.alt='';
          choices.append(tile('origin-match',choice,'第'+(i===0?'一':'二')+'张',img,'第'+(i===0?'一':'二')+'张甲骨文字卡'));
        }
        controls.append(display,choices,row(textButton('origin-hear','听题目'),textButton('origin-back','回到字卡')));
        return;
      }
      if(!done)prompt.textContent='看看“'+w.glyph+'”怎么变';
      const verse=el('div','origin-triptych');
      verse.append(tile('origin-say','object',w.term,toy(w.picture),'听实物，'+w.term),
        tile('origin-say','ancient',stageName(r.era),ancient(id,r.era),'听'+stageName(r.era)+'的解说'),
        tile('origin-say','today','今天的字',el('strong','origin-glyph',w.glyph),'听今天的字，'+w.glyph));
      const note=el('p','origin-note',r.era==='seal'?sealNotes[id]:origins[id]);
      const eras=textButton('origin-era',r.era==='oracle'?'看看小篆':'看看甲骨文');
      controls.append(verse,note,row(eras,textButton('origin-hear','听讲解')),
        row(...(done?[]:[textButton('origin-quiz','配一配',true)]),textButton('origin-next','下一个字'),textButton('origin-gallery','选个字')));
    }
    function select(r,id){
      sound.stop();r.word=id;r.era='oracle';r.phase='compare';
      r.group=originGroups.findIndex(g=>g.ids.includes(id));ui.resume();readingStep(r);
    }
    function act(r,action,value,done){
      if(!action.startsWith('origin-'))return false;
      if(action==='origin-hear'){
        sound.sayWord(r.phase==='quiz'?'origin-quiz':r.era==='seal'?'seal-note-'+r.word:'origin-'+r.word);
      }else if(action==='origin-say'){
        sound.sayWord(value==='ancient'?(r.era==='seal'?'origin-seal':'origin-'+r.word):'word-'+r.word);
      }else if(action==='origin-era'){
        sound.stop();r.era=r.era==='oracle'?'seal':'oracle';ui.refresh();
        automatic(r.era==='seal'?'seal-note-'+r.word:'origin-'+r.word);
      }else if(action==='origin-gallery'){
        sound.stop();r.phase='gallery';ui.resume();
      }else if(action==='origin-group'&&originGroups[Number(value)]){
        r.group=Number(value);ui.refresh();
      }else if(action==='origin-select'&&originIds.includes(value))select(r,value);
      else if(action==='origin-next')select(r,originIds[(originIds.indexOf(r.word)+1)%originIds.length]);
      else if(action==='origin-back')select(r,r.word);
      else if(action==='origin-quiz'&&!done){
        sound.stop();r.phase='quiz';r.era='oracle';r.tried=false;
        const other=r.shuffle(originIds.filter(id=>id!==r.word))[0];r.choices=r.shuffle([r.word,other]);
        ui.refresh();automatic('origin-quiz');
      }else if(action==='origin-match'&&r.phase==='quiz'&&r.choices.includes(value)){
        if(value===r.word){
          sound.stop();r.phase='compare';ui.advance(true);automatic('word-'+r.word);
        }else{
          feedback.textContent=origins[r.word];controls.querySelector('[data-value="'+r.word+'"]').dataset.hint='true';
          automatic(r.tried?'origin-'+r.word:'origin-again');r.tried=true;
        }
      }else return false;
      return true;
    }
    return {render,act,readingStep};
  }
  window.PrincessOrigins=Object.freeze({createRound,pieces,mount,formUrl,stageName});
})();
