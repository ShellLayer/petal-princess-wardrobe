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
  const numbers = ['零','一','二','三','四','五'];
  const shapes = {circle:'圆形',square:'正方形',triangle:'三角形'};
  const pages = [
    {prompt:'抬头看看，天上有什么？', choices:['sun','moon','bird']},
    {prompt:'向前走走，你看见什么？', choices:['mountain','flower','leaf']},
    {prompt:'来到池边，你想画什么？', choices:['water','fish']}
  ];
  const games = {
    leaves:{group:'math',name:'荷叶点点数',hint:'点一片，数一片，找出一样多的点点。',cover:a.leaf,finish:'五片荷叶数好啦'},
    rabbits:{group:'math',name:'小兔分桃',hint:'找找空盘子，每只小兔分一颗桃。',cover:art.rabbit,finish:'每只小兔都有桃啦'},
    windows:{group:'math',name:'花窗拼形',hint:'找出轮廓相同的木片，拼出一扇花窗。',cover:art.window,finish:'几何花窗拼好啦'},
    sizes:{group:'math',name:'谁大谁小',hint:'看看同样的东西，哪个大，哪个小？',cover:art.peach,finish:'大大小小都找到啦'},
    listen:{group:'words',name:'听字找画',hint:'听听大字的读音，找出它的图画。',cover:a.bird,finish:'四张图画找齐啦'},
    seals:{group:'words',name:'给图盖字',hint:'给图画盖上字印，还可以看看字样。',cover:art.mountain,finish:'四枚字印盖好啦'},
    story:{group:'words',name:'我的图画书',hint:'选三幅喜欢的图，让小公主读你的书。',cover:art.book,finish:'我的图画书做好啦'}
  };
  const groups = [{id:'math',name:'数学园',cover:art.rabbit},{id:'words',name:'认字馆',cover:art.book}];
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
  const voiceKeys=Object.keys(voice);
  window.PrincessPrimer=Object.freeze({art,names,words,numbers,shapes,pages,games,groups,voice,voiceKeys});
})();
