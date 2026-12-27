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
  // A child can listen to one card before deciding which activity to open.
  const previews=Object.freeze({
    flowers:'花篮采花。你想摘哪朵花？',
    kites:'纸鸢配对。找两只一样的风筝。',
    lantern:'做盏花灯。贴上花纹，点亮它吧！',
    festival:'古装表演。放风筝，跳支舞。',
    kiteFlight:'放纸鸢。让风筝飞上天吧！',
    sleeveDance:'踏歌起舞。给小公主编一支舞吧！',
    goose:'咏鹅。摸摸白鹅的羽毛吧！',
    dawn:'春晓。听听，谁在枝头唱歌？',
    pond:'小池。让蜻蜓停在荷尖上。',
    river:'江南。陪小鱼在莲叶间游一游。',
    moonlight:'静夜思。看月亮，想家乡。',
    harvest:'悯农。种下小禾苗，收获白米饭。',
    lookout:'登鹳雀楼。登上高楼，看看远方。',
    skiff:'池上。划着小船，去采莲吧！',
    breeze:'风。风能吹动什么呢？',
    willowVerse:'咏柳。给柳树添上绿叶吧！',
    plum:'梅花。雪地里的梅花在哪里？',
    springVerse:'绝句。找找睡在沙地上的鸳鸯。',
    forestSong:'所见。谁在树上唱歌？',
    mountainVisit:'寻隐者不遇。一起进山去问路。',
    villageKites:'村居。趁着东风放风筝吧！',
    snacks:'点心蒸笼。给小公主装点心吧！',
    music:'听听小鼓和铃声，跟着敲一敲。',
    brocade:'织锦排花。下一朵花纹是什么？',
    leaves:'荷叶有几片？点一点，数一数。',
    rabbits:'小兔分桃。给每只小兔一颗桃。',
    windows:'花窗拼形。拼一扇漂亮的花窗吧！',
    sizes:'谁大谁小。比一比，哪个更大？',
    compare:'哪盘多一点？数一数，比一比。',
    parade:'花灯排排队。哪盏灯排第一？',
    joinfish:'小鱼合合群。一共有几条小鱼？',
    origins:'汉字变变变。看看古人怎样写字。',
    listen:'听字找画。听一听，找出图片。',
    seals:'给图盖字。给图画盖上字印吧！',
    story:'我的图画书。选三幅画，做一本书。',
    wordparts:'拼一拼汉字。两棵树能拼成什么字？',
    clues:'听句寻字。听一句话，找一个字。',
    dragon:'画龙点睛。给画里的龙点上眼睛吧！',
    frog:'井底之蛙。陪青蛙看看井外的世界。',
    sheepfold:'亡羊补牢。帮小羊补好围栏吧！',
    bambooPainting:'胸有成竹。看一看，画出心里的竹子。',
    snakeDrawing:'画蛇添足。哪条蛇多了脚？',
    seedlings:'揠苗助长。小苗能拔高吗？',
    winterGift:'雪中送炭。下雪啦，给邻居送炭吧！',
    waterStone:'水滴石穿。小水滴能穿过石头吗？',
    rabbitStump:'守株待兔。他在树旁等什么呢？',
    oxMusic:'对牛弹琴。小牛喜欢听什么？',
    dawnPractice:'闻鸡起舞。听见鸡叫，一起练功吧！'
  });
  for(const [id,line] of Object.entries(previews))add('preview-'+id.toLowerCase(),line,'v4.18');
  for(const id of [book.art.bun,book.art.peach,book.art.roll]){
    for(const count of [2,3])add('snack-'+id+'-'+count,'装 '+count+' 个'+names[id],'v4.18');
  }
  for(const [key,line] of Object.entries({
    'lantern-pattern':'给花灯贴个花纹','lantern-light':'点亮你的花灯',
    'music-follow':'跟着小图敲一敲','music-free':'选一件乐器敲敲看',
    'compare-fewer':'上下配成对。找一找，哪一盘更少？',
    'fish-count':'点一点，数一数，现在一共有几条鱼？',
    'fish-1':'一条鱼。','fish-2':'两条鱼。','fish-3':'三条鱼。','fish-4':'四条鱼。','fish-5':'五条鱼。',
    'flower-peony':'找一找，哪朵是牡丹？','flower-chrysanthemum':'找一找，哪朵是菊花？',
    'flower-vine':'找一找，哪朵是牵牛花？'
  }))add(key,line,'v4.18');
  const fittingPrompts={
    'invitation-choose':'挑一张喜欢的请帖，给小公主搭衣裳吧。',
    'find-dress':'看圆圈，找一样的衣裳。',
    'find-headwear':'再找一样的头饰。',
    'find-accessory':'找找看，小公主手里拿着什么？',
    'match-retry':'试试亮起来的那一件。',
    'match-finish':'搭好啦。点一下对勾，穿上这套。',
    'favourite-open':'点爱心，收好这身打扮。点图片，就能穿回来。',
    'favourite-kept':'收好了。点图片，就能穿回来。',
    'favourite-full':'这里放满啦。想换掉哪一套？',
    'favourite-replace':'要把这一套换掉吗？',
    'frame-pick':'照片拍好啦。挑一个喜欢的相框吧。'
  };
  for(const [key,line] of Object.entries(fittingPrompts))add(key,line,'v4.19');
  const seasons={
    choose:'小公主要出门啦。挑一幅喜欢的画吧。',
    rain:'下雨啦。找一把伞，帮小公主挡雨吧。',
    sun:'荷塘边好热呀。找一把扇子，扇扇风吧。',
    fruit:'果子熟啦。提一只篮子，去摘果子吧。',
    night:'天黑啦。挑一盏花灯，照亮小路吧。',
    breeze:'起风啦。挑一只风筝，放到天上吧。',
    snow:'下雪啦。找一件暖暖的披风吧。',
    retry:'看，亮起来的两件都可以。你喜欢哪一件？',
    dye:'选好啦！再给衣裳挑一组颜色吧。',
    wear:'喜欢这身打扮，就点对勾吧。',
    blossom:'桃花粉，配上嫩叶绿。',
    bamboo:'竹叶绿，配上月白色。',
    sky:'天空蓝，配上杏黄色。',
    grape:'葡萄紫，配上淡粉色。',
    gold:'桂花黄，配上石榴红。',
    keep:'锁好啦。变新装时，留着这一件。',
    release:'打开小锁，这件也能换啦。',
    stickers:'点一张贴纸，贴到照片上吧。',
    moveSticker:'点一下照片，帮贴纸换个地方。'
  };
  for(const [key,line] of Object.entries(seasons))add('season-'+key.toLowerCase(),line,'v4.21');
  window.PrincessVoiceCatalog=Object.freeze({entries,previews,fittingPrompts,seasons,indexOf:text=>lookup.get(canonical(text))});
})();
