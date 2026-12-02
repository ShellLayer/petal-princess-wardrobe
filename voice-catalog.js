/* Spoken UI text and the matching recording share this catalog in both editions. */
(() => {
  'use strict';
  const d=window.PrincessData,book=window.PrincessPlaybook,primer=window.PrincessPrimer;
  const names=['牡丹','菊花','牵牛花','花篮','沙燕','蝴蝶','金鱼','线轴','圆圆灯','莲花灯','宫灯','灯芯',...book.names,...primer.names];
  const digits='零一二三四五六七八九';
  const canonical=text=>text.replace(/\s+/g,'').replace(/\d/g,n=>digits[Number(n)]).replace(/二个/g,'两个').replace(/[。，、！？,.!?·“”]/g,'');
  const entries=[],lookup=new Map();
  function add(key,text,edition='v4.9'){
    const phrase=canonical(text);
    if(!lookup.has(phrase)){lookup.set(phrase,entries.length);entries.push({key,text,edition});}
  }
  for(const c of d.categories){
    add('tab-'+c.id,c.hint);
    d[c.id].forEach((item,i)=>add(c.id+'-'+i,item.name,item.edition));
  }
  for(const [name,colors] of Object.entries(d.colorPalettes)){
    colors.forEach((color,i)=>add('color-'+name+'-'+i,color.name));
  }
  d.invitations.forEach((v,i)=>add('invitation-'+i,v.detail));
  d.scene.forEach((v,i)=>add('arrive-'+i,'来到了'+v.name+'。',v.edition));
  for(const [key,text] of Object.entries({
    basic:'基础衣裤',barefoot:'赤足',rest:'让小眼睛休息一下吧',dressed:'小公主，换好衣裳啦',
    welcome:'点一点，给小公主换上喜欢的衣裳吧',invited:'小公主收到邀请啦，想去哪里玩？',
    outing:'想玩什么小游戏？',menu:'选个喜欢的游戏。',
    flowers:'点花朵，装进篮子',lantern:'选一盏喜欢的灯',brocade:'接下来织哪朵花纹？',
    'finish-flowers':'花篮装满啦','finish-kites':'三只风筝飞起来啦','finish-lantern':'你的花灯亮啦'
  }))add(key,text);
  for(const [id,game] of Object.entries({...book.games,...primer.games})){
    if(!book.poems[id]&&!['origins','music'].includes(id))add('finish-'+id,game.finish);
  }
  for(let i=0;i<3;i++)add('flower-'+i,names[i]+'放进篮子啦。');
  for(const id of [4,5,6]){
    add('kite-find-'+id,'找一只相同的'+names[id]+'风筝');
    add('kite-hint-'+id,'看看小样，找找'+names[id]+'的样子。');
    for(const next of [4,5,6].filter(v=>v!==id))
      add('kite-fly-'+id+'-'+next,names[id]+'风筝飞起来了。 找找'+names[next]+'风筝。');
  }
  for(const id of [8,9,10])add('lantern-'+id,'选好了'+names[id]+'。 给花灯贴个花纹。');
  for(const id of [0,5,6])add('ornament-'+id,'贴上了'+names[id]+'。 点亮你的花灯。');
  for(const id of [book.art.bun,book.art.peach,book.art.roll])add('snack-'+id,'装 1 个'+names[id]);
  for(let n=0;n<=3;n++){
    const count=n===2?'两':digits[n];
    add('amount-'+n,'现在有'+count+'个。');
    if(n>0)add('less-'+n,'还差'+count+'个，再放一点。');
    if(n>0&&n<=2)add('more-'+n,'多了'+count+'个，可以拿回来。');
  }
  for(const id of [0,book.art.fish,book.art.lotus])
    add('weave-'+id,'从头看一遍，找找'+names[id]+'。');
  for(const [id,poem] of Object.entries(book.poems)){
    poem.steps.forEach((step,i)=>{
      if(poem.edition)add('play-'+id+'-'+i,step.hint,poem.edition);
      if(step.other!==undefined)add('poem-hint-'+id+'-'+i,poem.edition?book.retryHint(step.hint):step.hint+'。再试一下。',poem.edition);
      if(step.direction)add('poem-hint-'+id+'-'+i,step.hint+'。');
      if(step.place)add('sticker-'+id+'-'+i,step.place,poem.edition);
    });
  }
  const performanceGuides={
    'pose-choose':'选个喜欢的动作吧','pose-stand':'站好','pose-bow':'行礼','pose-sleeves':'舒袖',
    'pose-step':'踏歌','pose-kite':'牵纸鸢','pose-turn':'侧身回望',
    'festival-menu':'想放纸鸢，还是跳支舞？','festival-kite':'放纸鸢','festival-dance':'踏歌起舞',
    'kite-choose':'挑一只喜欢的纸鸢。','kite-swallow':'燕子纸鸢','kite-butterfly':'蝴蝶纸鸢','kite-goldfish':'金鱼纸鸢',
    'kite-lift':'迎着风，举起纸鸢。','kite-launch':'纸鸢飞起来了。点放线，让它飞高一点。',
    'kite-higher':'飞得更高啦。','kite-reel':'收回一点线。','kite-finish':'纸鸢飞得真高。',
    'kite-gather':'我们把纸鸢放上天啦。',
    'dance-choose':'选三个舞步，排一支自己的舞。','dance-next':'再选一个舞步。',
    'dance-ready':'舞步排好啦。点开始表演。','dance-play':'来跳我们编的舞。','dance-finish':'谢谢大家来看我跳舞。'
  };
  for(const [key,text] of Object.entries(performanceGuides))add(key,text,'v4.13');
  add('dance-left','向左走一步','v4.15.1');
  add('dance-right','向右走一步','v4.15.1');
  for(const [id,poem] of Object.entries(book.poems)){
    if(!poem.edition)poem.steps.forEach((step,i)=>add('play-'+id+'-'+i,step.hint,'v4.17'));
  }
  add('seal-quiz',primer.sealQuizPrompt,'v4.17');
  window.PrincessVoiceCatalog=Object.freeze({entries,indexOf:text=>lookup.get(canonical(text))});
})();
