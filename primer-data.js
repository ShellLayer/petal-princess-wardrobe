/* Picture, print and recorded Mandarin share a single vocabulary. */
(() => {
  'use strict';
  const a = window.PrincessPlaybook.art;
  const names = ['小白兔','蜜桃','青山','弯月','树叶','太阳','线装书','青瓷碟','圆形木片','正方形木片','三角形木片','花窗','草编席'];
  const art = {rabbit:37, peach:38, mountain:39, moon:40, leaf:41, sun:42, book:43, plate:44,
    circle:45, square:46, triangle:47, window:48, mat:49};
  const words = {
    sun:      {glyph:'日', term:'太阳', picture:art.sun,      reading:'日，日出的日。',  line:'一轮红日照着花园。'},
    moon:     {glyph:'月', term:'月亮', picture:art.moon,     reading:'月，月亮的月。',  line:'弯弯的月亮挂在天边。'},
    mountain: {glyph:'山', term:'青山', picture:art.mountain, reading:'山，青山的山。',  line:'远处有一座青山。'},
    water:    {glyph:'水', term:'清水', picture:a.ripple,    reading:'水，清水的水。',  line:'池水泛起小小的波纹。'},
    flower:   {glyph:'花', term:'荷花', picture:a.lotus,     reading:'花，荷花的花。',  line:'一朵荷花开了。'},
    bird:     {glyph:'鸟', term:'小鸟', picture:a.bird,      reading:'鸟，小鸟的鸟。',  line:'小鸟在枝头唱歌。'},
    fish:     {glyph:'鱼', term:'小鱼', picture:a.fish,      reading:'鱼，小鱼的鱼。',  line:'小鱼在池塘里游。'},
    leaf:     {glyph:'叶', term:'树叶', picture:art.leaf,    reading:'叶，树叶的叶。',  line:'一片绿叶随风摇。'}
  };
  const newPictures=['树木','火焰','人','嘴巴','眼睛','耳朵','牛','羊','马','乌龟','小舟','木门','竹子','木车','甲骨片'];
  const newIds=['tree','fire','person','mouth','eye','ear','ox','sheep','horse','turtle','boat','gate','bamboo','cart','bone'];
  newIds.forEach((id,i)=>{art[id]=50+i;});
  names.push(...newPictures);
  Object.assign(art,window.PrincessPlaybook.pictures);
  names.push(...window.PrincessPlaybook.pictureList.map(([,name])=>name));
  for(const [id,glyph,term,line,picture] of [
    ['tree','木','树木','树木长出新叶。'],['fire','火','火焰','火苗轻轻跳。'],
    ['person','人','人','一个人走来了。'],['mouth','口','嘴巴','张开小口喝水。'],
    ['eye','目','眼睛','目光跟着小鸟走。'],['ear','耳','耳朵','小耳朵听见了。'],
    ['ox','牛','牛','牛在河边吃草。'],['sheep','羊','羊','羊低头吃青草。'],
    ['horse','马','马','小马慢慢走。'],['turtle','龟','乌龟','乌龟伸出头。'],
    ['boat','舟','小舟','小舟漂在水上。'],['gate','门','木门','木门轻轻开。'],
    ['rain','雨','雨滴','细雨落下来。',a.rain],['rabbit','兔','小兔','小兔竖起耳朵。',art.rabbit],
    ['bamboo','竹','竹子','竹叶沙沙响。'],['cart','车','木车','木车的轮子转呀转。'],
    ['hand','手','小手','小手轻轻拍一拍。'],['foot','足','小脚','赤足踩在软软的沙上。'],
    ['grain','禾','禾苗','田里的禾苗长高了。'],['field','田','稻田','田里种着绿油油的秧苗。'],
    ['rice','米','米饭','碗里盛着白米饭。'],['stone','石','石头','石头躺在小河边。']
  ]){
    words[id]={glyph,term,picture:picture??art[id],reading:glyph+'，'+({person:'一个人',mouth:'张开口',eye:'目光',boat:'一叶小舟',ox:'小牛',sheep:'小羊',horse:'小马',foot:'赤足'}[id]??term)+'的'+glyph+'。',line};
  }
  const originGroups=[
    {name:'草木和器物',ids:['tree','bamboo','boat','gate','cart']},
    {name:'天空和山水',ids:['sun','moon','mountain','water','fire','rain']},
    {name:'我和身体',ids:['person','mouth','eye','ear']},
    {name:'动物朋友',ids:['bird','fish','ox','sheep','horse','turtle','rabbit']},
    {name:'田野与足迹',ids:['foot','grain','field','rice','stone']}
  ];
  const originIds=originGroups.flatMap(group=>group.ids);
  // Each description points to a feature visible in the selected oracle form.
  const origins={
    tree:'往上看是树枝，往下看是树根。',bamboo:'看看两边垂下来的竹叶。',boat:'看看长长的船身，中间还隔成了小格。',gate:'左一扇，右一扇，两扇门合在一起。',cart:'找找圆圆的车轮，车轴把轮子连起来。',
    sun:'看看太阳的轮廓，里面还有一笔。',moon:'弯弯的轮廓，像一弯月亮。',mountain:'顺着线往上看，一座座山峰连在一起。',water:'中间是弯弯的水流，两边还有水花。',fire:'看看中间向上冒的火苗。',rain:'上面是天，下面一滴滴的是雨。',
    person:'古人从侧面看人，画下了身子和垂下的手臂。',mouth:'这个轮廓，像一张张开的嘴。',eye:'瞧，眼睛的轮廓里还有眼珠。',ear:'顺着弯曲的线，看耳朵的外形。',
    bird:'找一找小鸟的嘴、身子和尾巴。',fish:'从鱼头往下找，能看到鱼身和鱼尾。',ox:'古人从正面看牛，画下了牛角和牛头。',sheep:'从正面看看，羊头上有一对弯角。',horse:'找一找马头、马鬃和尾巴。',turtle:'找到龟壳了吗？再找找头和尾巴。',rabbit:'找找兔子的长耳朵和短尾巴。'
  };
  const numbers = ['零','一','二','三','四','五'];
  const sealNotes={
    tree:'正中是树干。上面的树枝和下面的树根都弯了。',bamboo:'两枝竹子排在一起，竹叶往下垂。',boat:'船身竖起来了。看看中间的横线。',gate:'左边一扇，右边一扇。门里面各有一条短线。',cart:'顺着中间的长线找找，车轮和车身画到了一起。',
    sun:'太阳里面的短线变长了，连到了两边。',moon:'弯月竖了起来，里面能看到短短的线。',mountain:'三座山峰变成三条竖线，中间的最高。',water:'用手指顺着中间的长线，学水流拐个弯。',fire:'中间的火苗直直往上，两边各有一条短线。',rain:'屋顶一样的线下面，雨点变成了短横。',
    person:'看看下面分开的两笔，再看看今天的“人”。',mouth:'下边圆圆的，像嘴巴。再看今天的“口”，拐角变方了。',eye:'眼睛竖了起来。数一数，里面有两道横线。',ear:'沿着耳朵的边找一找，里面多了横线。',
    bird:'从鸟头往下看，翅膀和尾巴变成了弯弯的线。',fish:'鱼身竖着写，下面分开的线就像鱼尾。',ox:'上头两道弯弯的笔画，还能看出牛角。',sheep:'上面是羊的两只角，往下看，多了几道横线。',horse:'看看马头旁边，一排短线还能让人想到马鬃。',turtle:'看中间的龟壳，里面有交叉的线。',rabbit:'侧着身子的小兔子，耳朵和脚都变成了笔画。'
  };
  const shapes = {circle:'圆形',square:'正方形',triangle:'三角形'};
  Object.assign(origins,{
    foot:'顺着长长的小腿往下看，下面伸出了脚趾。',grain:'看弯下来的谷穗，再顺着秆往下找根。',
    field:'外面围了一圈，里面的线分出一块块田。',rice:'中间一条斜线，两边的小点像一粒粒米。',
    stone:'看看左边的折线，再找找右边那块石头的轮廓。'
  });
  Object.assign(sealNotes,{
    foot:'上面的轮廓方起来了，下面还伸出一笔，像脚底。',grain:'上面的穗子垂向一边，下面的线条弯下来。',
    field:'外面的田埂变圆了，中间的两条路还是交叉的。',rice:'中间是一横，旁边的小线一条条拉长了。',
    stone:'左边像一个拐角，右边的轮廓围成了小方块。'
  });
  // Games about the shapes of today's characters, separate from the historical forms.
  const parts={
    grove:{glyph:'林',fixed:'木',missing:'木',word:'树林',sound:'两个木字肩并肩，拼成树林的林。',picture:art.tree},
    forest:{glyph:'森',fixed:'木',missing:'林',vertical:true,word:'森林',sound:'上面一个木，下面一个林，拼成森林的森。',picture:art.tree},
    bright:{glyph:'明',fixed:'日',missing:'月',word:'明亮',sound:'左边日，右边月，拼成明亮的明。',picture:art.fullMoon},
    follow:{glyph:'从',fixed:'人',missing:'人',word:'跟从',sound:'两个人字一前一后，拼成跟从的从。',picture:art.person},
    crowd:{glyph:'众',fixed:'人',missing:'从',vertical:true,word:'众人',sound:'上面一个人，下面一个从，拼成众人的众。',picture:art.person},
    rest:{glyph:'休',fixed:'亻',missing:'木',word:'休息',sound:'单人旁，加一个木，拼成休息的休。',picture:art.tree}
  };
  const pages = [
    {prompt:'抬头看看，天上有什么？', choices:['sun','moon','bird'],more:[['rain','bird','moon']]},
    {prompt:'向前走走，你看见什么？', choices:['mountain','flower','leaf'],more:[['ox','sheep','horse'],['cart','gate','person'],['eye','ear','mouth'],['fire','bamboo','tree'],['grain','field','rice']]},
    {prompt:'来到池边，你想画什么？', choices:['water','fish'],more:[['turtle','boat','rabbit'],['bamboo','bird','tree'],['stone','foot','hand']]}
  ];
  const games = {
    leaves:{group:'math',name:'荷叶点点数',hint:'点一片，数一片，找出一样多的点点。',cover:a.leaf,finish:'五片荷叶数好啦'},
    rabbits:{group:'math',name:'小兔分桃',hint:'找找空盘子，每只小兔分一颗桃。',cover:art.rabbit,finish:'每只小兔都有桃啦'},
    windows:{group:'math',name:'花窗拼形',hint:'找出轮廓相同的木片，拼出一扇花窗。',cover:art.window,finish:'几何花窗拼好啦'},
    sizes:{group:'math',name:'谁大谁小',hint:'看看同样的东西，哪个大，哪个小？',cover:art.peach,finish:'大大小小都找到啦'},
    origins:{group:'words',name:'汉字变变变',hint:'看实物，找古字，看看今天怎么写。',cover:art.bone,finish:'古字和图画配成对啦'},
    listen:{group:'words',name:'听字找画',hint:'听听大字的读音，找出它的图画。',cover:a.bird,finish:'四张图画找齐啦'},
    seals:{group:'words',name:'给图盖字',hint:'给图画盖上字印，还可以看看字样。',cover:art.mountain,finish:'四枚字印盖好啦'},
    story:{group:'words',name:'我的图画书',hint:'选三幅喜欢的图，让小公主读你的书。',cover:art.book,finish:'我的图画书做好啦'}
  };
  const groups = [{id:'math',name:'数学园',cover:art.rabbit},{id:'words',name:'认字馆',cover:art.book}];
  Object.assign(games,{
    compare:{group:'math',name:'哪盘多一点',hint:'一一对应，找出东西更多或更少的一盘。',cover:art.plate,finish:'两盘都比好啦'},
    parade:{group:'math',name:'花灯排排队',hint:'从小旗出发，找到排第一、第二和第三的灯。',cover:8,finish:'花灯都找到位置啦'},
    joinfish:{group:'math',name:'小鱼合合群',hint:'两群鱼游到一起，一共有几条？',cover:a.fish,finish:'小鱼们会合啦'},
    wordparts:{group:'words',name:'拼一拼汉字',hint:'找一块字拼图，拼出林、森、明等汉字。',cover:art.tree,finish:'新字都拼出来啦'},
    clues:{group:'words',name:'听句寻字',hint:'听一句话，看一幅画，选出画里的字。',cover:art.hand,finish:'句子里的字找到了'}
  });
  const voice = {
    'count-start':'每片荷叶点一下，一起慢慢数吧。',
    'count-help':'看看圆点，哪一组和荷叶一样多？',
    'share-start':'给小兔分桃吧。点一个空盘子，放一颗桃。',
    'share-full':'这只小兔已经有桃子啦。找一找空盘子。',
    'share-done':'每只小兔都有桃子啦！',
    'size-big':'仔细看看，点最大的一个。', 'size-small':'仔细看看，点最小的一个。',
    'picture-help':'看一看亮起来的图画，再试一次。', 'seal-help':'看看字样，找出一样的字。',
    'shape-help':'看看木片的边，再看看花窗里的轮廓。',
    'size-help':'从底边往上看，再比一比。'
  };
  for (let n=1;n<=5;n++){
    voice['number-'+n]='第'+numbers[n]+'片。';
    voice['total-'+n]='一共有'+(n===2?'两':numbers[n])+'片荷叶。找找一样多的点点。';
  }
  for(const [id,name] of Object.entries(shapes))voice['shape-'+id]='找一块'+name+'的木片。';
  for(const [id,w] of Object.entries(words)){
    voice['word-'+id]=w.reading;
    voice['find-'+id]=w.reading+'找找'+w.term+'的图画。';
    voice['stamp-'+id]='画上是'+w.term+'。找出“'+w.glyph+'”字，盖在画上。';
    voice['page-'+id]=w.line;
  }
  pages.forEach((p,i)=>{voice['story-'+i]=p.prompt+'选一张图吧。';});
  for(const id of originIds){
    voice['origin-'+id]=words[id].glyph+'。'+origins[id];
    voice['seal-note-'+id]='小篆。'+sealNotes[id];
  }
  voice['origin-quiz']='看看图画，哪一个是它的甲骨文？';
  voice['origin-again']='看看形状，再试试看。';
  voice['origin-seal']='这是后来的小篆。看看哪里变了。';
  Object.assign(voice,{
    'compare-more':'从左往右，一对一地数一数。哪盘更多？','compare-less':'一对一地比一比。哪盘更少？',
    'compare-help':'上下对齐看一看。哪一盘多出来了？','school-retry':'看看亮起来的那张，再试试。',
    'join-start':'左边一群，右边一群。点一下，让两群小鱼游到一起。',
    'join-count':'两群小鱼游到一起了。数一数，现在一共有几条鱼？',
    'join-help':'先数左边的小鱼，再接着数右边的小鱼。'
  });
  for(let n=1;n<=3;n++)voice['parade-'+n]='从左边的小旗开始，点第'+numbers[n]+'盏花灯。';
  for(const [key,v] of Object.entries(parts)){
    voice['part-'+key]=v.sound+'找出空着的那一块。';
    voice['built-'+key]=v.glyph+'，'+v.word+'的'+v.glyph+'。';
  }
  const voiceKeys=Object.keys(voice);
  const sealQuizPrompt='看看图画，哪一个是它的小篆？';
  window.PrincessPrimer=Object.freeze({art,names,words,parts,origins,sealNotes,originIds,originGroups,numbers,shapes,pages,games,groups,voice,voiceKeys,sealQuizPrompt});
})();
