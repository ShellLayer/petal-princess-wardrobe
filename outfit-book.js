/* Illustrated outfit matching and a small rack of favourites shared with the bedroom. */
(() => {
  'use strict';
  const D=window.PrincessData, files=window.PrincessRenderer.files;
  const phrases=window.PrincessVoiceCatalog.fittingPrompts;
  const $=id=>document.getElementById(id);
  const stages=['dress','headwear','accessory'];
  const headings=['找衣裳','找头饰','找小物'];
  const symbols=['dress','crown','wand'];
  const bookKey='petal-princess-favourites-v1';
  const capacity=6;

  function illustration(look,src,large=false){
    const frame=document.createElement('span');
    frame.className='book-illustration';
    const backdrop=large?files.scenes[look.scene]:files.sceneThumbnails[look.scene];
    frame.style.backgroundImage='url("'+backdrop+'")';
    frame.style.backgroundPositionY=(D.scene[look.scene].focusY*100)+'%';
    frame.style.backgroundPosition='50% '+D.scene[look.scene].focusY*100+'%';
    const figure=new Image();
    figure.alt='';figure.draggable=false;
    if(src)figure.src=src;
    frame.append(figure);
    return frame;
  }
  function action(label,icon){
    const b=document.createElement('button');
    b.type='button';
    if(icon)b.innerHTML=D.icon(icon);
    b.append(label);
    return b;
  }
  function mix(items){
    const result=items.slice();
    for(let i=result.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [result[i],result[j]]=[result[j],result[i]];
    }
    return result;
  }

  function init({thumbnail,speak,voicePlayer,chime,wear,portrait,current,normalize,validPortrait,clothingName}){
    const invites=$('invitation-dialog'),grid=$('invitation-grid'),game=$('match-game');
    const favourites=$('favourite-dialog'),contents=$('favourite-contents'),note=$('favourite-note');
    let play=false,entry=null,stage=0,hint='',lastGuide;
    function stopPrompt(){
      if(lastGuide&&lastGuide===voicePlayer.reading)voicePlayer.stop();
      lastGuide=null;
    }
    function say(text,manual=false){
      stopPrompt();
      const previous=voicePlayer.reading;
      if(manual)voicePlayer.guide(text);else speak(text);
      if(voicePlayer.reading!==previous)lastGuide=voicePlayer.reading;
    }
    for(const dialog of [invites,favourites])dialog.addEventListener('close',()=>{
      if(!dialog.open)stopPrompt();
    });
    function choose(matching){
      play=matching;entry=null;stage=0;
      $('book-demo').hidden=!matching;
      grid.hidden=false;game.hidden=true;game.replaceChildren();
      $('invitation-title').textContent=play?'我来搭':'游园请帖';
      hint=play?phrases['invitation-choose']:'小公主收到邀请啦，想去哪里玩？';
      const cards=D.invitations.map((item,i)=>{
        const b=action('');
        b.dataset.invitation=i;
        b.setAttribute('aria-label',(play?'搭':'去')+item.name);
        const heading=document.createElement('strong');heading.textContent=item.name;
        b.append(illustration(item.look,files.invitationLooks[i]),heading);
        return b;
      });
      grid.replaceChildren(...cards);
      if(!invites.open)invites.showModal();
      grid.scrollTop=0;
      say(hint);
    }
    function finish(item){
      stopPrompt();invites.close();wear(item.look,item);
    }
    function renderMatch(){
      grid.hidden=true;game.hidden=false;
      const done=stage===stages.length;
      const kind=stages[stage];
      $('invitation-title').textContent=entry.name;
      hint=phrases[done?'match-finish':'find-'+kind];
      const model=illustration(entry.look,files.invitationLooks[D.invitations.indexOf(entry)],true);
      const panel=document.createElement('div');panel.className='match-panel';
      const steps=document.createElement('div');steps.className='match-steps';
      for(const [i,symbol] of symbols.entries()){
        const icon=document.createElement('span');
        icon.innerHTML=D.icon(i<stage?'check':symbol);
        if(i===stage)icon.setAttribute('aria-current','step');
        if(i<stage)icon.className='matched';
        icon.setAttribute('aria-label',headings[i]+(i<stage?'已完成':''));
        steps.append(icon);
      }
      const prompt=document.createElement('h3');
      prompt.textContent=done?'搭好啦！':headings[stage];
      prompt.tabIndex=-1;
      panel.append(steps,prompt);
      if(done){
        const accept=action('穿上这套','check');accept.className='book-primary';
        accept.onclick=()=>finish(entry);panel.append(accept);
      }else{
        const target=entry.look[kind];
        const candidates=D.invitations.map(item=>item.look[kind]);
        const others=mix([...new Set(candidates)].filter(id=>id!==target)).slice(0,2);
        const tray=document.createElement('div');tray.className='match-options';
        const piece=(id,part)=>thumbnail(kind,id).replaceAll('thumb-'+kind+'-'+id,part+'-'+kind+'-'+id);
        const detail=document.createElement('span');
        detail.className='match-detail';
        detail.setAttribute('aria-hidden','true');
        detail.innerHTML=piece(target,'sample');
        model.append(detail);
        let correct;
        for(const id of mix([target,...others])){
          const b=action('');
          if(id===target)correct=b;
          b.setAttribute('aria-label',D[kind][id].name);
          b.innerHTML=piece(id,'match');
          b.onclick=()=>{
            if(id!==target){
              correct.classList.add('match-hint');
              say(phrases['match-retry']);return;
            }
            chime(false);stage++;renderMatch();
          };
          tray.append(b);
        }
        panel.append(tray);
      }
      const back=action('换张请帖','story');back.className='match-back';
      back.onclick=()=>choose(true);
      panel.append(back);
      game.replaceChildren(model,panel);
      prompt.focus({preventScroll:true});
      say(hint);
    }
    $('match-button').onclick=()=>choose(true);
    $('invitation-button').onclick=()=>choose(false);
    $('book-hear').onclick=()=>say(hint,true);
    grid.onclick=event=>{
      const card=event.target.closest('[data-invitation]');
      if(!card)return;
      entry=D.invitations[Number(card.dataset.invitation)];
      if(play)renderMatch();else finish(entry);
    };

    // Keep the album's twelve photographs and the six reusable outfits in separate stores.
    const rack=window.PrincessAlbum.create(bookKey,row=>{
      const look=normalize(row?.look),thumb=validPortrait(row?.thumb);
      if(!look||!thumb||typeof row.id!=='string')return null;
      const old=validPortrait(row.look.portrait);
      if(old)look.portrait=old;
      return {id:row.id,look,thumb};
    },capacity);
    let replacing=false,replaceId=null,saving=false;
    function alreadyKept(outfit,entries){
      return entries.some(item=>JSON.stringify(item.look)===JSON.stringify(outfit));
    }
    function drawRack(){
      const entries=rack.list(),outfit=current();
      const same=alreadyKept(outfit,entries);
      if(replaceId&&!entries.some(row=>row.id===replaceId))replaceId=null;
      const row=document.createElement('div');
      row.className='rack-actions';
      if(saving){
        const busy=action('正在收好…','heart');
        busy.disabled=true;row.append(busy);
      }else if(replacing){
        const cancel=action('返回','undo');
        cancel.onclick=()=>{replacing=false;replaceId=null;drawRack();};
        const confirm=action('确认换掉','check');
        confirm.className='book-primary';confirm.disabled=!replaceId;
        confirm.onclick=storeOutfit;
        row.append(cancel,confirm);
      }else{
        const save=action(same?'已收好':'收好这套',same?'check':'heart');
        save.className='book-primary';save.disabled=!outfit||same;
        save.onclick=storeOutfit;
        const count=document.createElement('span');count.textContent=entries.length+' / '+capacity;
        row.append(save,count);
      }
      const cards=document.createElement('div');cards.className='rack-pictures';
      for(const [i,item] of entries.entries()){
        const b=action('');
        b.disabled=saving;
        b.setAttribute('aria-label',(replacing?'换掉':'穿回')+'第'+(i+1)+'套，'+clothingName('dress',item.look.dress));
        if(replacing)b.setAttribute('aria-pressed',String(replaceId===item.id));
        b.append(illustration(item.look,item.thumb));
        b.onclick=()=>{
          if(replacing){
            replaceId=item.id;drawRack();say(phrases['favourite-replace']);return;
          }
          stopPrompt();favourites.close();wear(item.look);
        };
        cards.append(b);
      }
      if(!entries.length&&outfit){
        const preview=illustration(outfit,outfit.portrait,true);
        preview.classList.add('rack-current');
        cards.append(preview);
        if(!outfit.portrait)portrait(outfit).then(src=>{preview.firstChild.src=src;}).catch(()=>preview.remove());
      }
      const scroll=contents.querySelector('.rack-pictures')?.scrollTop||0;
      contents.replaceChildren(row,cards);
      if(replacing)cards.scrollTop=scroll;
      note.textContent=saving?'正在收好这套搭配…':replacing?(replaceId?'换掉选中的这一套吗？':'选一套要换掉的搭配。'):
        !outfit?'等新衣裳穿好，再来收好这套。':entries.length?'点图片，就能穿回来。':'点爱心，收好这身打扮。';
    }
    async function storeOutfit(){
      const outfit=current(),entries=rack.list();
      if(!outfit||saving||alreadyKept(outfit,entries))return;
      if(!replaceId&&entries.length>=capacity){
        replacing=true;drawRack();say(phrases['favourite-full']);return;
      }
      saving=true;
      const oldId=replaceId;
      drawRack();
      try{
        const thumb=outfit.portrait||await portrait(outfit);
        const id=JSON.stringify(outfit);
        const result=await rack.save({id,look:outfit,thumb},oldId);
        if(!favourites.open)return;
        replaceId=null;
        replacing=result.status==='full'||result.status==='changed';
        saving=false;drawRack();
        if(replacing){say(phrases['favourite-full']);return;}
        note.textContent=result.persisted?'收好啦！点图就能穿回来。':'这次先收在这里，关闭页面后可能会消失。';
        if(result.persisted)say(phrases['favourite-kept']);
      }catch{
        if(favourites.open){saving=false;drawRack();note.textContent='这套还没收好，请再点一次。';}
      }finally{saving=false;}
    }
    $('favourite-button').onclick=()=>{
      replacing=false;replaceId=null;drawRack();favourites.showModal();
      say(phrases['favourite-open']);
    };
    window.addEventListener('storage',event=>{
      if(favourites.open&&(event.key===bookKey||event.key===null))drawRack();
    });
  }
  window.PrincessOutfitBook=Object.freeze({init});
})();
