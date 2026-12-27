(() => {
  'use strict';
  const D=window.PrincessData, R=window.PrincessRenderer, P=window.PrincessPoses;
  const $=(id)=>document.getElementById(id);
  document.documentElement.style.setProperty('--portrait-span',R.frame.ratio);
  const KEYS={look:'petal-princess-look-v1',settings:'petal-princess-settings-v1',album:'petal-princess-album-v1',edition:'petal-princess-edition'};
  function clone(look){
    const parts=Object.fromEntries(D.categories.map(({id})=>[id,look[id]??D.defaultLook[id]]));
    const colors=Object.fromEntries(Object.entries(D.colorPalettes).map(([id,options])=>{
      const index=look.colors?.[id];
      return [id,Number.isInteger(index)&&index>=0&&index<options.length?index:0];
    }));
    return {...parts,colors};
  }
  const optionalClothing = {
    dress: {action: '取下外装', name: '基础衣裤', icon: 'undershirt'},
    shoes: {action: '脱下鞋子', name: '赤足', icon: 'barefoot'}
  };
  const validLook = (value) => value && D.categories.every(({id}) =>
    Number.isInteger(value[id]) && (value[id] === -1 && id in optionalClothing ||
      value[id] >= 0 && value[id] < D[id].length));
  const clothingName = (kind, index) => index === -1 ? optionalClothing[kind].name : D[kind][index].name;
  const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
  const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}};
  const parameters=new URLSearchParams(location.search);
  const fittingForTutu=window.parent!==window&&parameters.get('tutu')==='wardrobe';
  const withPortrait=(outfit,portrait)=>portrait?{...outfit,portrait}:outfit;
  const validPortrait=image=>typeof image==='string'&&image.length<=180000&&/^data:image\/(webp|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(image)?image:null;
  function saveLook(){if(!fittingForTutu)write(KEYS.look,withPortrait(look,legacyPortrait));}
  function upgrade(value){
    if(!value||typeof value!=='object'||Array.isArray(value))return null;
    const next={...D.defaultLook,...value};
    if(value.shoes===undefined&&Number.isInteger(value.dress)&&value.dress>=0&&value.dress<6)next.shoes=[0,1,5,3,4,0][value.dress];
    return validLook(next)?clone(next):null;
  }
  const savedLook=read(KEYS.look,null),previous=upgrade(savedLook);
  const firstChineseVisit=read(KEYS.edition,0)!==3;
  function entryOutfit(){
    if(!fittingForTutu||!location.hash.startsWith('#look='))return null;
    try{return upgrade(JSON.parse(decodeURIComponent(location.hash.slice(6))));}catch{return null;}
  }
  function entryPortrait(){
    if(!fittingForTutu||!location.hash.startsWith('#portrait='))return null;
    try{
      return validPortrait(decodeURIComponent(location.hash.slice(10)));
    }catch{/* The ordinary wardrobe remains available. */}
    return null;
  }
  let legacyPortrait=fittingForTutu?entryPortrait():previous&&!firstChineseVisit?validPortrait(savedLook?.portrait):null;
  let look=fittingForTutu?(entryOutfit()||clone(D.defaultLook)):
    firstChineseVisit?clone(D.defaultLook):(previous||clone(D.defaultLook));
  let history=!fittingForTutu&&firstChineseVisit&&previous?[previous]:[];
  if(!fittingForTutu)write(KEYS.edition,3);
  saveLook();
  const savedSettings=read(KEYS.settings,{});
  const settings={sound:savedSettings?.sound===true,voice:savedSettings?.voice===true,poetryVoice:savedSettings?.poetryVoice!==false,primerVoice:savedSettings?.primerVoice!==false,taleVoice:savedSettings?.taleVoice!==false,quiet:savedSettings?.quiet===true,extraLarge:savedSettings?.extraLarge===true,breakMinutes:[0,5,10,15].includes(savedSettings?.breakMinutes)?savedSettings.breakMinutes:0};
  settings.music=savedSettings?.music===true;
  settings.seasonVoice=savedSettings?.seasonVoice!==false;
  settings.musicTrack=[0,1,2].includes(savedSettings?.musicTrack)?savedSettings.musicTrack:0;
  // Old hosts do not pass the music switch. Start those visits quietly as well.
  if(fittingForTutu&&parameters.get('sound')!=='on'){
    settings.sound=settings.music=settings.voice=false;
    settings.poetryVoice=settings.primerVoice=settings.taleVoice=settings.seasonVoice=false;
  }
  function saveSettings(){
    if(!fittingForTutu)write(KEYS.settings,settings);
  }
  const album=window.PrincessAlbum.create(KEYS.album,entry=>{
    const outfit=upgrade(entry?.look);
    if(!outfit||typeof entry.id!=='string'||typeof entry.thumb!=='string'||
       !entry.thumb.startsWith('data:image/jpeg;base64,')||entry.thumb.length>=160000)return null;
    // Older unposed photographs without props can keep their original scene.
    const legacyStanding=!entry.look.accessory&&(!entry.look.pose||entry.look.pose==='stand');
    return {id:entry.id,thumb:entry.thumb,originalFigure:entry.originalFigure??legacyStanding,look:withPortrait(outfit,validPortrait(entry.look.portrait))};
  });
  let category='dress', group=null, pageIndex=0, detailView=false;
  let itemsPerPage=6;
  let renderSequence=0, hasArtwork=false, displayedLook=null, previewReady;
  let transfer=null;
  let photoLook=null,photoAvailable=false,photoSaved=false,photoPending=false,photoRequest=0;
  let photoEntry=null,savingEntry=null,replacementId=null;
  let audioContext,toastTimer,particleTimer,bubbleTimer;
  let elapsedPlay=0,lastTick=performance.now();
  function icons(root=document){root.querySelectorAll('[data-icon]').forEach((node)=>{node.innerHTML=D.icon(node.dataset.icon);});}
  function toast(message){$('toast').textContent=message;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),2900);}
  const announce=(message)=>{$('live-status').textContent=message;};
  function chime(special=false){
    if(!settings.sound)return;
    try{
      audioContext||=new(window.AudioContext||window.webkitAudioContext)();
      if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});
      const start=audioContext.currentTime;
      (special?[523.25,659.25,783.99]:[659.25,880]).forEach((hz,i)=>{
        const tone=audioContext.createOscillator(),volume=audioContext.createGain(),time=start+i*.09;
        tone.type='sine';tone.frequency.value=hz;volume.gain.setValueAtTime(0,time);volume.gain.linearRampToValueAtTime(.035,time+.012);volume.gain.exponentialRampToValueAtTime(.001,time+.3);
        tone.connect(volume);volume.connect(audioContext.destination);tone.start(time);tone.stop(time+.32);tone.onended=()=>{tone.disconnect();volume.disconnect();};
      });
    }catch{/* The game can always be played silently. */}
  }
  function speak(message){
    if(settings.voice&&!document.hidden)voicePlayer.guide(message);
  }
  function particles(){
    if(settings.quiet||matchMedia('(prefers-reduced-motion: reduce)').matches||document.hidden)return;
    const holder=$('sparkles');holder.replaceChildren();clearTimeout(particleTimer);
    for(let i=0;i<9;i++){
      const star=document.createElement('span');star.className='magic-particle';star.textContent=i%3?'✧':'✦';star.style.cssText=`--x:${24+Math.random()*52}%;--y:${25+Math.random()*51}%;--size:${12+Math.random()*13}px;--delay:${i*18}ms;--color:${i%2?'#fff5d0':'#e6c883'}`;holder.append(star);
    }
    particleTimer=setTimeout(()=>holder.replaceChildren(),1100);
  }
  function description(selected){
    const using=window.PrincessPropActions[selected.accessory]?.verb;
    const shoes = selected.shoes === -1 ? '，赤着脚' : '和' + clothingName('shoes', selected.shoes);
    return `${D.scene[selected.scene].name}里，穿着${clothingName('dress', selected.dress)}${shoes}、梳着${D.hair[selected.hair].name}的小公主${selected.headwear?'，戴着'+D.headwear[selected.headwear].name:''}${selected.mask?'，戴着'+D.mask[selected.mask].name:''}${selected.wings?'，搭着'+D.wings[selected.wings].name:''}${using?'，'+using+'（'+D.accessory[selected.accessory].name+'）':''}${selected.makeup?'，搭配'+D.makeup[selected.makeup].name:''}`;
  }
  function closeUpBox(focus,mounts){
    if(focus==='hand')return P.detailBounds(look);
    if(focus==='shoes'){
      const [left,right]=D.rig.footX,sole=D.rig.soleY;
      return {x:(left+right)/2,y:sole-51,width:right-left+74,height:120};
    }
    const [left,top,right,bottom]=window.PrincessWearableLandmarks.headBounds[look.hair];
    const points=focus==='face'||mounts.length?[[left,top],[right,bottom]]:[[131,120],[231,227]];
    for(const piece of mounts)points.push(...piece.bounds);
    if(focus==='shoulders')points.push(...window.PrincessShoulderwear.framing(look.wings,look.dress));
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);
    return {x:(l+r)/2,y:(t+b)/2,width:r-l+12,height:b-t+12};
  }
  function frameCharacter(){
    const character=$('character'),scene=$('scene'),picture=$('stage-picture');
    const width=picture.clientWidth,gutter=4,leftMargin=12;
    if(!width)return;
    // Reserve the full outfit on the left and the open parasol on the right.
    // A portrait tablet can have a tall stage in a very narrow grid column.
    const maxUnit=(width-2*gutter)/(362+leftMargin+R.frame.margin);
    character.style.maxHeight=(724*maxUnit)+'px';
    let unit=character.offsetHeight/724;
    if(!unit)return;
    const centreAt=s=>Math.max(gutter+(181+leftMargin)*s,Math.min(width/2,width-gutter-(181+R.frame.margin)*s));
    const topBar=scene.querySelector('.stage-topline'),bottomBar=scene.querySelector('.stage-bottomline');
    const mounts=window.PrincessWearableFit.headMounts(look.headwear,look.hair);
    const docked=topBar.offsetHeight===0;
    if(!detailView){
      if(docked){character.style.setProperty('--figure-center',centreAt(unit)+'px');return;}
      const hairTop=window.PrincessWearableLandmarks.hair[look.hair].at(-1);
      const bounds=scene.getBoundingClientRect(),center=centreAt(unit)+bounds.left+scene.clientLeft;
      const widgets=[scene.querySelector('.scene-label'),$('outing-button'),$('undo-button')];
      const floor=parseFloat(getComputedStyle(character).bottom)||0;
      const topInk=Math.min(hairTop,...mounts.flatMap(piece=>piece.bounds.map(p=>p[1])));
      // A tall crown that sits under a toolbar button needs headroom. Wider
      // stages already put the buttons to either side of the child.
      for(const widget of widgets){
        const box=widget.getBoundingClientRect();
        if(box.right<center-111*unit||box.left>center+111*unit)continue;
        const clear=box.bottom-bounds.top-scene.clientTop+6;
        const limit=(scene.clientHeight-floor-clear)/(724-topInk);
        if(limit<unit){unit=Math.max(.01,limit);character.style.maxHeight=724*unit+'px';}
      }
      character.style.setProperty('--figure-center',centreAt(unit)+'px');
      return;
    }
    const focus=scene.dataset.detail;
    if(focus==='outfit')return;
    const box=closeUpBox(focus,mounts);
    const top=docked?12:topBar.offsetTop+topBar.offsetHeight+7;
    const bottom=docked?picture.clientHeight-12:bottomBar.offsetTop-7;
    const zoom=Math.min(focus==='shoes'?3.4:2.8,.92*width/(unit*Math.max(44,box.width)),
      Math.max(1,bottom-top)/(unit*Math.max(48,box.height)));
    const center=focus==='shoes'?Math.min(bottom-unit*zoom*box.height/2,picture.clientHeight*.78-(D.rig.soleY-box.y)*unit*zoom):(top+bottom)/2;
    character.style.setProperty('--focus-center',center+'px');
    character.style.setProperty('--focus-x',-100*box.x/362+'%');
    character.style.setProperty('--focus-y',-100*box.y/724+'%');
    character.style.setProperty('--focus-zoom',zoom);
  }
  const stageObserver=new ResizeObserver(frameCharacter);
  for(const el of [$('stage-picture'),...$('scene').querySelectorAll('.stage-topline,.stage-bottomline')])stageObserver.observe(el);
  function renderView(){
    const focus={shoes:'shoes',hair:'face',headwear:'face',mask:'face',makeup:'face',accessory:'hand',wings:'shoulders'};
    $('scene').dataset.detail=detailView?(focus[category]||'outfit'):'full';
    frameCharacter();
    $('detail-button').setAttribute('aria-pressed',String(detailView));$('detail-button').innerHTML=`${D.icon(detailView?'collapse':'zoom')}<span>${detailView?'看全身':'放大看看'}</span>`;
  }
  function renderLook(){
    if(transfer)finishTransfer(transfer);
    const selected=clone(look),sequence=++renderSequence;
    displayedLook=null;
    $('favourite-button').disabled=$('photo-button').disabled=$('photo-shortcut').disabled=true;
    $('character').setAttribute('aria-busy','true');
    if(!hasArtwork)$('scene').dataset.ready='false';
    $('loading-note').textContent=hasArtwork?'正在换装…':'小公主正在走进花园…';
    $('loading-note').hidden=false;
    $('asset-error').hidden=true;$('undo-button').disabled=history.length===0;
    previewReady=(async()=>{
      try{
        const sources=await R.prepare(selected);if(sequence!==renderSequence)return;
        const background=await R.loadScene(sources.scene);if(sequence!==renderSequence)return;
        const figure=legacyPortrait?`<svg class="rig-art" viewBox="0 0 ${R.frame.width} ${R.frame.height}" aria-hidden="true"><image href="${legacyPortrait}" width="${R.frame.width}" height="${R.frame.height}"/></svg>`:R.portraitSvg(selected,sources);
        $('character').innerHTML=`<span class="ground-shadow"></span>${figure}`;
        $('character').setAttribute('aria-label',description(selected));
        background.className='scene-artwork';background.style.objectPosition=`50% ${D.scene[selected.scene].focusY*100}%`;
        $('scene-background').replaceChildren(background);
        window.PrincessSeasons.showWeather($('scene-background'),selected.scene);
        $('scene-name').textContent=D.scene[selected.scene].name;
        frameCharacter();
        displayedLook=selected;
        $('favourite-button').disabled=$('photo-button').disabled=$('photo-shortcut').disabled=false;
        $('scene').dataset.ready='true';$('loading-note').hidden=true;hasArtwork=true;
      }catch{if(sequence===renderSequence){$('loading-note').hidden=true;$('asset-error').hidden=false;}}
      finally{if(sequence===renderSequence)$('character').setAttribute('aria-busy','false');}
    })();renderView();return previewReady;
  }
  const kept=new Set();
  const canTakeOff=new Set(['headwear','mask','wings','accessory','makeup']);
  function renderTabs(){
    $('category-tabs').innerHTML=D.categories.map(({id,name,icon})=>`<button class="category-tab" id="tab-${id}" data-category="${id}" role="tab" aria-selected="${id===category}" aria-controls="item-grid" tabindex="${id===category?'0':'-1'}">${D.icon(icon)}<span>${name}</span></button>`).join('');
  }
  const indices=()=>D.orderedIndices(category,category==='dress'?group:null);
  function revealSelection(){
    if(category==='dress'&&group&&look.dress!==-1&&D.dress[look.dress].group!==group)group=null;
    const all=indices();pageIndex=Math.max(0,Math.floor(all.indexOf(look[category])/itemsPerPage));
  }
  function thumbnail(kind,index){
    if(kind==='dress')return `<img class="dress-thumbnail" src="${R.files.dresses[index]}" alt="" draggable="false" width="150" height="150">`;
    if(kind==='hair')return `<img class="hair-thumbnail" src="${R.files.hairstyles[index]}" alt="" draggable="false" width="150" height="150">`;
    if(kind==='scene')return `<span class="scene-thumbnail" style="background-image:url('${(R.files.sceneThumbnails||R.files.scenes)[index]}');background-position:50% ${D.scene[index].focusY*100}%"></span>`;
    if(kind==='makeup'){
      const suffix=`makeup-card-${index}`;
      const art=D.renderLayer(kind,index,true).replace(/id="([^"]+)"/g,`id="$1-${suffix}"`).replace(/url\(#([^)]+)\)/g,`url(#$1-${suffix})`);
      return `<span class="makeup-thumbnail"><img src="${R.files.hair[look.hair]}" alt="" draggable="false">${art}</span>`;
    }
    if(index===0&&kind!=='shoes')return `<span class="none-thumbnail">${D.icon('none')}</span>`;
    const suffix=`thumb-${kind}-${index}`;
    const art=D.renderLayer(kind,index,true).replace(/id="([^"]+)"/g,`id="$1-${suffix}"`).replace(/url\(#([^)]+)\)/g,`url(#$1-${suffix})`);
    return `<span class="accessory-thumbnail">${art}</span>`;
  }
  function renderItems(){
    const focused=document.activeElement;
    const focusedItem=$('item-grid').contains(focused)?focused.dataset.item:undefined;
    const focusedColor=$('color-swatches').contains(focused)?focused.dataset.color:undefined;
    const all=indices(),pages=Math.max(1,Math.ceil(all.length/itemsPerPage));pageIndex=Math.min(pageIndex,pages-1);
    const current=D.categories.find((entry)=>entry.id===category);
    const keep=$('keep-piece'),locked=kept.has(category);
    keep.disabled=!!legacyPortrait;
    keep.setAttribute('aria-pressed',String(locked));
    keep.setAttribute('aria-label',(locked?'解锁':'锁定')+current.name);
    keep.innerHTML=D.icon(locked?'locked':'unlocked')+'<span>'+(locked?'已锁定':'锁定')+'</span>';
    $('random-button').disabled=kept.size===D.categories.length;
    for(const tab of document.querySelectorAll('[data-category],[data-closet-kind]')){
      tab.classList.toggle('kept',kept.has(tab.dataset.category||tab.dataset.closetKind));
    }
    $('category-description').textContent=current.hint;
    const removal = optionalClothing[category], removeButton = $('remove-clothing');
    removeButton.hidden = !removal;
    if (removal) {
      const off = look[category] === -1;
      removeButton.setAttribute('aria-pressed', String(off));
      removeButton.setAttribute('aria-label', removal.action);
      removeButton.innerHTML = D.icon(off ? 'check' : removal.icon) + '<span>' + (off ? removal.name : removal.action) + '</span>';
    }
    $('collection-count').textContent=`${D[category].length} ${category==='scene'?'处小天地':'件小美好'}`;
    $('item-grid').setAttribute('aria-labelledby',`tab-${category}`);$('item-grid').classList.toggle('scene-items',category==='scene');
    $('filter-chip').hidden=!(category==='dress'&&group);
    $('filter-chip').textContent=group?`${D.groups.find((entry)=>entry.id===group).name} · 显示全部`:'显示全部';
    const start=pageIndex*itemsPerPage;
    $('item-grid').innerHTML=all.slice(start,start+itemsPerPage).map((index)=>{
      const item=D[category][index];
      return `<button class="item-card" data-item="${index}" aria-label="${item.name}" aria-pressed="${look[category]===index}" style="--item-color:${item.color}"><span class="selected-check">${D.icon('check')}</span>${thumbnail(category,index)}<span class="item-name">${item.name}</span><span class="era-badge">${item.era}</span></button>`;
    }).join('');
    $('page-status').textContent=`${pageIndex+1} / ${pages}`;$('previous-page').disabled=pageIndex===0;$('next-page').disabled=pageIndex>=pages-1;
    $('item-pager').hidden=pages<=1;renderColors();
    if(document.documentElement.classList.contains('neighborhood-closet')){
      const shortcuts=document.querySelectorAll('[data-closet-kind]');
      let inCategoryMenu=true;
      for(const button of shortcuts){
        const selected=button.dataset.closetKind===category;
        button.setAttribute('aria-pressed',String(selected));
        if(selected)inCategoryMenu=false;
      }
      $('closet-categories').innerHTML=D.icon(inCategoryMenu?current.icon:'crown')+(inCategoryMenu?current.name:'配饰');
      $('closet-categories').setAttribute('aria-pressed',String(inCategoryMenu));
      $('closet-colors').disabled=$('color-picker').hidden;
    }
    if(focusedItem!==undefined)$('item-grid').querySelector(`[data-item="${focusedItem}"]`)?.focus({preventScroll:true});
    if(focusedColor!==undefined)$('color-swatches').querySelector(`[data-color="${focusedColor}"]`)?.focus({preventScroll:true});
  }
  function renderColors(){
    const palette=D.colorPalettes[category],picker=$('color-picker');
    const emptyAdornment=look[category]===0&&canTakeOff.has(category);
    picker.hidden = !palette || look[category] === -1 || emptyAdornment;
    if(picker.hidden){$('color-swatches').replaceChildren();return;}
    const label=D.categories.find(({id})=>id===category).name,selected=look.colors[category];
    picker.setAttribute('aria-label',`选择${label}颜色`);$('color-title').textContent=`给${label}挑个颜色`;$('color-name').textContent=palette[selected].name;
    $('color-swatches').innerHTML=palette.map((v,i)=>`<button class="color-swatch${i===0?' original-color':''}" data-color="${i}" aria-label="${label}颜色：${v.name}" aria-pressed="${i===selected}" title="${v.name}" style="--swatch:${v.color||'#e6c7ba'}"><span>${i===0?'原':D.icon('check')}</span></button>`).join('');
  }
  function setCategory(next,focus=false){
    if(!D.categories.some(({id})=>id===next))return;
    if(next==='makeup')detailView=true;else if(category==='makeup')detailView=false;
    category=next;revealSelection();renderTabs();renderItems();renderView();
    if(focus)$(`tab-${next}`).focus({preventScroll:true});chime();speak(D.categories.find(({id})=>id===next).hint);
  }
  function revealCards(){
    if(fittingForTutu)return;
    const grid=$('item-grid'), first=grid.firstElementChild;
    if(!first)return;
    const bounds=first.getBoundingClientRect(),stage=$('scene').getBoundingClientRect();
    const top=stage.right>bounds.left?stage.bottom+12:12;
    if(bounds.top<top||bounds.bottom>innerHeight)grid.scrollIntoView({block:'start'});
    else if(stage.bottom>innerHeight)$('scene').scrollIntoView({block:'start'});
  }
  function turnPage(step){
    const next=pageIndex+step;
    if(next<0||next*itemsPerPage>=indices().length)return;
    pageIndex=next;
    renderItems();
    chime();
    announce(step<0?'翻到上一页配件':'翻到下一页配件');
  }
  function setupSmallWardrobe(){
    const compact=matchMedia('(max-width:760px), (max-height:600px)');
    const routes=document.querySelector('.stage-festival-entry');
    const stage=document.querySelector('.stage-panel');
    const heading=document.querySelector('.wardrobe-heading');
    const activities=document.querySelector('.outfit-tools');
    const choose=document.createElement('button');
    choose.id='choose-clothes';
    choose.type='button';
    choose.setAttribute('aria-controls','item-grid');
    choose.innerHTML=D.icon('dress')+'挑衣裳';
    choose.addEventListener('click',()=>{
      detailView=false;
      setCategory('dress');
      revealCards();
    });
    document.querySelector('.welcome-copy').append(choose);
    function positionRoutes(){
      // Keep the picture pinned while the two longer destination buttons scroll away.
      if(compact.matches)heading.before(activities,routes);
      else{
        stage.append(routes);
        heading.after(activities);
      }
    }
    compact.addEventListener('change',positionRoutes);
    positionRoutes();
  }
  function applyLook(next,message){
    if(!validLook(next))return;
    const nextPortrait=validPortrait(next.portrait);
    next=clone(next);
    if(legacyPortrait===nextPortrait&&D.categories.every(({id})=>look[id]===next[id])&&Object.keys(D.colorPalettes).every((id)=>look.colors[id]===next.colors[id])){chime();return;}
    history.push(withPortrait(clone(look),legacyPortrait));if(history.length>30)history.shift();
    legacyPortrait=nextPortrait;look=next;saveLook();
    revealSelection();renderItems();renderLook();particles();chime();announce(message);
  }
  function updateSettings(){
    $('season-setting').checked=settings.seasonVoice;
    $('tale-setting').checked=settings.taleVoice;
    document.body.classList.toggle('quiet',settings.quiet);document.body.classList.toggle('extra-large',settings.extraLarge);
    $('size-button').setAttribute('aria-pressed',String(settings.extraLarge));$('size-button').setAttribute('aria-label',settings.extraLarge?'恢复大画面':'再放大一点');$('size-button').innerHTML=`${D.icon('zoom')}<span>${settings.extraLarge?'大画面':'再大一点'}</span>`;
    $('sound-button').innerHTML=D.icon(settings.sound?'sound-on':'sound-off');$('sound-button').setAttribute('aria-pressed',String(settings.sound));$('sound-button').setAttribute('aria-label',settings.sound?'关闭点按音效':'开启点按音效');$('sound-button').title=settings.sound?'关闭点按音效':'开启点按音效';
    $('sound-setting').checked=settings.sound;$('voice-setting').checked=settings.voice;$('poetry-setting').checked=settings.poetryVoice;$('primer-setting').checked=settings.primerVoice;$('motion-setting').checked=settings.quiet;$('size-setting').checked=settings.extraLarge;$('break-setting').value=settings.breakMinutes;saveSettings();
  }
  async function drawPortrait(canvas,selected,souvenir=null,foreground=null){
    const portrait=selected.portrait||'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(R.portraitSvg(selected,await R.forPhoto(selected)));
    const [background,doll]=await Promise.all([R.loadScene(R.files.scenes[selected.scene]),R.loadImage(portrait)]);
    const c=canvas.getContext('2d');c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);c.save();c.scale(canvas.width/720,canvas.width/720);
    try{
      c.fillStyle='#fffaf1';c.fillRect(0,0,720,1040);
      const scale=Math.max(720/background.naturalWidth,930/background.naturalHeight),cropW=720/scale,cropH=930/scale;
      c.drawImage(background,(background.naturalWidth-cropW)/2,(background.naturalHeight-cropH)*D.scene[selected.scene].focusY,cropW,cropH,0,0,720,930);
      // Keep the doll and every garden prop above stickers, including a wide parasol.
      const subject=foreground?foreground.getContext('2d'):c;
      if(window.PrincessFestival?.isGame(souvenir?.kind)){
        await window.PrincessFestival.drawPhoto(subject,souvenir,selected,doll,720,930);
      }else if(souvenir){
        const x=720*.29, bottom=930*.96, width=Math.min(720*.49,930*.86/2);
        if(souvenir.kind==='lantern'&&souvenir.lit){
          const dusk=c.createLinearGradient(0,0,0,930);
          dusk.addColorStop(0,'#172e58bb');dusk.addColorStop(1,'#372a5366');
          c.fillStyle=dusk;c.fillRect(0,0,720,930);
        }
        subject.fillStyle='rgba(97,83,70,.19)';subject.beginPath();subject.ellipse(x,bottom-width*.11,width*.23,12,0,0,Math.PI*2);subject.fill();
        R.drawFigure(subject,doll,x-width/2,bottom-width*2,width,width*2);
        await window.PrincessOuting.drawKeepsake(subject,souvenir,720,930);
      }else{
        subject.fillStyle='rgba(110,83,54,.15)';subject.beginPath();subject.ellipse(360,852,86,13,0,0,Math.PI*2);subject.fill();R.drawFigure(subject,doll,145,42,430,860);
      }
      c.fillStyle='#a56f71';c.textAlign='center';c.font='28px "Microsoft YaHei",sans-serif';c.fillText('花间小公主',360,979);
      c.font='16px "Microsoft YaHei",sans-serif';c.fillStyle='#9d866c';c.fillText(souvenir?D.scene[selected.scene].name+' · '+window.PrincessOuting.title(souvenir):'穿上喜欢的衣裳，走进自己的故事',360,1012);
    }finally{c.restore();}
  }
  let originalPhoto=null,photoSubject=null,printKey='plain',photoCaption='',heardFrameHint=false;
  const frameHint=window.PrincessVoiceCatalog.fittingPrompts['frame-pick'];
  const {stickers,moveSticker}=window.PrincessVoiceCatalog.seasons;
  function stickerGuide(action){
    if(action==='start'){speak(stickers);return;}
    if(action==='move'){speak(moveSticker);return;}
    const active=voicePlayer.reading;
    if(active?.kind==='guide'&&[frameHint,stickers,moveSticker].some(text=>window.PrincessVoiceCatalog.indexOf(text)===active.index)){
      voicePlayer.stop();
    }
  }
  const savedPrints=new Map();
  const decor=window.PrincessPhotoDecor.create($('photo-decor'),(next,decorate)=>{
    if(!originalPhoto||!photoSubject||!photoAvailable)return false;
    const canvas=$('photo-canvas'),ctx=canvas.getContext('2d');
    ctx.drawImage(originalPhoto,0,0);
    decorate(ctx,photoSubject);
    $('photo-preview').src=canvas.toDataURL('image/png');
    printKey=next;
    // Recreating a saved print should not use another album slot.
    const savedId=savedPrints.get(next);
    photoSaved=Boolean(savedId&&album.list().some(item=>item.id===savedId));
    photoEntry=null;
    $('save-album-button').disabled=photoSaved;
    $('save-album-button').innerHTML=photoSaved?`${D.icon('check')}已经收藏`:`${D.icon('heart')}放进相册`;
    $('photo-status').textContent=photoSaved?'这张照片已经放进相册啦。':photoCaption;
    chime();
    return true;
  },stickerGuide);
  $('photo-dialog').addEventListener('close',()=>{
    if($('photo-dialog').open)return;
    originalPhoto=null;photoSubject=null;
    stickerGuide('stop');
  });
  async function takePhoto(souvenir=null){
    if((!souvenir&&!displayedLook)||(photoPending&&$('photo-dialog').open))return;
    const request=++photoRequest, selected=souvenir?currentOutingLook():withPortrait(clone(displayedLook),legacyPortrait);
    if(window.PrincessFestival?.isGame(souvenir?.kind)){
      // Capture the current step and kite height before the next animation frame.
      souvenir={...souvenir};
    }
    if(souvenir && window.PrincessTales.tales[souvenir.kind])selected.scene=window.PrincessTales.tales[souvenir.kind].scene;
    photoPending=true;photoAvailable=false;photoSaved=false;photoLook=selected;photoEntry=null;
    printKey='plain';savedPrints.clear();decor.reset();
    $('photo-status').textContent='正在记录这一点点美好…';$('save-album-button').disabled=true;$('download-button').disabled=true;$('save-album-button').innerHTML=`${D.icon('heart')}放进相册`;
    $('photo-preview').hidden=true;$('photo-preview').removeAttribute('src');if(!$('photo-dialog').open)$('photo-dialog').showModal();chime(true);
    try{
      const canvas=$('photo-canvas'),frame=document.createElement('canvas');frame.width=canvas.width;frame.height=canvas.height;
      const foreground=document.createElement('canvas');foreground.width=720;foreground.height=930;
      await drawPortrait(frame,selected,souvenir,foreground);if(request!==photoRequest||!$('photo-dialog').open)return;
      originalPhoto=frame;photoSubject=foreground;
      const ctx=canvas.getContext('2d');
      ctx.drawImage(frame,0,0);ctx.drawImage(foreground,0,0);
      const url=canvas.toDataURL('image/png');
      const subject=souvenir?window.PrincessOuting.title(souvenir):selected.portrait?'街区装扮':clothingName('dress',selected.dress);
      photoCaption=subject+' · '+D.scene[selected.scene].name;
      $('photo-preview').src=url;$('photo-preview').hidden=false;photoAvailable=true;$('photo-status').textContent=photoCaption;$('save-album-button').disabled=false;$('download-button').disabled=false;
      decor.ready(foreground);
      if(!heardFrameHint&&settings.voice&&!document.hidden){
        heardFrameHint=true;
        speak(frameHint);
      }
    }catch{if(request===photoRequest)$('photo-status').textContent='暂时无法生成照片。请使用“花间小公主.html”单文件版，或通过本地预览打开。';}
    finally{if(request===photoRequest)photoPending=false;}
  }
  async function saveAlbum(replaceId=null){
    if(!photoLook||!photoAvailable||photoSaved||(photoEntry&&savingEntry===photoEntry))return;
    const request=photoRequest;
    try{
      if(!photoEntry){
        const small=document.createElement('canvas');small.width=180;small.height=260;
        small.getContext('2d').drawImage($('photo-canvas'),0,0,180,260);
        const id=window.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2);
        photoEntry={id,look:photoLook,originalFigure:true,thumb:small.toDataURL('image/jpeg',.75)};
      }
      savingEntry=photoEntry;
      decor.setBusy(true);
      $('save-album-button').disabled=true;$('confirm-replacement').disabled=true;
      const result=await album.save(photoEntry,replaceId);
      $('album-count').textContent=album.list().length;
      if(request!==photoRequest)return;
      if(result.status!=='saved'){
        if($('photo-dialog').open)openAlbum(true,result.status==='changed'?'这张照片刚被换过，请重新选一张。':'');
        return;
      }
      photoSaved=true;savedPrints.set(printKey,photoEntry.id);
      if(replaceId&&$('album-dialog').open)$('album-dialog').close();
      $('save-album-button').innerHTML=`${D.icon('check')}已经收藏`;
      $('photo-status').textContent=result.persisted?'已放进相册，点照片能穿回这一套。':'已放进本次相册，关闭前记得保存图片。';
      chime(true);
    }catch{if(request===photoRequest)$('photo-status').textContent='相册暂时放不进去，还可以用“保存图片”留下照片。';}
    finally{if(request===photoRequest){savingEntry=null;decor.setBusy(false);$('save-album-button').disabled=photoSaved;updateReplacementButtons();}}
  }
  function downloadPhoto(){
    if(!photoAvailable)return;
    try{const link=document.createElement('a');link.download=`花间小公主-${new Date().toLocaleDateString('sv-SE')}.png`;link.href=$('photo-preview').src;document.body.append(link);link.click();link.remove();$('photo-status').textContent='图片已准备好，也可以长按照片保存。';}
    catch{$('photo-status').textContent='浏览器暂时不允许下载，请尝试单文件版或本地预览。';}
  }
  const standingThumbnails=new WeakMap();
  async function refreshAlbumPreviews(cards){
    for(const [entry,image] of cards){
      if(!image.isConnected||!$('album-dialog').open)return;
      try{
        let url=standingThumbnails.get(entry);
        if(!url){
          const canvas=document.createElement('canvas');canvas.width=180;canvas.height=260;
          await drawPortrait(canvas,entry.look);
          url=canvas.toDataURL('image/jpeg',.75);standingThumbnails.set(entry,url);
        }
        image.src=url;
      }catch{/* The child can still choose the outfit by name. */}
    }
  }
  function updateReplacementButtons(){
    $('confirm-replacement').disabled=!replacementId||Boolean(savingEntry&&savingEntry===photoEntry);
    $('download-old-photo').disabled=!replacementId;
  }
  function drawAlbum(){
    const grid=$('album-grid'),legacyCards=[],entries=album.list(),replace=$('album-dialog').dataset.mode==='replace';
    if(replacementId&&!entries.some(entry=>entry.id===replacementId)){
      replacementId=null;
      $('album-instruction').textContent='这张照片刚被换过，请重新选一张。';
    }
    grid.replaceChildren();
    if(!entries.length)grid.innerHTML=`<div class="album-empty">${D.icon('album')}<p>相册在等你的第一张照片。<br>换好衣裳，点一下“拍张照片”吧。</p></div>`;
    entries.forEach((entry,index)=>{
      const name = clothingName('dress', entry.look.dress);
      const card=document.createElement('button');card.className='album-card';card.setAttribute('aria-label',`${replace?'选择替换':'穿回'}第 ${index+1} 套搭配，${name}`);
      if(replace)card.setAttribute('aria-pressed',String(entry.id===replacementId));
      const image=new Image();image.alt=name;
      if(entry.originalFigure===true)image.src=entry.thumb;else legacyCards.push([entry,image]);
      const text=document.createElement('p');text.textContent=name;card.append(image,text);
      card.addEventListener('click',()=>{
        if(replace){
          replacementId=entry.id;
          for(const item of grid.children)item.setAttribute('aria-pressed',String(item===card));
          updateReplacementButtons();
        }else{applyLook(entry.look,'穿回了相册里的搭配');$('album-dialog').close();toast('相册里的小公主回来啦');}
      });grid.append(card);
    });
    updateReplacementButtons();refreshAlbumPreviews(legacyCards);
  }
  function openAlbum(replace=false,message=''){
    const dialog=$('album-dialog');
    replacementId=null;dialog.dataset.mode=replace?'replace':'browse';
    $('album-title').textContent=replace?'相册满啦':'我的童话相册';
    $('album-instruction').textContent=message||(replace?'选一张旧照片，再点「确认替换」。也可以保留原相册。':'点一张照片，就能穿回那一套搭配。');
    $('album-replace-actions').hidden=!replace;
    if(!dialog.open)dialog.showModal();
    drawAlbum();
  }
  function syncAlbum(){
    $('album-count').textContent=album.list().length;
    if($('album-dialog').open)drawAlbum();
  }
  window.addEventListener('storage',event=>{if(event.key===null||event.key===KEYS.album)syncAlbum();});
  window.addEventListener('pageshow',syncAlbum);
  $('confirm-replacement').addEventListener('click',()=>{if(replacementId)saveAlbum(replacementId);});
  $('download-old-photo').addEventListener('click',()=>{
    const entry=album.list().find(item=>item.id===replacementId);
    if(!entry){syncAlbum();return;}
    const link=document.createElement('a');link.href=entry.thumb;link.download='花间小公主-相册小图.jpg';
    document.body.append(link);link.click();link.remove();
  });
  function tick(){
    const now=performance.now(),duration=now-lastTick;lastTick=now;if(!settings.breakMinutes||document.hidden||document.querySelector('dialog[open]:not(#outing-dialog)'))return;
    elapsedPlay+=Math.min(duration,2500);if(elapsedPlay>=settings.breakMinutes*60000){elapsedPlay=0;$('break-dialog').dispatchEvent(new Event('garden-rest'));$('break-dialog').showModal();speak('让小眼睛休息一下吧');}
  }
  const music=window.PrincessBackgroundMusic.create({sources:R.files.backgroundMusic,settings,save:saveSettings,notify:toast});
  if(!fittingForTutu)setupSmallWardrobe();
  icons();revealSelection();renderTabs();renderItems();updateSettings();renderLook();syncAlbum();
  $('category-tabs').addEventListener('click',event=>{
    const tab=event.target.closest('[data-category]');
    if(!tab)return;
    setCategory(tab.dataset.category,tab===document.activeElement);
    if(event.detail)revealCards();
  });
  $('category-tabs').addEventListener('keydown',(event)=>{
    const i=D.categories.findIndex(({id})=>id===category),count=D.categories.length,columns=getComputedStyle($('category-tabs')).gridTemplateColumns.split(' ').length;let next;
    if(event.key==='ArrowRight')next=(i+1)%count;if(event.key==='ArrowLeft')next=(i+count-1)%count;if(event.key==='ArrowDown')next=(i+columns)%count;if(event.key==='ArrowUp')next=(i+count-columns)%count;if(event.key==='Home')next=0;if(event.key==='End')next=count-1;
    if(next!==undefined){event.preventDefault();setCategory(D.categories[next].id,true);}
  });
  $('item-grid').addEventListener('click',event=>{
    const card=event.target.closest('[data-item]');
    if(!card)return;
    const id=Number(card.dataset.item);
    const remove=canTakeOff.has(category)&&id>0&&look[category]===id&&!legacyPortrait;
    const index=remove?0:id;
    const outfit=category==='scene'?currentOutingLook():look;
    const name=D[category][index].name;
    applyLook({...outfit,[category]:index},remove?name:'已选择'+name);
    speak(name);
  });
  $('keep-piece').addEventListener('click',()=>{
    if(kept.has(category))kept.delete(category);else kept.add(category);
    renderItems();
    const line=window.PrincessVoiceCatalog.seasons[kept.has(category)?'keep':'release'];
    speak(line);toast(line);
  });
  $('remove-clothing').addEventListener('click', () => {
    const item = optionalClothing[category];
    if (!item || look[category] === -1) return;
    applyLook({...look, [category]: -1}, item.name);
    speak(item.name);
  });
  $('color-swatches').addEventListener('click',(event)=>{const button=event.target.closest('[data-color]');if(!button)return;const index=Number(button.dataset.color),name=D.colorPalettes[category][index].name;applyLook({...look,colors:{...look.colors,[category]:index}},`已换成${name}`);speak(name);});
  $('previous-page').addEventListener('click',event=>{turnPage(-1);if(event.detail)revealCards();});
  $('next-page').addEventListener('click',event=>{turnPage(1);if(event.detail)revealCards();});
  let swipeStart=null;
  $('item-grid').addEventListener('touchstart',event=>{
    swipeStart=event.touches.length===1?event.touches[0]:null;
  },{passive:true});
  $('item-grid').addEventListener('touchcancel',()=>{swipeStart=null;});
  $('item-grid').addEventListener('touchend',event=>{
    const start=swipeStart;
    swipeStart=null;
    if(!start||event.touches.length)return;
    const end=event.changedTouches[0];
    const dx=end.clientX-start.clientX,dy=end.clientY-start.clientY;
    if(Math.abs(dx)<50||Math.abs(dx)<Math.abs(dy)*1.5)return;
    if(event.cancelable)event.preventDefault();
    turnPage(dx<0?1:-1);
    revealCards();
  },{passive:false});
  $('filter-chip').addEventListener('click',()=>{group=null;pageIndex=0;renderItems();});
  $('era-library-button').addEventListener('click',()=>$('era-dialog').showModal());
  $('era-grid').innerHTML=D.groups.map((entry)=>`<button class="era-card" data-group="${entry.id}"><img src="${R.files.dresses[entry.dress]}" alt="" width="100" height="120" loading="lazy"><span><strong>${entry.name}</strong><small>${entry.detail}</small></span></button>`).join('');
  $('era-grid').addEventListener('click',(event)=>{const card=event.target.closest('[data-group]');if(!card)return;group=card.dataset.group;category='dress';pageIndex=0;detailView=false;renderTabs();renderItems();renderView();$('era-dialog').close();chime();revealCards();});
  $('undo-button').addEventListener('click',()=>{if(!history.length)return;const last=history.pop();legacyPortrait=validPortrait(last.portrait);look=clone(last);saveLook();revealSelection();renderItems();renderLook();particles();chime();announce('回到上一套搭配');});
  $('clear-look-button').addEventListener('click',()=>{
    detailView=false;
    kept.clear();renderItems();
    applyLook({scene:look.scene,hair:D.defaultLook.hair,dress:-1,shoes:-1,makeup:0,headwear:0,mask:0,wings:0,accessory:0},'换上基础衣裤啦，可以重新搭配');
    renderView();
  });
  $('random-button').addEventListener('click',()=>{
    const next=clone(look);
    for(const {id} of D.categories){
      if(kept.has(id))continue;
      const choices=D.orderedIndices(id,id==='dress'?group:null).filter(i=>{
        if(i===look[id])return false;
        if(id==='scene')return i>=3;
        if(id==='makeup'||(id==='dress'&&group))return true;
        return i>=6;
      });
      const canSkip=kept.size<D.categories.length-1||look[id]!==0;
      const skip=canTakeOff.has(id)&&canSkip&&Math.random()<(id==='mask'?.8:.18);
      if(skip)next[id]=0;
      else if(choices.length)next[id]=choices[Math.floor(Math.random()*choices.length)];
      if(id in next.colors)next.colors[id]=0;
    }
    applyLook(next,'变出了一套新的古风搭配');
    speak('小公主，换好衣裳啦');
  });
  $('sound-button').addEventListener('click',()=>{settings.sound=!settings.sound;updateSettings();chime();toast(settings.sound?'点按音效打开啦':'点按音效已关闭');});
  $('parent-button').addEventListener('click',()=>$('parent-dialog').showModal());
  $('sound-setting').addEventListener('change',(event)=>{settings.sound=event.target.checked;updateSettings();chime();});
  $('season-setting').addEventListener('change',event=>{settings.seasonVoice=event.target.checked;updateSettings();});
  $('voice-setting').addEventListener('change',(event)=>{
    settings.voice=event.target.checked;updateSettings();
    if(settings.voice)speak('点一点，给小公主换上喜欢的衣裳吧');
    else if(voicePlayer.reading?.kind==='guide')voicePlayer.stop();
  });
  $('poetry-setting').addEventListener('change',event=>{settings.poetryVoice=event.target.checked;updateSettings();});
  $('primer-setting').addEventListener('change',event=>{settings.primerVoice=event.target.checked;updateSettings();});
  $('tale-setting').addEventListener('change',event=>{settings.taleVoice=event.target.checked;updateSettings();});
  $('motion-setting').addEventListener('change',(event)=>{settings.quiet=event.target.checked;$('sparkles').replaceChildren();updateSettings();});
  $('size-button').addEventListener('click',()=>{settings.extraLarge=!settings.extraLarge;updateSettings();announce(settings.extraLarge?'图片和小公主又长大一点啦':'回到默认大画面');});
  $('size-setting').addEventListener('change',(event)=>{settings.extraLarge=event.target.checked;updateSettings();});
  $('detail-button').addEventListener('click',()=>{detailView=!detailView;renderView();});
  $('break-setting').addEventListener('change',(event)=>{settings.breakMinutes=Number(event.target.value);elapsedPlay=0;lastTick=performance.now();updateSettings();});
  $('rest-button').addEventListener('click',()=>{$('break-dialog').close();elapsedPlay=0;lastTick=performance.now();});
  function wearFromBook(outfit,invitation){
    detailView=false;
    applyLook(outfit,invitation?'准备参加'+invitation.name:'穿上心爱搭配');
    renderView();
    if(invitation){
      $('story-bubble').textContent=invitation.detail;
      $('story-bubble').hidden=false;
      clearTimeout(bubbleTimer);
      bubbleTimer=setTimeout(()=>{$('story-bubble').hidden=true;},5500);
      speak(invitation.detail);
    }else speak('小公主，换好衣裳啦');
  }
  function currentOutingLook(){return withPortrait(clone(look),legacyPortrait);}
  function enableNeighborhoodCloset(){
    const root=document.documentElement;
    if(root.classList.contains('neighborhood-closet'))return;
    root.classList.add('neighborhood-closet');
    const sheet=$('closet-sheet'), actions=$('closet-actions');
    $('closet-kinds').append($('category-tabs'));
    $('closet-palette').append($('color-picker'));
    document.querySelector('.stage-festival-entry').prepend($('undo-button'),$('favourite-button'),$('closet-more'));
    $('closet-more').hidden=false;
    for(const button of document.querySelectorAll('[data-closet-kind]')){
      button.addEventListener('click',()=>setCategory(button.dataset.closetKind));
    }
    for(const id of ['detail-button','photo-button','album-button','remove-clothing','random-button',
      'clear-look-button','outing-button','festival-button','era-library-button','filter-chip',
      'invitation-button','match-button','season-button','music-toggle','music-next','parent-button']){
      actions.append($(id));
    }
    $('closet-sheet-title').after($('keep-piece'));
    function openSheet(pane,title){
      $('keep-piece').hidden=pane!=='closet-actions';
      for(const id of ['closet-kinds','closet-palette','closet-actions'])$(id).hidden=id!==pane;
      $('closet-sheet-title').textContent=title;
      sheet.showModal();
    }
    $('closet-categories').addEventListener('click',()=>openSheet('closet-kinds','选一类'));
    $('closet-colors').addEventListener('click',()=>openSheet('closet-palette','选颜色'));
    $('closet-more').addEventListener('click',()=>openSheet('closet-actions','还想玩什么？'));
    $('closet-back').addEventListener('click',()=>sheet.close());
    // Close before the existing button handler opens a photo, an outing or another dialog.
    sheet.addEventListener('click',event=>{
      const button=event.target.closest('button');
      if(button && button!==$('closet-back'))sheet.close();
    },true);
    const roomy=matchMedia('(min-width:780px) and (min-height:460px), (min-width:620px) and (min-height:740px)');
    function resizeShelf(){
      const start=pageIndex*itemsPerPage, selected=indices().indexOf(look[category]);
      const anchor=selected>=start && selected<start+itemsPerPage ? selected : start;
      itemsPerPage=roomy.matches?6:3;
      pageIndex=Math.floor(anchor/itemsPerPage);
      $('item-grid').style.setProperty('--closet-rows',String(itemsPerPage/3));
      renderItems();
    }
    roomy.addEventListener('change',resizeShelf);
    resizeShelf();
  }
  let neighborhoodParent = null;
  if(fittingForTutu)$('neighborhood-label').textContent='穿好出门';
  window.addEventListener('message', event => {
    if (window.parent !== window && event.source === window.parent &&
        event.data?.type === 'tutu:open-wardrobe' && /^https?:\/\//.test(event.origin)) {
      neighborhoodParent = event.origin;
      $('neighborhood-label').textContent='穿好出门';
      if(fittingForTutu){
        $('neighborhood-stay').hidden=event.data.controls==='parent';
        if(event.data.controls==='parent')enableNeighborhoodCloset();
        window.parent.postMessage({type:'tutu:visit-ready'},neighborhoodParent);
      }
    }
  });
  window.addEventListener('message',event=>{
    if(fittingForTutu && neighborhoodParent && event.origin===neighborhoodParent && event.source===window.parent &&
        event.data?.type==='tutu:wear-here' && !$('neighborhood-stay').disabled)$('neighborhood-stay').click();
  });
  async function streetIsReachable(street){
    if(!navigator.onLine)return false;
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),6000);
    try{
      const response=await fetch(street,{method:'HEAD',cache:'no-store',credentials:'omit',signal:controller.signal});
      return response.ok;
    }catch{return false;}
    finally{clearTimeout(timeout);}
  }
  async function streetPortrait(outfit){
    const picture=await R.loadImage(await R.poseImage(outfit));
    const canvas=document.createElement('canvas');
    canvas.height=300;
    canvas.width=Math.round(picture.naturalWidth*canvas.height/picture.naturalHeight);
    const ctx=canvas.getContext('2d');
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(picture,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/webp',.9);
  }
  function finishTransfer(button){
    transfer=null;
    $('neighborhood-label').textContent=neighborhoodParent||fittingForTutu?'穿好出门':'去兔兔街区（需联网）';
    $('neighborhood-button').disabled=$('neighborhood-stay').disabled=false;
    button.removeAttribute('aria-busy');
  }
  async function wearToNeighborhood(event) {
    const button = event.currentTarget;
    if(transfer||fittingForTutu&&!neighborhoodParent||document.querySelector('dialog[open]'))return;
    const request=renderSequence;
    transfer=button;
    const stay = button.id === 'neighborhood-stay';
    $('neighborhood-button').disabled = $('neighborhood-stay').disabled = true;
    button.setAttribute('aria-busy', 'true');
    try {
      await previewReady;
      if(request!==renderSequence||!displayedLook)return;
      const street=new URL('https://shelllayer.github.io/tutu-neighborhood/');
      if(!neighborhoodParent){
        $('neighborhood-label').textContent='正在连接街区…';
        const reachable=await streetIsReachable(street);
        if(request!==renderSequence||document.querySelector('dialog[open]'))return;
        if(!reachable){$('offline-dialog').showModal();return;}
      }
      const selected = legacyPortrait ? null : clone(displayedLook);
      const portrait = legacyPortrait || await streetPortrait(selected);
      if(request!==renderSequence||document.querySelector('dialog[open]'))return;
      if (neighborhoodParent) {
        window.parent.postMessage({type:'tutu:wear-outfit', portrait, look:selected, stay}, neighborhoodParent);
      } else {
        if(document.querySelector('dialog[open]'))return;
        if(!navigator.onLine){$('offline-dialog').showModal();return;}
        let transferred = false;
        if (street.origin === location.origin) {
          try {
            sessionStorage.setItem('tutu-neighborhood.departure.1', portrait);
            if(selected)sessionStorage.setItem('tutu-neighborhood.departure-look.1', JSON.stringify(selected));
            else sessionStorage.removeItem('tutu-neighborhood.departure-look.1');
            street.hash = 'tutu-dressed';
            transferred = true;
          } catch { /* Use the same portable portrait as the offline edition. */ }
        }
        if (!transferred) street.hash = 'tutu-outfit=' + encodeURIComponent(portrait) + (selected?'&look=' + encodeURIComponent(JSON.stringify(selected)):'');
        location.assign(street.href);
      }
    } catch {
      if(request===renderSequence)toast('衣裳还在准备，点一下再出门。');
    } finally {
      if(request===renderSequence)finishTransfer(button);
    }
  }
  $('neighborhood-button').addEventListener('click',wearToNeighborhood);
  $('neighborhood-stay').addEventListener('click',wearToNeighborhood);
  const {open:openOuting,sound:voicePlayer}=window.PrincessOuting.init({getLook:currentOutingLook,selectScene:id=>applyLook({...currentOutingLook(),scene:id},'来到了'+D.scene[id].name),takePhoto,describe:description,speak,chime,toast,music,readAlong:()=>settings.poetryVoice,readPrompts:()=>settings.primerVoice,readTales:()=>settings.taleVoice});
  function enterOuting(trigger,group){openOuting(trigger,group);}
  window.PrincessDemos.init({voicePlayer,music,muted:fittingForTutu&&parameters.get('sound')!=='on'});
  window.PrincessSeasons.init({
    current:()=>clone(look),thumbnail,voicePlayer,chime,auto:()=>settings.seasonVoice,
    wear:outfit=>{
      detailView=false;applyLook(outfit,'换好四季搭配啦');renderView();
      if(settings.seasonVoice)voicePlayer.guide('小公主，换好衣裳啦');
    }
  });
  window.PrincessOutfitBook.init({
    thumbnail,speak,voicePlayer,chime,wear:wearFromBook,portrait:streetPortrait,
    current:()=>displayedLook?withPortrait(clone(displayedLook),legacyPortrait):null,
    normalize:upgrade,validPortrait,clothingName
  });
  $('offline-garden').addEventListener('click',()=>{$('offline-dialog').close();enterOuting($('neighborhood-button'),'garden');});
  $('offline-festival').addEventListener('click',()=>{$('offline-dialog').close();enterOuting($('neighborhood-button'),'festival');});
  $('outing-button').addEventListener('click',()=>enterOuting($('outing-button')));
  $('festival-button').addEventListener('click',()=>enterOuting($('festival-button'),'festival'));
  $('photo-outing').addEventListener('click',()=>{$('photo-dialog').close();enterOuting($('outing-button'),'garden');});
  $('photo-button').addEventListener('click',()=>takePhoto());$('photo-shortcut').addEventListener('click',()=>takePhoto());$('save-album-button').addEventListener('click',()=>saveAlbum());$('download-button').addEventListener('click',downloadPhoto);$('album-button').addEventListener('click',()=>openAlbum());$('reload-assets').addEventListener('click',renderLook);
  document.querySelectorAll('[data-close]').forEach((button)=>button.addEventListener('click',()=>$(button.dataset.close).close()));
  document.querySelectorAll('dialog').forEach((dialog)=>dialog.addEventListener('click',(event)=>{const rect=dialog.getBoundingClientRect();if(event.target===dialog&&(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom))dialog.close();}));
  $('fullscreen-button').hidden=!document.documentElement.requestFullscreen;
  $('fullscreen-button').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{toast('这个浏览器暂时无法全屏，仍然可以正常玩');}});
  document.addEventListener('fullscreenchange',()=>{const active=!!document.fullscreenElement;$('fullscreen-button').innerHTML=D.icon(active?'collapse':'expand');$('fullscreen-button').setAttribute('aria-label',active?'退出全屏':'进入全屏');});
  document.addEventListener('visibilitychange',()=>{lastTick=performance.now();if(document.hidden&&audioContext?.state==='running')audioContext.suspend().catch(()=>{});});
  document.querySelector('.brand').addEventListener('click',(event)=>{event.preventDefault();window.scrollTo({top:0,behavior:settings.quiet?'instant':'smooth'});});
  setInterval(tick,1000);
})();
