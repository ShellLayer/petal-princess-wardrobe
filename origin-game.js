/* An illustrated character cabinet. The historical ink comes from the cited facsimile drawings. */
(() => {
  'use strict';
  const {words,origins,sealNotes,originIds,originGroups,sealQuizPrompt}=window.PrincessPrimer;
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
    const explanation=r=>(r.era==='seal'?'seal-note-':'origin-')+r.word;
    function readingStep(r){automatic(explanation(r));}
    function hearQuiz(r){
      if(r.era==='seal')sound.guide(sealQuizPrompt);
      else sound.sayWord('origin-quiz');
    }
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
        prompt.textContent='哪个'+stageName(r.era)+'字形像'+w.term+'？';
        const display=button('origin-say','object','origin-question','听实物，'+w.term);
        display.append(toy(w.picture),el('strong','',w.term),el('span','primer-sound-mark','♪'));
        const choices=el('div','origin-pair');
        for(const [i,choice] of r.choices.entries()){
          const img=ancient(choice,r.era);img.alt='';
          const caption='第'+(i===0?'一':'二')+'张';
          choices.append(tile('origin-match',choice,caption,img,caption+stageName(r.era)+'字卡'));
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
        row(textButton('origin-quiz','配一配',true),textButton('origin-next','下一个字'),textButton('origin-gallery','选个字')));
    }
    function select(r,id,era='oracle'){
      sound.stop();r.word=id;r.era=era;r.phase='compare';
      r.group=originGroups.findIndex(g=>g.ids.includes(id));ui.resume();readingStep(r);
    }
    function act(r,action,value,done){
      if(done&&action==='replay')action='origin-quiz';
      if(!action.startsWith('origin-'))return false;
      if(action==='origin-hear'){
        if(r.phase==='quiz')hearQuiz(r);else sound.sayWord(explanation(r));
      }else if(action==='origin-say'){
        sound.sayWord(value==='ancient'?explanation(r):'word-'+r.word);
      }else if(action==='origin-era'){
        sound.stop();r.era=r.era==='oracle'?'seal':'oracle';ui.refresh();
        readingStep(r);
      }else if(action==='origin-gallery'){
        sound.stop();r.phase='gallery';ui.resume();
      }else if(action==='origin-group'&&originGroups[Number(value)]){
        r.group=Number(value);ui.refresh();
      }else if(action==='origin-select'&&originIds.includes(value))select(r,value);
      else if(action==='origin-next')select(r,originIds[(originIds.indexOf(r.word)+1)%originIds.length]);
      else if(action==='origin-back')select(r,r.word,r.era);
      else if(action==='origin-quiz'){
        sound.stop();r.phase='quiz';
        const other=r.shuffle(originIds.filter(id=>id!==r.word&&!r.choices?.includes(id)))[0];
        r.choices=r.shuffle([r.word,other]);
        ui.resume();if(ui.readPrompts())hearQuiz(r);
      }else if(action==='origin-match'&&r.phase==='quiz'&&r.choices.includes(value)){
        if(value===r.word){
          sound.stop();r.phase='compare';ui.advance(true);automatic('word-'+r.word);
        }else{
          feedback.textContent=(r.era==='seal'?sealNotes:origins)[r.word];
          controls.querySelector('[data-value="'+r.word+'"]').dataset.hint='true';
          automatic(explanation(r));
        }
      }else return false;
      return true;
    }
    return {render,act,readingStep};
  }
  window.PrincessOrigins=Object.freeze({createRound,pieces,mount,formUrl,stageName});
})();
