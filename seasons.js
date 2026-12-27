(() => {
  'use strict';
  const D=window.PrincessData, R=window.PrincessRenderer;
  const lines=window.PrincessVoiceCatalog.seasons;
  const $=id=>document.getElementById(id);
  const places=[
    {id:'rain',title:'小桥听雨',scene:7,cover:14,question:'哪把伞能挡雨？',good:[14,34],other:[23,54,56],dresses:[54,18,25],shoes:43},
    {id:'sun',title:'荷塘纳凉',scene:4,cover:52,question:'哪把扇子能扇风？',good:[52,55,6,8,31,42],other:[53,25,49],dresses:[20,50,47],shoes:30},
    {id:'fruit',title:'果园采摘',scene:22,cover:54,question:'用什么装果子？',good:[54,57,21,41],other:[52,35,39],dresses:[49,32,42],shoes:38},
    {id:'night',title:'月夜提灯',scene:9,cover:53,question:'哪盏灯能照路？',good:[53,56,32,51,12],other:[28,31,54],dresses:[34,31,33],shoes:19},
    {id:'breeze',title:'春风纸鸢',scene:15,cover:27,question:'什么能乘风飞？',good:[27,35],other:[54,23,50],dresses:[41,40,19],shoes:26},
    {id:'snow',title:'踏雪寻梅',scene:10,cover:15,kind:'wings',question:'哪件披风最暖和？',good:[15,17,29,14],other:[2,4,5],dresses:[45,46,56],shoes:23}
  ];
  const palettes=[
    {key:'original',name:'原色',colors:[0,0,0]},
    {key:'blossom',name:'桃花',colors:[9,3,10]},
    {key:'bamboo',name:'竹叶',colors:[3,7,6]},
    {key:'sky',name:'晴空',colors:[4,6,7]},
    {key:'grape',name:'葡萄',colors:[5,10,2]},
    {key:'gold',name:'桂花',colors:[6,1,7]}
  ];
  function shuffle(items){
    const result=items.slice();
    for(let i=result.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [result[i],result[j]]=[result[j],result[i]];
    }
    return result;
  }
  function card(label,art,caption){
    const button=document.createElement('button');
    button.type='button';button.setAttribute('aria-label',label);
    button.innerHTML=art;
    if(caption){
      const text=document.createElement('span');text.textContent=caption;
      button.append(text);
    }
    return button;
  }
  function showWeather(holder,scene){
    const place=places.find(p=>p.scene===scene);
    if(!place||document.body.classList.contains('quiet')||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
    const weather=document.createElement('div');
    weather.className='season-weather';weather.dataset.sky=place.id;
    weather.setAttribute('aria-hidden','true');
    for(let i=0;i<14;i++){
      const dot=document.createElement('i');
      dot.style.left=((i*37+3)%100)+'%';
      dot.style.setProperty('--offset',-(i*1.37%5)+'s');
      weather.append(dot);
    }
    holder.append(weather);
  }
  function init({current,thumbnail,voicePlayer,chime,auto,wear}){
    const dialog=$('season-dialog'),grid=$('season-places'),game=$('season-game');
    const panel=$('season-choices'),question=$('season-question'),back=$('season-back');
    const figure=$('season-figure'),view=$('season-view'),retry=$('season-retry'),accept=$('season-wear');
    let place,base,trial,pieces,dresses,palette,step,request=0,spoken;
    const dressHint=D.categories.find(c=>c.id==='dress').hint;
    function say(text,manual=false){
      if(!manual&&!auto())return;
      voicePlayer.guide(text);spoken=voicePlayer.reading;
    }
    function smallArt(kind,id,suffix){
      return thumbnail(kind,id).replaceAll('thumb-'+kind+'-'+id,'season-'+suffix+'-'+id);
    }
    function showPlaces(){
      place=null;request++;
      game.hidden=true;grid.hidden=false;back.hidden=true;
      $('season-title').textContent='四季搭';
      const cards=places.map(item=>{
        const b=card(item.title,smallArt(item.kind||'accessory',item.cover,'cover'),item.title);
        b.dataset.place=item.id;
        const scene=D.scene[item.scene];
        b.style.backgroundImage='url("'+R.files.sceneThumbnails[item.scene]+'")';
        b.style.backgroundPosition='50% '+scene.focusY*100+'%';
        b.onclick=()=>start(item);
        return b;
      });
      grid.replaceChildren(...cards);
      grid.scrollTop=0;
      say(lines.choose);
    }
    function start(item){
      place=item;
      const first=shuffle(place.good.slice(0,2))[0];
      const good=[first,shuffle(place.good.filter(id=>id!==first))[0]];
      pieces=shuffle([...good,shuffle(place.other)[0]]);
      const pool=place.dresses.filter(id=>id!==base.dress);
      dresses=base.dress<0?place.dresses:[base.dress,...pool.slice(0,2)];
      trial={...base,colors:{...base.colors},scene:place.scene};
      if(trial.dress===-1)trial.dress=place.dresses[0];
      if(trial.shoes===-1)trial.shoes=place.shoes;
      const kind=place.kind||'accessory';
      trial[kind]=0;trial.colors[kind]=0;
      grid.hidden=true;game.hidden=false;back.hidden=false;
      $('season-title').textContent=place.title;
      const scene=$('season-scene');
      scene.style.objectPosition='50% '+D.scene[place.scene].focusY*100+'%';
      scene.src=R.files.sceneThumbnails[place.scene];
      R.loadScene(R.files.scenes[place.scene]).then(img=>{
        if(dialog.open&&place===item)scene.src=img.src;
      }).catch(()=>{});
      view.dataset.place=place.id;
      $('season-weather').replaceChildren();
      showWeather($('season-weather'),item.scene);
      figure.removeAttribute('src');
      showStep(0);
    }
    async function preview(){
      const id=++request;
      const next={...trial,colors:{...trial.colors}};
      accept.disabled=true;retry.hidden=true;
      view.setAttribute('aria-busy','true');
      try{
        const url=await R.poseImage(next);
        await R.loadImage(url);
        if(id!==request||!dialog.open)return;
        figure.src=url;
        accept.disabled=false;
      }catch{
        if(id===request)retry.hidden=false;
      }finally{
        if(id===request)view.setAttribute('aria-busy','false');
      }
    }
    function showStep(value){
      step=value;
      panel.replaceChildren();
      panel.dataset.step=['prop','dress','color'][step];
      accept.hidden=step!==2;
      if(step===0){
        const kind=place.kind||'accessory';
        trial[kind]=0;
        question.textContent=place.question;
        for(const id of pieces){
          const b=card(D[kind][id].name,smallArt(kind,id,'piece'));
          b.dataset.piece=id;
          b.onclick=()=>{
            if(!place.good.includes(id)){
              for(const choice of panel.children)choice.classList.toggle('suggested',place.good.includes(Number(choice.dataset.piece)));
              say(lines.retry);return;
            }
            trial[kind]=id;chime();showStep(1);
          };
          panel.append(b);
        }
        say(lines[place.id]);
      }else if(step===1){
        question.textContent='挑一件喜欢的衣裳';
        for(const id of dresses){
          const b=card(D.dress[id].name,smallArt('dress',id,'dress'));
          b.dataset.dress=id;
          b.onclick=()=>{
            trial.dress=id;
            if(id!==base.dress){
              trial.shoes=place.shoes;
              trial.colors.dress=trial.colors.shoes=0;
            }else{
              trial.shoes=base.shoes<0?place.shoes:base.shoes;
              trial.colors.dress=base.colors.dress;trial.colors.shoes=base.colors.shoes;
            }
            chime();showStep(2);
          };
          panel.append(b);
        }
        say(dressHint);
      }else{
        question.textContent='挑一组颜色';
        palette={...trial.colors};
        for(const {key,name,colors} of palettes){
          const swatches=colors.map(i=>'<i style="background-color:'+D.colorPalettes.dress[i].color+'"></i>').join('');
          const b=card(name+'配色',key==='original'?D.icon('undo'):'<span class="season-swatch">'+swatches+'</span>',name);
          b.dataset.palette=key;b.setAttribute('aria-pressed',String(key==='original'));
          b.onclick=()=>{
            trial.colors={...palette};
            if(key!=='original'){
              const [main,second,accent]=colors;
              const dye={dress:main,shoes:main,headwear:accent,wings:second,accessory:second,mask:accent};
              for(const [kind,color] of Object.entries(dye)){
                if(kind==='dress'||kind==='shoes'||trial[kind]>0)trial.colors[kind]=color;
              }
            }
            for(const choice of panel.children)choice.setAttribute('aria-pressed',String(choice===b));
            chime();say(lines[key]||lines.wear);preview();
          };
          panel.append(b);
        }
        say(lines.dye);
      }
      preview();
      question.focus({preventScroll:true});
    }
    $('season-button').onclick=()=>{
      base=current();dialog.showModal();showPlaces();
    };
    // A retry or a colour name should never replace the instruction on replay.
    $('season-hear').onclick=()=>say(place?[lines[place.id],dressHint,lines.wear][step]:lines.choose,true);
    retry.onclick=preview;
    back.onclick=()=>{
      if(step===0){showPlaces();return;}
      if(step===2)trial.colors={...palette};
      showStep(step-1);
    };
    accept.onclick=()=>{dialog.close();wear(trial);};
    dialog.addEventListener('close',()=>{
      if(dialog.open)return;
      request++;place=null;
      if(voicePlayer.reading===spoken)voicePlayer.stop();
      figure.removeAttribute('src');$('season-scene').removeAttribute('src');
      $('season-weather').replaceChildren();panel.replaceChildren();grid.replaceChildren();
    });
  }
  window.PrincessSeasons=Object.freeze({init,showWeather});
})();
