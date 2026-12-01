/* Four short, playable retellings. The actual dressed character plays the leading part. */
(() => {
  'use strict';
  const {art:a,pictures:p}=window.PrincessPlaybook;
  const prop=(id,x,y,size,motion)=>({id,x,y,size,motion});
  const tales={
    dragon:{
      name:'画龙点睛',cover:p.dragon,scene:19,hint:'提起毛笔，让画里的龙飞起来。',source:'唐 · 张彦远《历代名画记》',
      pages:[
        {text:'小公主在墙上画了一条龙。长长的尾巴，弯弯的角。咦，还少了什么？',next:'走近看看',pose:'near',props:[prop(p.dragonSketch,73,43,41,'appear')]},
        {text:'原来，龙还没有眼睛。帮小公主选一支毛笔，给龙点上眼睛吧。',ask:'用什么给龙点眼睛？',choices:[p.brush,63],right:p.brush,next:'点上眼睛',pose:'reach',props:[prop(p.dragonSketch,73,43,41),prop(p.brush,54,66,18,'tilt')]},
        {text:'小公主轻轻一点。龙眨了眨眼，摆摆尾巴，飞上了天！',next:'抬头看龙',pose:'look',props:[prop(p.dragon,73,29,37,'fly')]},
        {text:'小公主笑了。只添了一双眼睛，画里的龙就有了神采。这就叫画龙点睛。',next:'收好故事',pose:'look',props:[prop(p.dragon,76,28,34,'float'),prop(p.brush,59,74,19)]}
      ]
    },
    frog:{
      name:'井底之蛙',cover:p.frog,scene:14,hint:'陪小青蛙看看井口外面的世界。',source:'《庄子·秋水》井蛙与海鳖的寓言',
      pages:[
        {text:'小公主走到一口井边。小青蛙说，天呀，只有井口这么大。',next:'听听井边的声音',pose:'near',props:[prop(p.well,73,68,42),prop(p.frog,73,55,16,'hop')]},
        {text:'小公主想带它看看外面的水。有浪花的，是大海，还是石头呢？',ask:'哪幅图能让青蛙看见水？',choices:[p.stone,p.sea],right:p.sea,next:'看看大海',pose:'reach',props:[prop(p.well,73,69,39),prop(p.frog,69,54,17)]},
        {text:'小青蛙跳出了井口。它和小公主看见远山，也看见了望不到边的海。',next:'望望远处',pose:'look',props:[prop(39,80,28,34,'appear'),prop(p.sea,77,74,43,'float'),prop(p.frog,60,63,19,'hop')]},
        {text:'小公主笑着说，井底之蛙只见过一小片天。多走走，多看看，就能发现新东西。',next:'收好故事',pose:'look',props:[prop(39,81,29,32),prop(p.sea,77,74,43),prop(p.frog,62,62,18,'hop')]}
      ]
    },
    sheepfold:{
      name:'亡羊补牢',cover:57,scene:22,hint:'看看羊圈哪里漏了，和小公主一起补好。',source:'《战国策·楚策四》庄辛劝楚襄王',
      pages:[
        {text:'清早，小公主来数羊。咦，少了一只！她沿着羊圈找呀找。',next:'沿着羊圈找',pose:'walk',props:[prop(57,77,52,24,'walk'),prop(p.brokenFence,74,74,46)]},
        {text:'小公主发现，围栏上有个缺口。选一段结实的围栏，把缺口补好吧。',ask:'哪一段围栏能挡住缺口？',choices:[p.fence,p.brokenFence],right:p.fence,next:'补好围栏',pose:'reach',props:[prop(p.brokenFence,75,68,47),prop(57,83,48,18)]},
        {text:'小公主把围栏补好了。第二天再来数，小羊一只也没少。',next:'数数小羊',pose:'near',props:[prop(57,65,50,20,'walk'),prop(57,84,54,22,'walk'),prop(p.fence,75,73,46,'appear')]},
        {text:'小公主摸摸小羊的头。发现了问题，赶快补救，这就是亡羊补牢。',next:'收好故事',pose:'reach',props:[prop(57,63,57,24),prop(57,85,53,20),prop(p.fence,76,75,45)]}
      ]
    },
    bambooPainting:{
      name:'胸有成竹',cover:p.scroll,scene:3,hint:'先看竹子，再把心里的竹子画出来。',source:'宋 · 苏轼《文与可画筼筜谷偃竹记》',
      pages:[
        {text:'小公主想画竹子。她先走进竹林，看见竹竿一节一节，竹叶又细又长。',next:'听听竹叶',pose:'walk',props:[prop(62,75,43,43,'sway')]},
        {text:'风吹过来，竹叶轻轻摇。小公主想记住竹子的样子。帮她找一找竹子吧。',ask:'哪一株是竹子？',choices:[50,62],right:62,next:'记住竹子的样子',pose:'look',props:[prop(62,75,44,44,'sway')]},
        {text:'小公主闭上眼睛，心里已经有了一整株竹子。她拿起笔，一片一片画竹叶。',next:'展开画卷',pose:'reach',props:[prop(p.scroll,76,48,39,'unroll'),prop(p.brush,57,62,20,'tilt')]},
        {text:'看，画里的竹叶也像在摇呢。先想清楚，再动手，这就叫胸有成竹。',next:'收好故事',pose:'look',props:[prop(p.scroll,75,49,44,'unroll')]}
      ]
    }
  };
  const ids=Object.keys(tales);
  const voiceKeys=ids.flatMap(id=>tales[id].pages.map((_,i)=>id.toLowerCase()+'-'+(i+1)));
  window.PrincessTales=Object.freeze({tales,ids,voiceKeys});
})();
