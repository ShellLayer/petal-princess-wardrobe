/* Post-dress-up play. The field and souvenir use the same positions and illustrated pieces. */
(() => {
  'use strict';
  const D = window.PrincessData, R = window.PrincessRenderer;
  const book=window.PrincessPlaybook, activities=window.PrincessActivities;
  const primer=window.PrincessPrimer, lessons=window.PrincessPrimerGames;
  const festivalBook=window.PrincessFestival;
  const tales=window.PrincessTales.tales;
  const groups=[...book.groups,...primer.groups,{id:'tales',name:'成语故事馆',cover:book.pictures.dragon},{id:'festival',name:'古装表演',cover:4}], primerStart=12+book.names.length;
  const names = ['牡丹','菊花','牵牛花','花篮','沙燕','蝴蝶','金鱼','线轴','圆圆灯','莲花灯','宫灯','灯芯',...book.names,...primer.names];
  const games = {
    flowers: {name:'花篮采花', hint:'点三朵花，把花装进篮子。', cover:3, finish:'花篮装满啦'},
    kites: {name:'纸鸢配对', hint:'找一样的风筝，送它上天。', cover:4, finish:'三只风筝飞起来啦'},
    lantern: {name:'做盏花灯', hint:'选灯形、贴花纹，再点亮。', cover:9, finish:'你的花灯亮啦'},
    ...book.games,...primer.games,...festivalBook.games,...Object.fromEntries(Object.entries(tales).map(([id,tale])=>[id,{...tale,group:'tales',finish:'故事讲完啦'}]))
  };
  const lanterns = [8, 9, 10], ornaments = [0, 5, 6];
  const previews=window.PrincessVoiceCatalog.previews;
  const listenGames=new Set(['flowers','kites','lantern','snacks','brocade','music']);
  const bloomSpots = [[57,24], [84,41], [53,62]];
  const flightSpots = [[58,21], [84,34], [61,53]];
  const basketSpots = [[68,76], [82,76], [75,73.5]];
  const byId = id => document.getElementById(id);
  const pieceUrl = id => id<12 ? R.files.playPieces[id] : id<primerStart ? R.files.learningPieces[id-12] : R.files.primerPieces[id-primerStart];
  const wordCards=new Map();
  function illustratedCard(s){
    const key=s.origin?s.origin+'-'+s.era:s.glyph;
    if(!wordCards.has(key)){
      const ready=Promise.all([R.loadImage(pieceUrl(s.id)),s.origin?R.loadImage(window.PrincessOrigins.formUrl(s.origin,s.era)):null]).then(([image,ancient])=>{
        const card=document.createElement('canvas');lessons.drawCard(card,image,s.glyph,ancient,s.era);return card;
      }).catch(error=>{wordCards.delete(key);throw error;});
      wordCards.set(key,ready);
    }
    return wordCards.get(key);
  }
  const sprite = (id,x,y,size) => ({id,x,y,size});
  function shuffle(items) {
    const result = items.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i],result[j]] = [result[j],result[i]];
    }
    return result;
  }
  function newRound(kind) {
    if(festivalBook.isGame(kind))return festivalBook.createRound(kind);
    if(tales[kind])return window.PrincessTheatre.createRound(kind,shuffle);
    if(primer.games[kind])return lessons.createRound(kind,shuffle);
    if(book.games[kind])return activities.createRound(kind,shuffle);
    return {kind, collected:[], flowers:shuffle([0,1,2]), order:shuffle([4,5,6]),
      choices:shuffle([4,5,6]), shape:null, ornament:null, lit:false};
  }
  function progress(round) {
    return round.kind === 'lantern'
      ? Number(round.shape !== null) + Number(round.ornament !== null) + Number(round.lit)
      : round.collected.length;
  }
  function arrangement(round) {
    if(tales[round?.kind]){
      const page=tales[round.kind].pages[round.step];
      const sprites=page.compare&&round.comparing?[{...page.props[0],id:page.compare.picture}]:page.props;
      return {sprites,threads:[],light:false};
    }
    if(round&&primer.games[round.kind])return {sprites:lessons.pieces(round),threads:[],light:false};
    if(round&&book.games[round.kind])return {sprites:activities.pieces(round),threads:[],light:false};
    const sprites = [], threads = [];
    let light = false;
    if (round?.kind === 'flowers') {
      const basket = sprite(3,75,76,34);
      sprites.push(basket);
      for (const [i,id] of round.collected.entries()) sprites.push(sprite(id,...basketSpots[i],15));
      // The lower woven rim sits in front of the picked flowers.
      if (round.collected.length) sprites.push({...basket, frontFrom:.69});
    }
    if (round?.kind === 'kites') {
      for (const [i,id] of round.collected.entries()) {
        const [x,y] = flightSpots[i];
        threads.push([78,85,70,68,x+13,y+20,x,y+3]);
        sprites.push(sprite(id,x,y,20));
      }
      sprites.push(sprite(7,78,85,19));
    }
    if (round?.kind === 'lantern' && round.shape !== null) {
      threads.push([72,0,71.4,7,72.5,15,72,50]);
      sprites.push(sprite(round.shape,72,50,40));
      if (round.ornament !== null) {
        const center = round.shape === 9 ? 48 : 45;
        sprites.push(sprite(round.ornament,72,center,10));
      }
      light = round.lit;
    }
    return {sprites,threads,light};
  }
  const strokeColor = '#856444';
  function threadPath(t) { return 'M'+t[0]+' '+t[1]+' C'+t.slice(2).join(' '); }
  function position(node, x, y, size) {
    node.style.left = x+'%'; node.style.top = y+'%'; node.style.width = size+'%';
  }
  function paintProps(holder, round) {
    const {sprites,threads,light} = arrangement(round);
    const layers = document.createDocumentFragment();
    if (threads.length) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 100 100'); svg.setAttribute('preserveAspectRatio','none');
      svg.classList.add('outing-threads');
      for (const t of threads) {
        const line = document.createElementNS(svg.namespaceURI,'path');
        line.setAttribute('d',threadPath(t)); line.setAttribute('fill','none');
        line.setAttribute('stroke',strokeColor); line.setAttribute('stroke-width','1.25');
        line.setAttribute('vector-effect','non-scaling-stroke'); svg.append(line);
      }
      layers.append(svg);
    }
    if (light) {
      const glow = document.createElement('span'); glow.className='outing-light';
      position(glow,72,48,72); layers.append(glow);
    }
    for (const s of sprites) {
      let image;
      if(s.glyph){
        image=document.createElement('canvas');image.width=image.height=256;
        illustratedCard(s).then(card=>image.getContext('2d').drawImage(card,0,0)).catch(()=>{});
      }else image=toy(s.id);
      image.className='outing-prop'; position(image,s.x,s.y,s.size);
      if(s.motion)image.dataset.motion=s.motion;
      if(s.lift)image.style.transform='translate(-50%,'+(-50-100*s.lift)+'%)';
      if (s.frontFrom) image.style.clipPath='inset('+s.frontFrom*100+'% 0 0)';
      layers.append(image);
    }
    holder.replaceChildren(layers);
  }

  async function drawKeepsake(ctx, round, width, height) {
    const {threads,sprites,light} = arrangement(round), sx = width/100, sy = height/100;
    const images = await Promise.all(sprites.map(s => s.glyph?illustratedCard(s):R.loadImage(pieceUrl(s.id))));
    ctx.save();
    try {
      ctx.strokeStyle=strokeColor; ctx.lineWidth=1.8;
      for (const t of threads) {
        ctx.beginPath(); ctx.moveTo(t[0]*sx,t[1]*sy);
        ctx.bezierCurveTo(t[2]*sx,t[3]*sy,t[4]*sx,t[5]*sy,t[6]*sx,t[7]*sy); ctx.stroke();
      }
      if (light) {
        const x=72*sx,y=48*sy,r=36*sx;
        const glow=ctx.createRadialGradient(x,y,0,x,y,r);
        glow.addColorStop(0,'#fff7b9'); glow.addColorStop(.48,'#ffcc69c9'); glow.addColorStop(1,'#ffda6800');
        ctx.fillStyle=glow;ctx.fillRect(x-r,y-r,2*r,2*r);
      }
      sprites.forEach((s,i) => {
        const size=s.size*sx, x=s.x*sx-size/2, y=s.y*sy-size*(.5+(s.lift||0)), start=s.frontFrom||0;
        const image=images[i], w=image.naturalWidth||image.width, h=image.naturalHeight||image.height;
        ctx.drawImage(image,0,h*start,w,h*(1-start),x,y+size*start,size,size*(1-start));
      });
    } finally { ctx.restore(); }
  }
  function toy(id) {
    const image = new Image(); image.src=pieceUrl(id); image.alt=''; image.draggable=false;
    return image;
  }
  function el(tag, className, text) {
    const node=document.createElement(tag); if(className)node.className=className;
    if(text!==undefined)node.textContent=text; return node;
  }
  function button(action, value, className, label) {
    const node=el('button',className); node.type='button'; node.dataset.action=action;
    if(value!==null)node.dataset.value=String(value); node.setAttribute('aria-label',label); return node;
  }
  function toyChoices(action, values) {
    const group=el('div','outing-tiles');
    for(const id of values) {
      const b=button(action,id,'outing-tile',names[id]); b.append(toy(id),el('span','',names[id])); group.append(b);
    }
    return group;
  }
  function textButton(action,label,primary=false) {
    const b=button(action,null,primary?'outing-action':'outing-exit',label); b.textContent=label; return b;
  }
  function slots(ids,done) {
    const row=el('div','outing-slotbar'); row.setAttribute('aria-label','已完成 '+done+' 步，共 3 步');
    ids.forEach((id,i)=>{
      const slot=el('span','outing-slot'); const image=toy(id); if(i>=done)image.className='pending';
      slot.append(image); row.append(slot);
    });
    return row;
  }

  function init({getLook, selectScene, takePhoto, describe, speak, chime, toast, music, readAlong, readPrompts,readTales}) {
    const dialog=byId('outing-dialog'), field=byId('outing-field'), targets=byId('outing-targets'),
      controls=byId('outing-controls'), feedback=byId('outing-feedback'), prompt=byId('outing-prompt');
    const destinations=D.outingDestinations;
    let view='menu', round=null, placePage=0, artRequest=0, avatarKey='', avatarUrl='';
    let opener=null, group='garden',shelfPage=0;
    const listenButton=byId('outing-listen');
    const ui={field,getLook,controls,targets,prompt,feedback,el,button,toy,textButton,names,position,
      speak,chime,readAlong,readPrompts,readTales,voiceFailed:message=>{if(dialog.open)feedback.textContent=message;else toast(message);},
      getRound:()=>round,refresh:()=>render(false),resume:()=>{view='play';render(true);},advance:done=>{
        view=done?'done':'play';render(true);
        if(!tales[round.kind]&&!book.poems[round.kind]&&round.kind!=='music'){
          chime(done);if(done&&round.kind!=='origins')speak(games[round.kind].finish);
          if(!done&&round.kind==='snacks')speak(prompt.textContent);
        }
      }};
    const studio=activities.mount(ui),school=lessons.mount(ui,studio.sound);
    const theatre=window.PrincessTheatre.mount(ui,studio.sound);
    const festival=festivalBook.mount(ui,studio.sound);
    ui.readingChanged=reading=>{
      music.setVoice(Boolean(reading));
      theatre.readingChanged(reading);
      const index=reading?.kind==='guide'?reading.index:-1;
      if(view==='menu'){
        for(const button of controls.querySelectorAll('[data-preview]')){
          const isPlaying=index===window.PrincessVoiceCatalog.indexOf(previews[button.dataset.preview]);
          button.setAttribute('aria-pressed',String(isPlaying));
        }
      }
      if(!listenButton.hidden)showListening(index===window.PrincessVoiceCatalog.indexOf(playHint()));
    };
    function showListening(playing){
      listenButton.setAttribute('aria-pressed',String(playing));
      listenButton.lastElementChild.textContent=playing?'停一下':'听玩法';
    }
    const controller=kind=>festivalBook.isGame(kind)?festival:tales[kind]?theatre:primer.games[kind]?school:book.games[kind]?studio:null;
    function say(message) { feedback.textContent=message; speak(message); }
    async function refreshArt() {
      const request=++artRequest, look=getLook();
      const performance=festivalBook.isGame(round?.kind)?round:null;
      if(tales[round?.kind])look.scene=tales[round.kind].scene;
      const name=D.scene[look.scene].name;
      const waiting=byId('outing-loading'), retry=byId('outing-retry');
      waiting.hidden=field.dataset.ready==='true'; retry.hidden=true; byId('outing-load-note').textContent='小公主正在路上…';
      byId('outing-location-name').textContent=name;
      try {
        const key=(performance?'stage:':'garden:')+JSON.stringify({...look,scene:0});
        const doll=key===avatarKey ? Promise.resolve(avatarUrl) : performance||look.portrait ? R.poseImage(look) : R.forPhoto(look).then(async sources=>{
          const url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(R.portraitSvg(look,sources));
          await R.loadImage(url); return url;
        });
        const [url,background]=await Promise.all([doll,R.loadScene(R.files.scenes[look.scene])]);
        if(request!==artRequest || !dialog.open)return;
        avatarKey=key; avatarUrl=url;
        const bg=byId('outing-background'); bg.style.objectPosition='50% '+(D.scene[look.scene].focusY*100)+'%';
        bg.src=background.src;bg.dataset.scene=String(look.scene);
        const avatar=byId('outing-princess');
        if(avatar.getAttribute('src')!==url)avatar.src=url;
        avatar.alt=describe(look);
        waiting.hidden=true; field.dataset.ready='true';
        if(performance)festival.afterPose(performance);
      } catch {
        if(request!==artRequest || !dialog.open)return;
        byId('outing-load-note').textContent='这处风景还没画好，点一下再试试。';
        waiting.hidden=false;retry.hidden=false; field.dataset.ready='false';
      }
    }
    function gameChoice(id,game,art) {
      const row=el('div','outing-game');
      const gate=id==='festival';
      const card=button(gate?'group':'start',id,'outing-choice',game.name);
      if(gate)row.classList.add('festival-gate');
      card.setAttribute('aria-description',game.hint);
      const copy=el('span');
      const title=el('strong','',game.name.split('（')[0]);
      const detail=game.name.slice(title.textContent.length);
      if(detail)title.append(el('span','title-detail',detail));
      copy.append(title,el('small','',game.hint));
      card.append(art,copy);
      const preview=button('preview',null,'outing-preview','听介绍，'+game.name);
      preview.dataset.preview=id;
      preview.setAttribute('aria-pressed','false');
      preview.innerHTML=D.icon('sound-on');
      row.append(card,preview);
      return row;
    }
    function menuCards() {
      const cards=document.createDocumentFragment(),shelves=el('div','garden-shelves');
      shelves.setAttribute('role','group');shelves.setAttribute('aria-label','选择游戏馆');
      for(const shelf of groups){
        if(shelf.id==='festival')continue;
        const b=button('group',shelf.id,'garden-shelf',shelf.name);
        b.setAttribute('aria-pressed',String(shelf.id===group));b.append(toy(shelf.cover),el('span','',shelf.id==='tales'?'故事馆':shelf.name));
        shelves.append(b);
      }
      const list=el('div','outing-choices');
      if(group==='festival')list.classList.add('festival-cards');
      const selections=Object.entries(games).filter(([,game])=>(game.group||'garden')===group);
      for(const [id,game] of selections.slice(4*shelfPage,4*shelfPage+4)) {
        const art=festivalBook.isGame(id)?festivalBook.cover(id,getLook()):toy(game.cover);
        list.append(gameChoice(id,game,art));
      }
      // The stage is a destination in the garden. Its large fourth activity
      // card stays alongside the flowers, matching kites and lanterns on phones.
      if(group==='garden'&&shelfPage===0){
        const frame=new Image();frame.src=R.files.festivalArt[3];frame.alt='';frame.draggable=false;
        list.append(gameChoice('festival',{name:'古装表演',hint:'放纸鸢，排舞步。'},frame));
      }
      if(group==='festival'){
        const listen=textButton('festival-intro','听玩法');
        listen.innerHTML=D.icon('sound-on')+'<span>听玩法</span>';
        listen.classList.add('festival-action','festival-intro');
        cards.append(list,listen,shelves);
      }
      else cards.append(shelves,list);
      if(selections.length>4){
        const nav=el('div','outing-pager'),previous=textButton('shelf-prev','上一组'),next=textButton('shelf-next','下一组');
        const count=Math.ceil(selections.length/4);
        previous.disabled=shelfPage===0;next.disabled=shelfPage+1>=count;
        previous.prepend(el('span','page-arrow','←'));next.append(el('span','page-arrow','→'));
        nav.append(previous,el('span','',(shelfPage+1)+' / '+count),next);cards.append(nav);
      }
      return cards;
    }
    function placeCards() {
      const pageCount=Math.ceil(destinations.length/6), look=getLook();
      const cards=el('div','outing-places');
      for(const id of destinations.slice(placePage*6,placePage*6+6)) {
        const scene=D.scene[id], b=button('place',id,'outing-place',scene.name), img=new Image();
        img.src=R.files.sceneThumbnails[id]; img.alt=''; img.style.objectPosition='50% '+(scene.focusY*100)+'%';
        b.setAttribute('aria-pressed',String(id===look.scene)); b.append(img,el('span','',scene.name)); cards.append(b);
      }
      const pager=el('div','outing-pager'), prev=textButton('previous','上一页'), next=textButton('next','下一页');
      prev.disabled=placePage===0; next.disabled=placePage+1>=pageCount;
      pager.append(prev,el('span','',(placePage+1)+' / '+pageCount),next);
      controls.append(cards,pager);
    }
    function playHint() {
      if(round?.kind==='kites'&&view==='play')return '找一只相同的'+names[round.order[progress(round)]]+'风筝';
      return prompt.textContent;
    }
    function flowerTargets() {
      round.flowers.forEach((id,i)=>{
        if(round.collected.includes(id))return;
        const b=button('pick',id,'outing-flower','采'+names[id]);position(b,...bloomSpots[i],22);
        b.append(toy(id));targets.append(b);
      });
    }
    function showPlay() {
      const n=progress(round);
      if(round.kind==='flowers') {
        const wanted=round.requested?.[0];
        prompt.textContent=round.requested?'找一找，哪朵是'+names[wanted]+'？':'点花朵，装进篮子';
        flowerTargets();
        const remaining=round.requested||round.flowers.filter(i=>!round.collected.includes(i));
        const sequence=slots(round.collected.concat(remaining),n);
        if(round.requested)sequence.children[n].classList.add('wanted');
        const modes=el('div','flower-modes');
        const mode=textButton('flower-mode',round.requested?'自由采花':'听名字采花');
        mode.innerHTML=D.icon(round.requested?'flower':'sound-on')+'<span>'+mode.textContent+'</span>';
        modes.append(sequence,mode);controls.append(modes);
        feedback.textContent='篮子里有 '+n+' 朵花。';
      } else if(round.kind==='kites') {
        const target=round.order[n], sample=el('div','outing-sample');
        prompt.textContent='找一只相同的风筝';
        sample.append(toy(target),el('span','','找'+names[target]+'风筝'));
        controls.append(sample,toyChoices('match',round.choices));
        feedback.textContent='已经放飞 '+n+' 只。';
      } else {
        prompt.textContent=['选一盏喜欢的灯','给花灯贴个花纹','点亮你的花灯'][n];
        if(n===0)controls.append(toyChoices('shape',lanterns));
        if(n===1)controls.append(toyChoices('ornament',ornaments));
        if(n===2) {
          const light=textButton('light','点亮花灯',true);light.prepend(toy(11));controls.append(light);
          targets.append(button('light',null,'lantern-target','点画里的花灯'));
        }
      }
    }
    function render(focusPrompt=false) {
      dialog.dataset.view=view; dialog.dataset.game=round?.kind||'';
      const onStage=festivalBook.isGame(round?.kind);
      const focused=onStage&&controls.contains(document.activeElement)?document.activeElement:null;
      dialog.toggleAttribute('data-festival',onStage);
      if(!onStage)festival.clearScene();
      const listening=Boolean(round && (round.kind==='music'||book.poems[round.kind]||tales[round.kind]));
      music.setListening(listening);
      byId('outing-music').hidden=listening;
      const page=tales[round?.kind]?.pages[round.step];
      if(!round?.acting)delete field.dataset.actionScene;
      field.dataset.pose=view==='play'&&page?page.pose:'';
      dialog.toggleAttribute('data-theatre',!!page);
      field.hidden=view==='places'; targets.replaceChildren(); controls.replaceChildren(); feedback.textContent='';
      prompt.parentElement.querySelector('.primer-toolbar')?.remove();
      byId('outing-destination').hidden=view!=='menu'; byId('outing-menu').hidden=view==='menu';
      const demo=byId('outing-demo');
      const tree=round?.kind==='origins'&&round.word==='tree'&&round.phase==='compare';
      demo.hidden=view!=='play'||!(tree||round?.kind==='joinfish');
      if(!demo.hidden){
        demo.dataset.film=tree?'wood':'fish';
        demo.setAttribute('aria-label',tree?'看木字怎么变':'看数小鱼示范');
      }
      listenButton.hidden=view!=='play'||!listenGames.has(round?.kind);
      showListening(false);
      byId('outing-title-text').textContent=round?games[round.kind].name:group==='festival'?'古装表演':'游园小游戏';
      if(view==='menu') { prompt.textContent=group==='festival'?festivalBook.welcome:'想玩什么？'; controls.append(menuCards()); }
      if(view==='places') { prompt.textContent='选一处风景'; placeCards(); }
      if(view==='play'){const activity=controller(round.kind);if(activity)activity.render(round,false);else showPlay();}
      if(view==='done') {
        prompt.textContent=games[round.kind].finish;
        controller(round.kind)?.render(round,true);
        const actions=el('div','outing-actions');
        const photo=textButton('photo','拍张游园照',true),again=textButton('replay','再玩一次');
        photo.insertAdjacentHTML('afterbegin',D.icon('camera'));
        again.insertAdjacentHTML('afterbegin',D.icon('replay'));
        actions.append(photo,again);controls.append(actions);
      }
      paintProps(byId('outing-props'),round);
      if(onStage){festival.paint(round);refreshArt();}
      if(focusPrompt){
        controls.closest('.outing-panel').scrollTop=0;
        const firstTarget=[...targets.querySelectorAll('button')].find(node=>node.getClientRects().length);
        (firstTarget||prompt).focus({preventScroll:true});
      }else if(focused?.dataset.action){
        const match=[...controls.querySelectorAll('button')].find(b=>!b.disabled&&b.dataset.action===focused.dataset.action&&b.dataset.value===focused.dataset.value);
        (match||controls.querySelector('button:not(:disabled)')||prompt).focus({preventScroll:true});
      }
    }
    function start(kind,findFlowers=false) {
      studio.stop();festival.clearScene();round=newRound(kind);
      if(findFlowers)round.requested=shuffle(round.flowers);
      view='play'; render(true);
      if(tales[kind]){field.dataset.ready='false';refreshArt();theatre.readingStep(round);}
      else if(primer.games[kind]||book.poems[kind])controller(kind).readingStep(round);
      else if(kind==='music')studio.sound.prepareMusic();
      else if(findFlowers)studio.sound.guide(playHint());
      else speak(playHint());
    }
    function advance(message) {
      const finished=progress(round)===3; view=finished?'done':'play'; chime(finished); render(true);
      if(round.requested) {
        studio.sound.guide(finished?games.flowers.finish:playHint());
        return;
      }
      if(finished) { speak(games[round.kind].finish); return; }
      if(round.kind==='kites')message+=' 找找'+names[round.order[progress(round)]]+'风筝。';
      if(round.kind==='lantern')message+=' '+prompt.textContent+'。';
      say(message);
    }
    function backToMenu() {
      const leavingStory=!!tales[round?.kind];
      const leavingStage=festivalBook.isGame(round?.kind);
      studio.stop();view='menu';round=null;render(true);
      if(leavingStory||leavingStage){field.dataset.ready='false';refreshArt();}
      speak(group==='festival'?festivalBook.welcome:'选个喜欢的游戏。');
    }
    dialog.addEventListener('click',event=>{
      const b=event.target.closest('button[data-action]'); if(!b||!dialog.open||b.disabled)return;
      const action=b.dataset.action, value=b.dataset.value, id=Number(value);
      if(view==='places') {
        if(action==='place' && D.scene[id]) {
          selectScene(id); backToMenu(); field.dataset.ready='false'; refreshArt(); say('来到了'+D.scene[id].name+'。');
        } else if(action==='previous'||action==='next') {
          placePage=Math.max(0,Math.min(Math.ceil(destinations.length/6)-1,placePage+(action==='next'?1:-1)));
          render(true);
        }
        return;
      }
      if(view==='menu'&&action==='preview'){
        if(b.getAttribute('aria-pressed')==='true')studio.stop();
        else studio.sound.guide(previews[b.dataset.preview]);
        return;
      }
      if(view==='menu'&&group==='festival'&&action==='festival-intro'){studio.sound.guide(festivalBook.welcome);return;}
      if(view==='menu'&&action==='group'&&groups.some(s=>s.id===value)){
        studio.stop();group=value;shelfPage=0;render(true);
        controls.querySelector(group==='festival'?'.festival-cards button':'[data-action="group"][aria-pressed="true"]')?.focus({preventScroll:true});
        if(group==='festival')speak(festivalBook.welcome);return;
      }
      if(view==='menu'&&(action==='shelf-prev'||action==='shelf-next')){
        const total=Object.values(games).filter(game=>(game.group||'garden')===group).length;
        shelfPage=Math.max(0,Math.min(Math.ceil(total/4)-1,shelfPage+(action==='shelf-next'?1:-1)));
        studio.stop();render(true);controls.querySelector('.outing-choice')?.focus({preventScroll:true});return;
      }
      if(view==='menu' && action==='start' && Object.hasOwn(games,value)) {start(value);return;}
      if(view==='play'&&listenGames.has(round.kind)&&studio.sound.reading?.kind==='guide')studio.stop();
      const activity=round?controller(round.kind):null;
      if(activity?.act(round,action,value,view==='done'))return;
      if(view==='done') {
        if(action==='replay')start(round.kind,Boolean(round.requested));
        if(action==='photo'){const souvenir=round;studio.stop();dialog.close();takePhoto(souvenir);}
        return;
      }
      if(view!=='play'||!round)return;
      if(activity)return;
      if(round.kind==='flowers'&&action==='flower-mode'){
        round.requested=round.requested?null:shuffle(round.flowers.filter(i=>!round.collected.includes(i)));
        render(true);
        if(round.requested)studio.sound.guide(playHint());else speak(playHint());
        return;
      }
      if(round.kind==='flowers' && action==='pick' && round.flowers.includes(id) && !round.collected.includes(id)) {
        if(round.requested&&id!==round.requested[0]){
          targets.querySelector('[data-value="'+round.requested[0]+'"]').dataset.hint='true';
          studio.sound.guide(playHint());
          return;
        }
        round.requested?.shift();
        round.collected.push(id);advance(names[id]+'放进篮子啦。');
        if(!document.body.classList.contains('quiet')&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
          const [x,y]=bloomSpots[round.flowers.indexOf(id)];
          const last=round.collected.length;
          byId('outing-props').children[last].animate([
            {left:x+'%',top:y+'%',width:'21%',rotate:'-10deg'},
            {left:basketSpots[last-1][0]+'%',top:basketSpots[last-1][1]+'%',width:'15%',rotate:'0deg'}
          ],{duration:420,easing:'ease-in-out'});
        }
      }
      if(round.kind==='kites' && action==='match' && round.choices.includes(id)) {
        const target=round.order[round.collected.length];
        if(id!==target) {
          controls.querySelector('[data-value="'+target+'"]').dataset.hint='true';
          say('看看小样，找找'+names[target]+'的样子。');return;
        }
        round.collected.push(id);round.choices=shuffle(round.choices);advance(names[id]+'风筝飞起来了。');
      }
      if(round.kind==='lantern') {
        if(action==='shape' && round.shape===null && lanterns.includes(id)) {round.shape=id;advance('选好了'+names[id]+'。');}
        else if(action==='ornament' && round.shape!==null && round.ornament===null && ornaments.includes(id)) {round.ornament=id;advance('贴上了'+names[id]+'。');}
        else if(action==='light' && round.ornament!==null && !round.lit) {round.lit=true;advance('');}
      }
    });
    byId('outing-exit').addEventListener('click',()=>{studio.stop();dialog.close();});
    dialog.addEventListener('cancel',studio.stop);
    byId('outing-menu').addEventListener('click',backToMenu);
    byId('outing-retry').addEventListener('click',refreshArt);
    byId('outing-destination').addEventListener('click',()=>{studio.stop();view='places';placePage=0;render(true);});
    listenButton.addEventListener('click',()=>{
      if(listenButton.getAttribute('aria-pressed')==='true')studio.stop();
      else studio.sound.guide(playHint());
    });
    function suspend(){studio.stop();festival.suspend();}
    document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();else if(festivalBook.isGame(round?.kind))festival.paint(round);});
    byId('break-dialog').addEventListener('garden-rest',suspend);
    dialog.addEventListener('close',()=>{
      if(dialog.open)return;
      studio.stop();festival.clearScene();music.setListening(false);artRequest++;round=null;view='menu';avatarKey='';avatarUrl='';
      byId('outing-princess').removeAttribute('src');byId('outing-background').removeAttribute('src');
      targets.replaceChildren();byId('outing-props').replaceChildren();controls.replaceChildren();
      if(!document.querySelector('dialog[open]'))opener?.focus({preventScroll:true});
    });
    function open(trigger,initialGroup='garden') {
      if(dialog.open)return;
      opener=trigger;view='menu';group=initialGroup==='festival'?'festival':'garden';shelfPage=0;round=null;field.dataset.ready='false';render();
      dialog.showModal();byId('outing-title').focus({preventScroll:true});refreshArt();speak(group==='festival'?festivalBook.welcome:'想玩什么小游戏？');
    }
    return {open,sound:studio.sound};
  }
  window.PrincessOuting=Object.freeze({init, drawKeepsake, title:round=>games[round.kind].name});
})();
