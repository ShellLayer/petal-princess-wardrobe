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
  let firstClip = 0;
  for (const poem of Object.values(poems)) {
    poem.firstClip = firstClip;
    firstClip += 1 + poem.lines.length;
  }
  window.PrincessPlaybook = Object.freeze({art,names,games,groups,poems});
})();
