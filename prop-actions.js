/* The hand targets are in the drawing's standing torso coordinates. A second
   hand, when present, aims at a point on the object itself (texture u, v). */
(() => {
  'use strict';
  const pose=(verb,x,y,tilt,motion,options={})=>({verb,x,y,tilt,motion,...options});
  const actions=[null,
    pose('举起星星棒',272,287,-2,.30,{head:-3}),
    pose('仰看月亮棒',260,263,-13,.25,{head:-5}),
    pose('捧起花束',222,280,-12,.22,{support:[.32,.89],head:4}),
    pose('牵住气球线',279,277,5,.30,{head:-6}),
    pose('挥动蝴蝶棒',288,303,12,.45),
    pose('胸前轻摇团扇',237,318,-24,.34,{head:2}),
    pose('举扇赏梅',251,299,1,.31,{head:3}),
    pose('斜执竹叶扇',233,326,-33,.36),
    pose('展开金边折扇',230,303,-20,.29),
    pose('展扇看双燕',243,293,-12,.32,{head:3}),
    pose('提灯照路',283,332,0,.38),
    pose('举起宫灯',273,298,0,.23,{head:3}),
    pose('提灯看莲瓣',263,314,0,.30,{head:4}),
    pose('撑开桃花伞',254,233,-17,.15,{plane:'canopy',head:-3}),
    pose('提着收拢的竹伞',266,364,154,.26),
    pose('双手奉上玉如意',230,324,-45,.23,{support:[.52,.17]}),
    pose('托住如意赏流苏',249,311,-55,.22,{support:[.50,.27],head:4}),
    pose('举梅枝闻花香',233,279,-37,.16,{head:4}),
    pose('低头闻桂花',220,268,-30,.15,{head:6}),
    pose('举起一枝荷花',271,282,-9,.25,{head:2}),
    pose('提起春花篮',273,369,0,.36),
    pose('双手抱玉兔',190,319,2,.18,{support:[.21,.79],head:4}),
    pose('举起拨浪鼓',276,276,14,.38,{wrist:-9}),
    pose('提腕落笔',228,311,-128,.24,{wrist:12,head:5}),
    pose('双手展开书卷',217,286,-4,.12,{support:[.11,.055],head:7}),
    pose('把平安结系在腰侧',0,0,0,.25,{belt:[-1,.72,-1],cord:[8,17],head:4}),
    pose('举起蝴蝶纸鸢',302,298,-6,.30,{head:-5}),
    pose('双手托住绣球',202,330,0,.18,{support:[.18,.78],head:4}),
    pose('把玉佩系在腰带上',0,0,0,.18,{belt:[1,.76,0],cord:[-6,21],head:3}),
    pose('举起银杏叶扇',264,311,-20,.35),
    pose('展开桃花折扇',217,314,-32,.30),
    pose('提起兔子花灯',280,311,0,.29,{head:3}),
    pose('提灯看游鱼',274,327,0,.38,{head:5}),
    pose('斜撑莲叶伞',264,234,-11,.15,{plane:'canopy',head:-4}),
    pose('迎风举起春燕',273,256,-14,.33,{head:-6}),
    pose('在腰间挂上香囊',0,0,0,.23,{belt:[-1,.82,3],cord:[7,15],head:5}),
    pose('双手抱小熊猫',194,309,-5,.18,{support:[.23,.80],head:3}),
    pose('举起糖葫芦',240,292,-18,.26,{head:4}),
    pose('把竹笛横在唇边',231,204,112,.05,{mouth:[.19,.83],support:[.19,.59],wrist:-10}),
    pose('迎风举风车',293,270,8,.32,{head:-4}),
    pose('挽起荷叶花篮',263,355,0,.32),
    pose('举团扇看花鸟',250,292,-9,.29,{head:3}),
    pose('举镜照发髻',265,266,1,.16,{head:6,wrist:8}),
    pose('佩上绣葫芦香包',0,0,0,.20,{belt:[1,.84,3],cord:[-8,18],head:4}),
    pose('提起采茧小篮',281,366,0,.34),
    pose('提起红鱼纱灯',291,320,0,.33),
    pose('横托彩丝梭',219,319,-80,.17,{support:[.50,.18],head:5}),
    pose('舒腕展双鹤扇',255,302,-30,.39),
    pose('提稳青釉小壶',265,348,0,.23,{head:3}),
    pose('提起采菱篮',274,362,0,.37),
    pose('举起月牙纸灯',283,291,0,.26,{head:-3})
  ];
  // Extra cord clearance measured against wide cuffs with scripts/audit-wardrobe.cjs measure-belts.
  window.PrincessPendantClearance=Object.freeze({
    "8/turn/26":[-3,6],"8/turn/36":[0,15],
    "14/bow/29":[6,0],"14/bow/44":[6,6],"14/turn/26":[-9,0],"14/turn/36":[-3,36],
    "21/bow/26":[-18,0],"21/bow/29":[15,27],"21/bow/36":[-18,0],"21/bow/44":[18,18],"21/turn/26":[-18,18],"21/turn/36":[-24,18],
    "38/turn/26":[-3,0],
    "44/turn/26":[-6,0],"44/turn/36":[-3,3],
    "45/stand/26":[3,12],"45/stand/36":[3,15],"45/bow/26":[3,9],"45/bow/36":[3,12],"45/sleeves/26":[0,15],"45/sleeves/36":[0,18],"45/step/26":[3,15],"45/step/36":[6,15],"45/kite/29":[3,0],"45/kite/44":[6,0],"45/turn/26":[3,9],"45/turn/36":[3,12],
    "54/bow/26":[-3,0],"54/turn/26":[-3,9]
  });
  const kiteVerbs={3:'捧花牵纸鸢',16:'执玉如意牵纸鸢',17:'执白玉如意牵纸鸢',22:'抱玉兔牵纸鸢',
    25:'收卷牵纸鸢',28:'托绣球牵纸鸢',37:'抱小熊猫牵纸鸢',39:'收笛牵纸鸢',47:'执彩丝梭牵纸鸢'};
  actions.label=(index,pose)=>pose==='kite'&&kiteVerbs[index]||actions[index]?.verb||'';
  window.PrincessPropActions=Object.freeze(actions);
})();
