/* A page turns at the end of its recording. The prop choice waits for the child. */
(() => {
  'use strict';
  const {tales}=window.PrincessTales;
  function createRound(kind,shuffle){
    return {kind,step:0,auto:true,choices:tales[kind].pages.map(p=>p.choices?shuffle(p.choices):[])};
  }
  function mount(ui,sound){
    const {controls,prompt,feedback,button,el,toy,textButton}=ui;
    function readingChanged(reading){
      const control=controls.querySelector('[data-action="tale-voice"]');
      if(!control)return;
      const playing=reading?.kind==='tale', label=playing?'停一下':'重听这幕';
      control.querySelector('span').textContent=label;control.setAttribute('aria-label',label);
      control.setAttribute('aria-pressed',String(playing));
    }
    function tell(r){
      const page=r.step, story=tales[r.kind];
      sound.narrate(r.kind,page,()=>{
        if(ui.getRound()===r&&r.step===page&&r.auto&&!story.pages[page].ask&&page<story.pages.length-1)turn(r,1);
      });
    }
    function readingStep(r){
      r.auto=ui.readTales();if(r.auto)tell(r);
    }
    function turn(r,delta){
      sound.stop();r.step+=delta;r.comparing=false;
      ui.advance(false);
      if(ui.readTales()||r.auto)tell(r);
    }
    function useProp(r){
      if(r.acting)return;
      sound.stop();
      const field=document.getElementById('outing-field');
      if(document.body.classList.contains('quiet')||matchMedia('(prefers-reduced-motion: reduce)').matches){
        turn(r,1);return;
      }
      r.acting=true;field.dataset.actionScene=r.kind;
      if(r.kind==='sheepfold'){
        const repaired=ui.toy(window.PrincessPlaybook.pictures.fence);repaired.className='repair-plank';
        field.querySelector('#outing-props img')?.after(repaired);
      }
      setTimeout(()=>{
        if(ui.getRound()!==r)return;
        r.acting=false;delete field.dataset.actionScene;
        if(document.hidden||document.getElementById('break-dialog').open){ui.refresh();return;}
        turn(r,1);
      },690);
    }
    function render(r,done){
      const tale=tales[r.kind],page=tale.pages[r.step];
      if(done){
        const end=el('div','tale-ending');
        end.append(toy(tale.cover),el('strong','',tale.name),el('small','','故事取材于'+tale.source));
        controls.append(end);return;
      }
      prompt.textContent=page.ask||'听小公主讲故事';
      const pageCard=el('div','tale-page'),progress=el('div','tale-progress');
      progress.append(el('span','','第 '+(r.step+1)+' / '+tale.pages.length+' 幕'));
      const dots=el('span','tale-dots');dots.setAttribute('aria-hidden','true');
      tale.pages.forEach((_,i)=>dots.append(el('i',i===r.step?'current':'')));progress.append(dots);
      pageCard.append(progress,el('p','tale-text',page.text));controls.append(pageCard);
      if(page.ask){
        const row=el('div','tale-picks');
        for(const id of r.choices[r.step]){
          const pick=button('tale-pick',id,'primer-choice',ui.names[id]);
          pick.append(toy(id),el('span','',ui.names[id]));row.append(pick);
        }
        controls.append(row);
      }else{
        if(page.compare){
          const label=r.comparing?page.compare.back:page.compare.label;
          const swap=button('tale-compare',null,'outing-exit tale-compare',label);
          swap.append(toy(r.comparing?page.props[0].id:page.compare.picture),el('span','',label));
          controls.append(swap);
        }
        controls.append(textButton('tale-next',page.next,true));
      }
      const nav=el('div','tale-nav');
      const previous=textButton('tale-back','上一幕');previous.disabled=r.step===0;
      const voice=button('tale-voice',null,'outing-exit','重听这幕');
      voice.innerHTML=window.PrincessData.icon('sound-on');voice.append(el('span','','重听这幕'));
      const auto=textButton('tale-auto','连着听');auto.setAttribute('aria-pressed',String(r.auto));
      nav.append(previous,voice,auto);controls.append(nav);readingChanged(sound.reading);
    }
    function act(r,action,value,done){
      if(done||!action.startsWith('tale-'))return false;
      if(r.acting)return true;
      const tale=tales[r.kind],page=tale.pages[r.step];
      if(action==='tale-back'&&r.step>0)turn(r,-1);
      if(action==='tale-compare'&&page.compare){
        r.comparing=!r.comparing;r.auto=false;ui.refresh();
      }
      if(action==='tale-pick'&&page.choices?.includes(Number(value))){
        if(Number(value)===page.right)useProp(r);
        else{
          controls.querySelector('[data-action="tale-pick"][data-value="'+page.right+'"]').dataset.hint='true';
          feedback.textContent=page.ask+' 再试一次。';
          if(r.auto&&!sound.reading)tell(r);
        }
      }
      if(action==='tale-next'&&!page.ask){
        if(r.step===tale.pages.length-1){sound.stop();ui.advance(true);}else turn(r,1);
      }
      if(action==='tale-voice'){
        if(sound.reading?.kind==='tale'){
          r.auto=false;sound.stop();controls.querySelector('[data-action="tale-auto"]').setAttribute('aria-pressed','false');
        }else tell(r);
      }
      if(action==='tale-auto'){
        r.auto=!r.auto;controls.querySelector('[data-action="tale-auto"]').setAttribute('aria-pressed',String(r.auto));
        if(r.auto&&!sound.reading)tell(r);
      }
      return true;
    }
    return {render,act,readingStep,readingChanged};
  }
  window.PrincessTheatre=Object.freeze({createRound,mount});
})();
