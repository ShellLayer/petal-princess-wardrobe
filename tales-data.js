/* Playable retellings. The actual dressed character plays the leading part. */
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
    },
    snakeDrawing:{
      name:'画蛇添足',cover:p.snakeScroll,scene:19,edition:'v4.10',hint:'分清两幅蛇画，找出多画的脚。',source:'《战国策·齐策二》',
      pages:[
        {text:'小公主和朋友一起画蛇。她画了一条弯弯的小蛇，朋友又给蛇添上了脚。',next:'展开两幅画',pose:'reach',props:[prop(p.snakeScroll,73,46,39,'unroll'),prop(p.brush,58,72,18,'tilt')]},
        {text:'两幅画摆在一起。小公主问，真的蛇有脚吗？帮她选出没有脚的那条蛇吧。',ask:'哪幅画里的蛇没有脚？',choices:[p.leggedSnake,p.snakeScroll],right:p.snakeScroll,pose:'look',props:[prop(p.leggedSnake,82,42,28),prop(p.snakeScroll,61,64,29)]},
        {text:'对啦，蛇没有脚。朋友看看自己的画，笑了起来。原来多画了四只脚！',next:'听听后来怎样',pose:'near',props:[prop(p.leggedSnake,77,45,40)],compare:{picture:p.snakeScroll,label:'看看没有脚的蛇',back:'看看添了脚的蛇'}},
        {text:'给蛇添上脚，反而画错了。这就叫画蛇添足。小公主把那幅弯弯的蛇画收好了。',next:'收好故事',pose:'reach',props:[prop(p.snakeScroll,74,49,42,'unroll')]}
      ]
    },
    seedlings:{
      name:'揠苗助长',cover:p.seedlings,scene:22,edition:'v4.10',hint:'看看小苗的根，陪公主给禾苗浇水。',source:'《孟子·公孙丑上》',
      pages:[
        {text:'小公主来到田边。种田的人嫌禾苗长得慢，把几棵苗往上拔了拔。',next:'看看苗根',pose:'walk',props:[prop(p.seedlings,70,60,40,'sway'),prop(p.wilted,82,78,24)]},
        {text:'根离开了泥土，禾苗低下了头。旁边的土也干了。小公主想浇水，拿哪一样好呢？',ask:'帮公主选一个浇水壶',choices:[p.brush,p.waterJug],right:p.waterJug,pose:'look',props:[prop(p.wilted,76,65,38),prop(p.seedlings,61,48,27)]},
        {text:'小公主给还扎着根的苗浇了水。过了些日子，田里冒出了新的绿叶。',next:'看看新叶',pose:'reach',props:[prop(p.waterJug,62,43,23,'tilt'),prop(p.drop,68,56,11,'drip'),prop(p.seedlings,78,71,38,'bloom')]},
        {text:'苗要自己慢慢长。硬把它拔高，反而伤了它。这就是揠苗助长。',next:'收好故事',pose:'near',props:[prop(p.seedlings,74,61,44,'sway')]}
      ]
    },
    winterGift:{
      name:'雪中送炭',cover:p.charcoal,scene:10,edition:'v4.10',hint:'雪天去看邻居，送一篮正需要的木炭。',source:'宋 · 范成大《大雪送炭与芥隐》中的诗意',
      pages:[
        {text:'下雪了。小公主跟着家人走到邻居门前。邻居说，屋里真冷，木炭用完啦。',next:'去挑礼物',pose:'walk',props:[prop(p.snowCottage,75,48,46,'appear')]},
        {text:'小公主看看花，又看看一篮木炭。邻居正等着取暖，送哪一样最合适呢？',ask:'邻居现在最需要什么？',choices:[p.blossoms,p.charcoal],right:p.charcoal,pose:'reach',props:[prop(p.snowCottage,79,40,36),prop(p.charcoal,61,73,25)]},
        {text:'她把木炭交给了邻居。邻居接过篮子，笑着说，谢谢，你们来得正好！',next:'听听邻居的话',pose:'near',props:[prop(p.snowCottage,77,46,42),prop(p.charcoal,65,73,27,'deliver')]},
        {text:'在别人最需要的时候帮一把，就像下雪天送来木炭。这就叫雪中送炭。',next:'收好故事',pose:'look',props:[prop(p.snowCottage,75,45,44,'appear'),prop(p.charcoal,65,74,25)]}
      ]
    },
    waterStone:{
      name:'水滴石穿',cover:p.piercedStone,scene:6,edition:'v4.10',hint:'跟着屋檐下的水滴，找石头上的小孔。',source:'宋 · 罗大经《鹤林玉露》中的成语',
      pages:[
        {text:'滴答，滴答。小公主听见屋檐下有声音。她低头一看，石头上有个小小的圆孔。',next:'循着声音找',pose:'near',props:[prop(p.piercedStone,75,70,39),prop(p.drop,75,35,14,'drip')]},
        {text:'抬头看看，是什么从屋檐上一滴一滴落下来？小公主等你指给她看。',ask:'什么一直滴在石头上？',choices:[p.drop,a.feather],right:p.drop,pose:'look',props:[prop(p.piercedStone,75,72,40),prop(p.drop,75,31,17,'drip')]},
        {text:'小水滴总是落在同一个地方。过了很久很久，坚硬的石头也被滴出了一个孔。',next:'看清小圆孔',pose:'look',props:[prop(p.piercedStone,73,69,47),prop(p.drop,73,38,15,'drip')]},
        {text:'小公主说，我也要每天练一会儿画画。水滴石穿，一点一点做下去，就能有变化。',next:'收好故事',pose:'reach',props:[prop(p.piercedStone,76,64,37),prop(p.brush,60,42,24,'tilt')]}
      ]
    },
    rabbitStump:{
      name:'守株待兔',cover:p.treeStump,scene:22,edition:'v4.11',hint:'陪公主走到田边，看看农人一直在等什么。',source:'《韩非子·五蠹》',
      pages:[
        {text:'小公主路过田边，农人正在等兔子。昨天，一只兔子碰巧撞上了树桩。',next:'看看田里',pose:'walk',props:[prop(p.treeStump,78,68,36),prop(37,63,56,23,'hop')]},
        {text:'兔子没有再来，田里的草却长高了。小公主想帮农人除草，该拿哪样工具？',ask:'用什么给田里除草？',choices:[p.gardenHoe,p.brush],right:p.gardenHoe,pose:'look',props:[prop(p.treeStump,81,72,30),prop(p.field,70,43,36),prop(p.gardenHoe,75,35,25,'ready-hoe')]},
        {text:'农人拿起锄头，回到田里。他把杂草锄掉，一棵棵小苗露了出来。',next:'找找小苗',pose:'near',props:[prop(p.gardenHoe,63,52,30,'tilt'),prop(p.seedlings,81,68,35,'bloom')]},
        {text:'农人说，我还是好好种田吧。光守着树桩，哪能天天等来兔子呢？这就叫守株待兔。',next:'收好故事',pose:'look',props:[prop(p.treeStump,81,68,28),prop(p.grain,64,57,31,'sway')]}
      ]
    },
    oxMusic:{
      name:'对牛弹琴',cover:p.guqin,scene:24,edition:'v4.11',hint:'陪黄牛听琴，猜猜它认得谁的声音。',source:'《弘明集》所收《牟子理惑论》',
      pages:[
        {text:'小公主在草地边弹琴。琴声传到黄牛耳边，黄牛还是低着头，一口一口吃青草。',next:'看看黄牛',pose:'reach',props:[prop(56,81,43,31,'sway'),prop(p.guqin,65,73,39)]},
        {text:'小公主想换个曲子，学学牛宝宝的叫声。哪张图画的是牛宝宝呢？',ask:'哪一个是牛宝宝？',choices:[p.calf,p.frog],right:p.calf,pose:'look',props:[prop(56,82,48,34),prop(p.guqin,62,73,33)]},
        {text:'她学着小牛的声音，轻轻弹了几下。黄牛抬起了头，竖起了耳朵。',next:'看看是谁在听',pose:'reach',props:[prop(p.guqin,65,73,36,'tilt'),prop(56,81,48,36,'appear')]},
        {text:'好听的曲子，黄牛却听不懂。这就叫对牛弹琴。小公主说，我知道黄牛喜欢听什么了。',next:'收好故事',pose:'near',props:[prop(56,80,40,32),prop(p.calf,65,58,22,'walk'),prop(p.guqin,76,78,30)]}
      ]
    },
    dawnPractice:{
      name:'闻鸡起舞',cover:p.rooster,scene:19,edition:'v4.11',hint:'听到院子里的叫声，和小公主一起练步子。',source:'《晋书·祖逖传》',
      pages:[
        {text:'小公主听了一个老故事。古时候，有两个好朋友，听到鸡叫就起来练本领。',next:'听听院子里',pose:'look',props:[prop(43,74,51,38,'unroll')]},
        {text:'清晨，小公主也听见了叫声。是谁伸长了脖子，在院子里叫大家起床呢？',ask:'谁在院里报晓？',choices:[p.rooster,37],right:p.rooster,pose:'near',props:[prop(a.sunrise,82,25,25,'appear'),prop(p.rooster,72,67,34)]},
        {text:'公鸡叫了。小公主和朋友来到院子里，抬起脚，轻轻落地，一起练步子。',next:'一起抬抬脚',pose:'walk',props:[prop(p.rooster,83,56,28,'sway'),prop(p.foot,65,76,18),prop(p.foot,75,69,15)]},
        {text:'一天天练下来，小公主的脚步越来越稳。她又想起那个勤练本领的故事，闻鸡起舞。',next:'收好故事',pose:'walk',props:[prop(a.sunrise,76,28,32,'appear'),prop(p.rooster,77,68,32)]}
      ]
    }
  };
  const ids=Object.keys(tales);
  const voiceKeys=ids.flatMap(id=>tales[id].pages.map((_,i)=>id.toLowerCase()+'-'+(i+1)));
  const voiceFiles=ids.flatMap(id=>tales[id].pages.map((_,i)=>'assets/'+(tales[id].edition||'v4.8')+'/audio/'+id.toLowerCase()+'-'+(i+1)+'.mp3'));
  window.PrincessTales=Object.freeze({tales,ids,voiceKeys,voiceFiles});
})();
