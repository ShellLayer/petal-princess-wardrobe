/* The first twelve picture IDs belong to the original garden games. */
(() => {
  'use strict';
  const names = ['白鹅','红掌','白羽','水波','黄鹂','朝阳','风雨','花瓣','泉眼','柳荫','嫩荷','蜻蜓',
    '游鱼','莲叶','莲蓬','荷花','小笼包','寿桃包','花卷','蒸笼','小手鼓','手铃','木响棒','织梭','绣架'];
  const art = Object.freeze({
    goose:12, feet:13, feather:14, ripple:15, bird:16, sunrise:17, rain:18, petals:19,
    spring:20, willow:21, bud:22, dragonfly:23, fish:24, leaf:25, pod:26, lotus:27,
    bun:28, peach:29, roll:30, steamer:31, drum:32, bell:33, sticks:34, shuttle:35, frame:36
  });
  const a = art;
  // These pictures follow the 12 garden, 25 workshop and 28 primer illustrations.
  const pictureList = [
    ['dragonSketch','画中的龙'],['dragon','青龙'],['frog','青蛙'],['well','石井'],
    ['brokenFence','有缺口的围栏'],['fence','修好的围栏'],['brush','毛笔'],['scroll','墨竹画'],
    ['hand','手掌'],['foot','脚掌'],['grain','禾苗'],['field','稻田'],
    ['rice','米饭'],['tower','高楼'],['stone','石头'],['home','故乡的小屋'],
    ['frost','白霜'],['fullMoon','明月'],['duckweed','浮萍水路'],['whiteLotus','白莲'],
    ['sea','大海'],['sweat','禾下的汗滴'],['sunset','山边落日'],['yellowRiver','黄河入海'],
    ['snakeScroll','没有脚的蛇画'],['leggedSnake','添了脚的蛇画'],['seedlings','青绿的禾苗'],
    ['wilted','拔出来的禾苗'],['waterJug','浇水壶'],['charcoal','一篮木炭'],
    ['snowCottage','雪里的小屋'],['drop','小水滴'],['piercedStone','有小孔的石头'],
    ['willowTree','柳树'],['willowRibbons','垂下的柳条'],['willowLeaves','细柳叶'],['scissors','剪刀'],
    ['autumnLeaves','飘落的秋叶'],['blossoms','春天的花草'],['riverWave','江上的浪花'],['bentBamboo','弯下的竹子'],
    ['plumBranch','白梅花'],['swallows','飞燕'],['duckPair','歇在沙上的鸳鸯'],['springHills','春日江山'],
    ['treeStump','树桩'],['gardenHoe','锄头'],['guqin','古琴'],['rooster','报晓的公鸡'],
    ['calf','小黄牛'],['cicada','枝头的蝉'],['pineTree','青松'],['herbBasket','草药篮'],
    ['cloudHill','云雾里的山'],['herdChild','骑牛的牧童'],['schoolSatchel','布书袋'],['leafyWoods','成荫的树林']
  ];
  const pictures = Object.fromEntries(pictureList.map(([id],i)=>[id,65+i]));
  const p = pictures;
  const poems = {
    goose: {
      title:'咏鹅', author:'唐 · 骆宾王',
      lines:['鹅，鹅，鹅，','曲项向天歌。','白毛浮绿水，','红掌拨清波。'],
      steps:[
        {hint:'和白鹅打个招呼', action:'点白鹅', picture:a.goose},
        {hint:'点点鹅头，听它唱歌', action:'点鹅头', picture:a.goose},
        {hint:'摸摸白鹅的羽毛', action:'摸白羽', picture:a.feather},
        {hint:'帮红掌拨拨水', action:'拨水波', picture:a.feet}
      ]
    },
    dawn: {
      title:'春晓', author:'唐 · 孟浩然',
      lines:['春眠不觉晓，','处处闻啼鸟。','夜来风雨声，','花落知多少。'],
      steps:[
        {hint:'天亮了，找找太阳',picture:a.sunrise, other:a.rain},
        {hint:'谁在枝头唱歌？',picture:a.bird, other:a.fish},
        {hint:'昨夜下雨了，找找雨云',picture:a.rain, other:a.sunrise},
        {hint:'花落了，找找花瓣',picture:a.petals, other:a.feather}
      ]
    },
    pond: {
      title:'小池', author:'宋 · 杨万里',
      lines:['泉眼无声惜细流，','树阴照水爱晴柔。','小荷才露尖尖角，','早有蜻蜓立上头。'],
      steps:[
        {hint:'给小池贴上泉眼',picture:a.spring, place:'放到池边', point:[60,72]},
        {hint:'把柳荫贴到水边',picture:a.willow, place:'贴上柳荫', point:[77,28]},
        {hint:'让小荷长出尖尖角',picture:a.bud, place:'种下小荷', point:[77,65]},
        {hint:'让蜻蜓停到荷尖上',picture:a.dragonfly,place:'停在荷尖',point:[77,47]}
      ]
    },
    river: {
      title:'江南', author:'汉乐府',
      lines:['江南可采莲，','莲叶何田田。','鱼戏莲叶间。','鱼戏莲叶东，','鱼戏莲叶西，','鱼戏莲叶南，','鱼戏莲叶北。'],
      steps:[
        {hint:'莲蓬熟了，一起采莲', action:'采莲蓬',picture:a.pod},
        {hint:'让莲叶铺开来', action:'铺莲叶',picture:a.leaf},
        {hint:'请小鱼游进莲叶间',action:'请小鱼',picture:a.fish},
        {hint:'向东游，点右边的莲叶',direction:'east'},
        {hint:'向西游，点左边的莲叶',direction:'west'},
        {hint:'向南游，点下边的莲叶',direction:'south'},
        {hint:'向北游，点上边的莲叶',direction:'north'}
      ]
    },
    moonlight:{
      title:'静夜思',author:'唐 · 李白',mode:'picture',
      lines:['床前明月光，','疑是地上霜。','举头望明月，','低头思故乡。'],
      steps:[
        {hint:'床前的光从哪里来？',picture:p.fullMoon,other:42},
        {hint:'诗人觉得月光像什么？找找白霜',picture:p.frost,other:a.rain},
        {hint:'抬起头，找一找明月',picture:p.fullMoon,other:p.stone},
        {hint:'诗人想家了，找找故乡的小屋',picture:p.home,other:p.tower}
      ]
    },
    harvest:{
      title:'悯农（其二）',author:'唐 · 李绅',mode:'place',
      lines:['锄禾日当午，','汗滴禾下土。','谁知盘中餐，','粒粒皆辛苦。'],
      steps:[
        {hint:'让太阳照在田上',picture:42,place:'挂上太阳',point:[73,21]},
        {hint:'看看农人流下的汗滴',picture:p.sweat,place:'贴到禾苗下',point:[67,62]},
        {hint:'给稻米找个盘子',picture:44,place:'摆好餐盘',point:[81,81]},
        {hint:'把香香的米饭端上桌',picture:p.rice,place:'端上米饭',point:[81,74]}
      ]
    },
    lookout:{
      title:'登鹳雀楼',author:'唐 · 王之涣',mode:'picture',
      lines:['白日依山尽，','黄河入海流。','欲穷千里目，','更上一层楼。'],
      steps:[
        {hint:'太阳慢慢落山，找找这幅画',picture:p.sunset,other:p.home},
        {hint:'黄河流进了大海，找找这幅画',picture:p.yellowRiver,other:p.stone},
        {hint:'想看得更远，要用什么看？',picture:54,other:55},
        {hint:'再登高一点，去哪里？',picture:p.tower,other:p.well}
      ]
    },
    skiff:{
      title:'池上',author:'唐 · 白居易',mode:'place',
      lines:['小娃撑小艇，','偷采白莲回。','不解藏踪迹，','浮萍一道开。'],
      steps:[
        {hint:'送小船下水',picture:60,place:'放下小船',point:[63,60]},
        {hint:'把采来的白莲装进船',picture:p.whiteLotus,place:'装上白莲',point:[63,53]},
        {hint:'小船划过，身后留下什么？',picture:a.ripple,place:'留下水波',point:[81,69]},
        {hint:'给小船划开一条浮萍水路',picture:p.duckweed,place:'划开水路',point:[82,76]}
      ]
    },
    breeze:{
      title:'风',author:'唐 · 李峤',mode:'breeze',edition:'v4.10',
      lines:['解落三秋叶，','能开二月花。','过江千尺浪，','入竹万竿斜。'],
      steps:[
        {hint:'点一下秋叶，让风把叶子吹起来。',action:'吹起秋叶',picture:p.autumnLeaves,point:[63,34],motion:'drift'},
        {hint:'点一下花丛，让春风把花吹开。',action:'吹开春花',picture:p.blossoms,point:[75,77],motion:'bloom'},
        {hint:'点一下江面，让江水翻起浪花。',action:'吹起浪花',picture:p.riverWave,point:[60,65],motion:'surge'},
        {hint:'点一下竹林，看竹子在风里弯腰。',action:'吹弯竹子',picture:p.bentBamboo,point:[84,39],motion:'bend'}
      ]
    },
    willowVerse:{
      title:'咏柳',author:'唐 · 贺知章',mode:'place',edition:'v4.10',
      lines:['碧玉妆成一树高，','万条垂下绿丝绦。','不知细叶谁裁出，','二月春风似剪刀。'],
      steps:[
        {hint:'拿起柳树，把它种在岸边。',picture:p.willowTree,place:'种好柳树',point:[65,46]},
        {hint:'拿起长长的柳条，挂在树梢。',picture:p.willowRibbons,place:'挂上柳条',point:[77,42]},
        {hint:'找几片细细的柳叶，贴在枝头。',picture:p.willowLeaves,place:'贴好细叶',point:[84,57]},
        {hint:'诗人把春风比作剪刀。把这把剪刀贴进画里。',picture:p.scissors,place:'贴上诗里的剪刀',point:[62,77]}
      ]
    },
    plum:{
      title:'梅花',author:'宋 · 王安石',mode:'picture',edition:'v4.10',
      lines:['墙角数枝梅，','凌寒独自开。','遥知不是雪，','为有暗香来。'],
      steps:[
        {hint:'找一找，哪根枝头开着梅花？',picture:p.plumBranch,other:p.bentBamboo},
        {hint:'梅花在寒冷的日子开放。哪幅画里下了雪？',picture:p.snowCottage,other:p.springHills},
        {hint:'从远处看白梅，要用什么看？',picture:54,other:55},
        {hint:'淡淡的香味从哪里来？找一找梅花。',picture:p.plumBranch,other:p.stone}
      ]
    },
    springVerse:{
      title:'绝句（迟日江山丽）',author:'唐 · 杜甫',mode:'picture',edition:'v4.10',
      lines:['迟日江山丽，','春风花草香。','泥融飞燕子，','沙暖睡鸳鸯。'],
      steps:[
        {hint:'找一找，哪幅画里有春天的山和河？',picture:p.springHills,other:p.snowCottage},
        {hint:'春风送来香味。找找盛开的花草。',picture:p.blossoms,other:p.riverWave},
        {hint:'谁张开翅膀，在春泥上飞来飞去？',picture:p.swallows,other:p.frog},
        {hint:'哪一对水鸟在暖暖的沙地上睡觉？',picture:p.duckPair,other:p.swallows}
      ]
    },
    forestSong:{
      title:'所见',author:'清 · 袁枚',mode:'picture',edition:'v4.11',
      lines:['牧童骑黄牛，','歌声振林樾。','意欲捕鸣蝉，','忽然闭口立。'],
      steps:[
        {hint:'找找骑在黄牛背上的孩子。',picture:p.herdChild,other:p.rooster},
        {hint:'歌声传进了哪里？找一找树林。',picture:p.leafyWoods,other:p.sea},
        {hint:'谁在树枝上唱歌？找一找蝉。',picture:p.cicada,other:p.frog},
        {hint:'牧童停下歌声，闭上了什么？',picture:53,other:55}
      ]
    },
    mountainVisit:{
      title:'寻隐者不遇',author:'唐 · 贾岛',mode:'place',edition:'v4.11',
      lines:['松下问童子，','言师采药去。','只在此山中，','云深不知处。'],
      steps:[
        {hint:'诗人在松树下问路。把青松贴在山脚。',picture:p.pineTree,place:'贴上青松',point:[62,60]},
        {hint:'老师进山采药去了。给他放一个草药篮。',picture:p.herbBasket,place:'放好草药篮',point:[76,79]},
        {hint:'老师就在山里。把青山贴到远处。',picture:39,place:'贴好远山',point:[66,29]},
        {hint:'山顶藏在云里。把云雾里的山贴上去。',picture:p.cloudHill,place:'贴上云中山峰',point:[84,41]}
      ]
    },
    villageKites:{
      title:'村居',author:'清 · 高鼎',mode:'breeze',edition:'v4.11',
      lines:['草长莺飞二月天，','拂堤杨柳醉春烟。','儿童散学归来早，','忙趁东风放纸鸢。'],
      steps:[
        {hint:'点一下黄莺，看它飞过草地。',action:'请黄莺起飞',picture:a.bird,point:[62,28],motion:'drift'},
        {hint:'春风来了。点一下柳条，让它轻轻摇。',action:'摇摇柳条',picture:p.willowRibbons,point:[83,49],motion:'bend'},
        {hint:'放学了。点点书袋，把它放好。',action:'放下书袋',picture:p.schoolSatchel,point:[72,79],motion:'set-down'},
        {hint:'点一下风筝，把它送上天。',action:'放飞风筝',picture:4,point:[81,24],motion:'drift'}
      ]
    }
  };
  const games = {
    goose:{group:'poetry',name:'咏鹅',hint:'摸摸白羽，帮白鹅拨水。',cover:a.goose,finish:'白鹅唱起歌啦'},
    dawn:{group:'poetry',name:'春晓',hint:'听着诗句，在春天找小鸟。',cover:a.bird,finish:'春天的画找齐啦'},
    pond:{group:'poetry',name:'小池',hint:'贴出小池，让蜻蜓停上荷尖。',cover:a.dragonfly,finish:'小池贴画完成啦'},
    river:{group:'poetry',name:'江南',hint:'陪小鱼在莲叶间游来游去。',cover:a.fish,finish:'小鱼游遍莲池啦'},
    snacks:{group:'workshop',name:'点心蒸笼',hint:'照着小食单，装好一到三个点心。',cover:a.steamer,finish:'三笼点心做好啦'},
    music:{group:'workshop',name:'小小乐坊',hint:'看图听一遍，再照着敲。',cover:a.drum,finish:'你的小曲奏好啦'},
    brocade:{group:'workshop',name:'织锦排花',hint:'看看花纹怎样排，接着织一朵。',cover:a.shuttle,finish:'花锦织好啦'}
  };
  const groups = [{id:'garden',name:'逛游园',cover:3},{id:'poetry',name:'玩古诗',cover:a.goose},{id:'workshop',name:'小工坊',cover:a.drum}];
  for(const [id,cover,hint,finish] of [
    ['moonlight',40,'在月光里，帮诗人找回故乡的画面。','月下的小屋找到了'],
    ['harvest',p.grain,'种下禾苗，把米饭端上桌。','一碗米饭端好啦'],
    ['lookout',p.tower,'跟着诗人登楼，找山、流水和远景。','我们登上高楼啦'],
    ['skiff',60,'把小船和莲蓬贴进池塘。','小船采莲回来啦'],
    ['breeze',p.autumnLeaves,'点一点，试试风能吹动什么。','一阵风走过四幅画'],
    ['willowVerse',p.willowTree,'用柳条和细叶拼一幅春柳图。','春柳图贴好啦'],
    ['plum',p.plumBranch,'在冬日的小院里找一枝白梅。','找到雪里的梅花啦'],
    ['springVerse',p.duckPair,'找飞燕，再找沙地上睡觉的鸳鸯。','春天的朋友找齐啦'],
    ['forestSong',p.herdChild,'跟着骑牛的牧童，听听枝头的蝉。','牧童找到树上的蝉啦'],
    ['mountainVisit',p.cloudHill,'贴出山中问路的诗画。','云里的青山贴好啦'],
    ['villageKites',4,'摇摇柳条，趁着东风放风筝。','纸鸢乘风飞起来啦']
  ]) games[id]={group:'poetry',name:poems[id].title,cover,hint,finish};
  let firstClip = 0;
  for (const poem of Object.values(poems)) {
    poem.audioFolder='assets/'+(poem.edition||(poem.mode?'v4.8':'v4.7.2'))+'/audio'+(poem.mode?'':'/vivian');
    poem.firstClip = firstClip;
    firstClip += 1 + poem.lines.length;
  }
  const retryHint=hint=>(/[。！？]$/.test(hint)?hint:hint+'。')+'再试一下。';
  window.PrincessPlaybook = Object.freeze({art,names,pictureList,pictures,games,groups,poems,retryHint});
})();
