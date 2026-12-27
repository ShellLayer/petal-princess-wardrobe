/* The new designs append to the persisted numeric wardrobe IDs. */
(() => {
  'use strict';
  const previous=window.PrincessData;
  const catalogue={
    dress:[
      ['东周·凤鸟绣衣','东周','phoenix','preqin'],['东晋·水纹宽袖衫','东晋','ripples','weijin'],
      ['五代·折枝花间裙','五代','sprays','suitang'],['金·团花雁纹袍','金','geese','songyuan']
    ],
    shoes:[
      ['凤羽绣履','凤鸟纹','featherShoe'],['水纹交带鞋','水纹','crossTies'],
      ['折枝花布履','折枝花','sprigToe'],['雁纹软口靴','织锦','gooseBoot']
    ],
    hair:[
      ['侧绾花卷髻','盘髻'],['双穗垂辫','编发'],['半月环髻','环髻'],
      ['盘辫双丫髻','编发'],['垂柳长辫','编发'],['叠螺小髻','盘髻']
    ],
    makeup:[
      ['竹叶点额','花钿','bambooMark'],['山茶双颊','花贴','camelliaCheeks'],
      ['流云眉心','花钿','cloudMark'],['小鱼颊印','童趣','fishCheek']
    ],
    headwear:[
      ['玉兰花簪','花簪','magnoliaBells'],['柳枝银梳','银梳','willowComb'],
      ['山茶绢花冠','绢花','camelliaCrown'],['燕尾垂珠钗','珠钗','swallowPin']
    ],
    mask:[
      ['青竹叶面罩','游园','bambooMask'],['芙蓉花瓣面罩','游园','hibiscusMask'],
      ['小狸花面罩','童趣','tabbyMask'],['云雷纹面罩','云纹','thunderMask']
    ],
    wings:[
      ['水波双尾帛','披帛','rippleRibbon'],['山茶瓣云肩','云肩','camelliaCollar'],
      ['松针小披风','披风','pineCape'],['垂柳织带','织锦','willowStole']
    ],
    accessory:[
      ['双鹤菱花扇','绣扇','cranesFan'],['青釉小提壶','青瓷','celadonPot'],
      ['莲蓬采菱篮','竹编','lotusBasket'],['月牙纸灯','纸灯','crescentLamp']
    ]
  };
  const cards=['#f5e5de','#e3ede7','#f5e7d9','#e9e4f2','#f1e6ec','#e9eada'];
  const collections={}, indices={};
  for(const [kind,rows] of Object.entries(catalogue)){
    const items=rows.map(([name,era,design,group],i)=>({
      name,era,design,group:group||'ancient',color:cards[i],edition:'v4.11',
      ...(design==='gooseBoot'?{boot:true}:{}),...(design==='cranesFan'?{grip:'fan'}:{})
    }));
    indices[kind]=items.map((_,i)=>previous[kind].length+i);
    collections[kind]=[...previous[kind],...items];
  }
  const seasonal=[
    ['翠鸟团扇','绢扇'],['小橘灯','花灯'],['草莓小花篮','竹编'],
    ['梅花绢扇','绢扇'],['青莲花灯','花灯'],['秋梨竹篮','竹编']
  ];
  const seasonalIds=seasonal.map(([name,era],i)=>{
    const id=collections.accessory.length;
    collections.accessory.push({name,era,group:'ancient',edition:'v4.21',color:cards[i]});
    return id;
  });
  function orderedIndices(kind,group){
    const old=previous.orderedIndices(kind,group),added=indices[kind];
    if(!added)return old;
    if(kind==='dress'&&group)return [...old,...added.filter(i=>collections.dress[i].group===group)];
    if(kind==='accessory')return [0,...seasonalIds,...added,...old.filter(i=>i!==0)];
    if(['headwear','mask','wings','makeup'].includes(kind))return [0,...added,...old.filter(i=>i!==0)];
    return [...added,...old];
  }
  const ivory='#fff1d4',gold='#c7a05f',brass='#977144',moss='#698d70',tea='#ba7175',silk='#e3a8a6',outline='#8d7462';
  const path=(d,fill,line=outline,width=1)=>`<path d="${d}" fill="${fill}" stroke="${line}" stroke-width="${width}"/>`;
  const line=(d,color=brass,width=1.3)=>path(d,'none',color,width);
  const oval=(x,y,rx,ry,fill,stroke='none',sw=.8)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
  const at=(drawing,x,y,k=1,angle=0)=>`<g transform="translate(${x} ${y}) rotate(${angle}) scale(${k})">${drawing}</g>`;
  const radial=(art,n)=>Array.from({length:n},(_,i)=>`<g transform="rotate(${360*i/n})">${art}</g>`).join('');
  const bead=(x,y,r)=>oval(x,y,r,r,ivory,gold,.7)+oval(x-r*.24,y-r*.27,r*.25,r*.25,'#fff9e9');
  const gradient=(id,dark,base,light)=>`<defs><linearGradient id="${id}" x1="0" y1=".12" x2="1" y2=".82"><stop stop-color="${dark}"/><stop offset=".24" stop-color="${light}"/><stop offset=".52" stop-color="${base}"/><stop offset=".75" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>`;
  const svg=(body,thumb,box)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${thumb?box:'0 0 362 724'}" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const leaf=path('M0 0Q-14-3-13-17Q-1-15 0 0Z','#97ae85','#638773',.8)+line('M-1-2-11-15','#e2d6ac',.9);
  const willow=path('M0 0C-8-4-7-16-2-26Q4-12 0 0Z','#88a77f','#688577',.7)+line('M0-2-2-22','#e1dbaa',.8);
  const outerPetal=path('M0 0C-9-1-16-10-11-14c3-2 5-1 7-1 2-5 9-5 11-1C11-9 6-2 0 0Z','#d48687','#a95f70',.7);
  const innerPetal=path('M0 0q-11-5-8-10 3-2 7 0 4-5 7-2Q10-6 0 0Z','#edb7a6','#bd7e7b',.55);
  const camellia=radial(outerPetal,6)+radial(at(innerPetal,0,0,.9,27),5)
    +[[-1,-1],[2,0],[0,2]].map(([x,y])=>oval(x,y,1.6,1.6,'#f9d68a')).join('');
  const petals=radial(path('M0 0Q-9-7-1-16Q9-7 0 0Z','#e4abc0','#9e798f',.8),5)+bead(0,0,2.4);
  const bird=path('M-16-4Q-6-2 0-9q-2 7 3 8 4-6 9-2l5 1-5 2q-1 7-11 7l-10 6 4-7-8 2 7-6Z','#698798','#5d7485',.8)+line('M-4 2q4 4 10-2',ivory,1)+oval(9,-2,1,1,'#414c54');
  const crane=path('M-18-4Q-6-1 0-14q-2 9 3 12 5 1 7-6 1-5 5-4l5 2-6 1Q11 7-1 6l-14 4 6-6Z','#e5dbc4','#8b775d',.8)+line('M-14-3q8 6 14-5',brass,.9)+oval(14,-11,1.6,1,'#b75d57');
  const magnolia=path('M0 0q-15-5-13-19 7 2 12 12-2-15 4-22 7 9 2 22 7-10 14-12Q16-4 0 0Z','#fae5c8','#ac8b7e',.9)+line('M0-1-11-16m13 15 1-22m1 20 11-13','#d2aba2',1);
  const feather=path('M-5 17Q-8 2 8-8l5-2Q14 9-5 17Z','#91aba1','#688478',1)
    +line('M-6 20 9-5m-12 17 1-6m4 2 6-2m-2-2V0','#f2ddb0',1.1);
  const bell=(x,y)=>at(line('M0-7v6',brass,1)+path('M-5 2q0-7 5-7 5 0 5 7l2 4H-7Z','#e5c281',brass,.8)+bead(0,7,1.7),x,y);
  const thread=(x,y,len)=>at(line('M0 0v'+len,gold,1.2)+bead(0,len*.46,2)+bead(0,len,3),x,y);
  const shoeStitches={...previous.shoeStitches,
    featherShoe:at(feather,0,12,.72,24)+line('M-8 22q6 3 14 0','#f5ddb0'),
    crossTies:line('m-10-1 18 13m1-14L-9 12','#87aaa0',3)+line('M-9 17q5-4 10 0t9-1m-17 5q6-3 10 0',ivory,1.25),
    sprigToe:line('M-8 19q6-10 17-11',moss,1.3)+at(leaf,-2,15,.34,-37)+at(camellia,5,11,.41),
    gooseBoot:path('M-11-38q10 6 22-1l-1 8q-10 5-20 0Z','#b2aaa0',brass,.8)+at(crane,1,-17,.57,-12)+line('m-8 7 9 4 9-4',gold,1.4)
  };
  const makeupArt={
    bambooMark:at(willow,181,123,.48,25)+at(willow,179,124,.31,-39),
    camelliaCheeks:at(camellia,135,179,.36,-12)+at(camellia,226,179,.34,15),
    cloudMark:line('M171 121q2-4 6-3-2-5 4-6 6 0 5 4c5-1 6 4 2 5m-13 3q7 3 11-1',tea,1.6)+bead(180,118,1.4),
    fishCheek:at(path('M-8 0q7-9 14-1l5-4v10L6 2Q-2 9-8 0Z','#d89986','#af796f',.8)+oval(-4,-1,1,1,'#665c53')+line('M0-2q3 3 0 5',ivory,.8),134,179,.74,-14)+oval(224,180,3.4,1.5,'#e0aca4')
  };
  const headArt={
    magnoliaBells:[line('M205 102 244 72m-21 16 20 2',gold,2.8)+at(leaf,228,88,.66,-42)+at(magnolia,234,80,.80,17)
      +line('M239 82q4 9 1 18m4-21q8 6 8 14',gold)+bell(240,103)+bell(252,96),'198 48 66 73'],
    willowComb:[at(path('M-29 4Q-20-22 4-21q17 0 29 15l-2 9Q1-8-28 7Z','#c2cbc2','#819184')
      +Array.from({length:10},(_,i)=>line('M'+(-23+i*5)+' 2v11','#989e8e',1.8)).join('')
      +line('M-24 1q20-23 49-8','#6e8f75',1.2)+[-12,0,12].map((x,i)=>at(willow,x,-6-i%2*5,.38,i*12-58)).join(''),182,79,1.08,-8),'141 49 85 55'],
    camelliaCrown:[line('M111 99q62-61 136-2','#b89565',3)
      +[[131,87,-37],[153,80,-57],[204,79,53],[225,87,62]].map(([x,y,a])=>at(leaf,x,y,.78,a)).join('')
      +[[124,93,.48],[148,80,.65],[180,73,.84],[211,80,.67],[234,91,.50]].map(args=>at(camellia,...args)).join(''),'103 52 153 59'],
    swallowPin:[line('M113 85l44 19m-43-16 35 20',gold,2.4)+at(bird,128,79,.91,9)+thread(114,88,22)+thread(121,88,32),'104 62 59 65']
  };
  const maskArt={
    bambooMask:['M109 150q4-26 25-33l-1 12q19 1 31 12l16 4q8 1 20-9 17-8 28-7l-1-12q21 8 25 33l-13 25q-13 10-30 3l-29-8-31 9q-17 6-27-4Z','#9eba9e',
      line('m116 146 13-20m-8 23 19-11m104 8-14-20m8 24-18-12','#567f68',1.3)+at(willow,181,161,.53,26)],
    hibiscusMask:['M108 146q3-17 21-15 5-14 19-8 15-9 23 9l10 12 9-12q10-19 23-9 17-6 20 8 17-2 22 15l-10 23q-8 19-28 11l-36-9-36 9q-19 8-28-10Z','#d9a0b2',
      at(petals,180,153,.60)+line('m121 144 9-8m18-5 6 5m83 8-8-8m-17-4-7 5',ivory,1.1)],
    tabbyMask:['M110 145l-3-35q14-2 32 19 26-7 42 11 17-18 43-11 18-21 30-19l-4 35q6 21-12 32-15 10-35-2l-22-6-24 7q-21 9-33-1-15-12-14-30Z','#d4ad84',
      path('m112 117 6 15 13-4Zm137 0-6 15-13-4Z','#e5b7ae','#a98475',.7)
      +line('m163 135 9 11m8-12 1 11m15-10-8 11m-72 19 15 3m-13 2 13 2m111-7-15 3m13 2-13 2','#907568',2)
      +path('M176 163q5-3 10 0l-5 4Z','#ad7973','#916660',.65)],
    thunderMask:['M109 141l17-12 29 2 25 13 26-13 29-2 16 12-8 31-24 9-39-13-38 13-24-9Z','#98a3bc',
      line('M117 146l11-10h12v5h-8m109 5-11-10h-12v5h8m-59 3 9 5 6-5 6 5 9-5m-75 24 14 6 13-5m87-1-13 6-13-5','#e3c48d',1.9)]
  };
  function mask(drawing){
    const [d,fill,details]=drawing;
    return '<defs><mask id="silk-eye-openings" maskUnits="userSpaceOnUse" x="93" y="103" width="174" height="84"><rect x="93" y="103" width="174" height="84" fill="white"/><ellipse cx="151" cy="156" rx="20" ry="10" fill="black"/><ellipse cx="208" cy="156" rx="20" ry="10" fill="black"/></mask></defs><g mask="url(#silk-eye-openings)">'+path(d,fill,outline)+details+'</g>';
  }
  const softCloth=(id,d,dark,base,light)=>gradient(id,dark,base,light)+path(d,'url(#'+id+')',dark,1.1);
  const wave=line('M-15 0q5-6 11-1t13 0l7-3m-24 8q6-4 11 0t10-1','#e9e4ba',1.55);
  const pine=path('M-12 5q11-5 20-16', 'none','#776a52',1.2)
    +line('M-7 2-18-1m12 2-10-8m12 6-3-10m6 8-2-12m6 9 1-10m-8 15 11-2m-8-2 13-3m-8-2 9-5','#789a82',1.4);
  const collars={
    rippleRibbon:[
      softCloth('river-silk','M132 241C92 260 104 329 74 370s-40 89-32 161l23-12c-10-50 3-95 28-127s12-104 48-132Zm96 1c47 27 28 86 61 130s43 95 25 163l-20-14c10-67 7-88-20-132s-17-96-51-129Z','#6d99a1','#90b6bb','#d0dfce')
      +[[51,482,72],[51,505,72],[305,482,95],[304,506,95]].map(([x,y,a])=>at(wave,x,y,.60,a)).join(''),
      line('M131 244q45 53 101 1','#a9c9c7',8)+at(wave,182,268,.79),'30 226 299 324'
    ],
    camelliaCollar:['',softCloth('tea-petal-cloth','M129 232q51 45 102 0 27 20 32 47-17 8-31 0-1 17-18 18l-11-8q-4 16-22 22-15-6-22-22l-11 8q-18-2-19-19-16 10-30 1 4-26 30-47Z','#ad7280','#d9a3a2','#f2cdba')
      +line('M132 245q5 22 22 39m-7-32 17 19m46-25-15 28m31-28-13 38m-36-16 3 30',ivory,1.35)+at(camellia,181,261,.66),'90 222 181 96'],
    pineCape:[softCloth('forest-mantle','M127 242q-32 48-40 118l-32 172q111 44 253 0l-26-172q-12-68-50-118Z','#627e7f','#a0b7a6','#c8d2bb')
      +line('M60 524q116 43 243 0','#d9c693',4)
      +[[80,494,-33],[98,513,-19],[271,512,22],[287,492,28]].map(([x,y,a])=>at(pine,x,y,1.13,a)).join(''),
      line('M130 242q50 40 99 0','#d6c190',6)+at(pine,182,261,.83,-22),'44 229 274 334'],
    willowStole:['',softCloth('willow-tapes','M126 238l15-8 31 34-14 195-17-9 14-180Zm108 0-15-8-30 34 14 195 17-9-14-180Z','#7d9782','#aec1a5','#d8d4ac')
      +[0,1,2,3].map(i=>at(willow,157-i*2,299+i*39,.66,33)+at(willow,202+i*3,299+i*39,.66,-35)).join('')
      +thread(151,449,10)+thread(211,449,10),'114 223 131 251']
  };
  const handle=line('M0 6V-63','#9d7453',4)+line('M-.7 3v-61','#dcc299',1);
  const fan=handle+gradient('crane-fan','#e4cfaa','#f6ebd3','#fff8e0')
    +path('M0-64q-9 0-14-5-13 0-15-10-13-5-9-16-5-12 8-20 1-12 16-13 6-8 14-6 9-2 15 6 13 0 16 13 11 7 7 18 4 12-9 18-2 10-15 10-5 6-14 5Z','url(#crane-fan)','#a8885b',1.8)
    +at(crane,-6,-103,.87,-11)+at(crane,11,-92,.65,13)+at(wave,-10,-83,.55)+line('m-4-62 8 0',gold,2);
  const pot=line('M-20 40q-4-38 20-40 21 0 21 39','#75938f',3.7)
    +gradient('glazed-pot','#669b91','#92bcb0','#deead2')
    +path('M-19 44q-11 0-16-12l-6-7-4 2q5 8 6 21 1 11 17 16 4 16 25 16 23 0 24-19 19-5 16-20-1-8-10-8-8 1-10 10l-4-5-32-1Z','url(#glazed-pot)','#658d80',1.5)
    +path('M24 50q5-16 11-12 7 5-8 16Z','#f6eed7','#71968a',1.1)
    +oval(-1,42,20,5,'#a8c4b3','#779e90')+oval(-1,35,4,4,'#88ac9d','#739786')+line('M-18 52q-5 12 4 18m-2 4q18 8 32-2','#d5e4d2',1.5);
  const pod=path('M-12-2q11-7 25-1l-7 10q-4 5-11 0Z','#90a77b','#738a64')+oval(0,-3,13,4.5,'#bdc394','#879972')
    +[-7,0,6].map(x=>oval(x,-3,1.6,1.1,'#758966')).join('');
  const basket=line('M-29 44Q-23 2 0 0q25 4 31 44','#a98254',3.8)
    +at(pod,-13,35,1,-19)+at(pod,4,27,.9,14)+at(leaf,19,44,.85,48)+line('M-12 36v14m16-21-6 18',moss,2)
    +path('M-34 45q33-11 68 0l-7 31q-25 15-52 0Z','#d5af79','#9f7c52',1.6)
    +[-21,-12,-3,6,15,24].map(x=>line('M'+x+' 46l6 29','#a7875c',1.2)).join('')
    +line('M-29 51q26 11 59 0m-56 8q25 10 54 0m-52 9q25 10 50 0','#f7d99c',2.3);
  const lamp=line('M0-2-8 31m9-32 10 32',brass,1.35)+gradient('lantern-glow','#d59a58','#f1c880','#ffe3a7')
    +path('M7 29q-25 12-20 35 7 28 39 21-27 23-50 1-24-29 3-54 11-9 28-3Z','url(#lantern-glow)','#ab835a',1.5)
    +line('M-5 31q-26 27-6 53m-3-51q-29 27-10 47','#e0ae6e',1.25)+at(petals,-16,68,.44)
    +thread(-2,91,9)+line('M-2 101l-3 10m3-10v11m0-11 3 10',tea,1.2);
  const props={
    cranesFan:[fan,'263 257 94 157'],celadonPot:[pot,'259 392 100 99'],
    lotusBasket:[basket,'267 391 89 108'],crescentLamp:[lamp,'262 391 83 131']
  };
  function renderLayer(kind,index,thumb=false,phase){
    if(!indices[kind]?.includes(index))return previous.renderLayer(kind,index,thumb,phase);
    const design=collections[kind][index].design;
    if(kind==='makeup')return svg(makeupArt[design],thumb,'108 106 146 112');
    if(kind==='mask')return svg(mask(maskArt[design]),thumb,'101 104 160 83');
    if(kind==='headwear')return svg(headArt[design][0],thumb,headArt[design][1]);
    if(kind==='wings'){
      const [back,front,box]=collars[design];
      return svg(phase==='back'?back:phase==='front'?front:back+front,thumb,box);
    }
    if(kind==='accessory')return svg(at(props[design][0],310,400),thumb,props[design][1]);
    return '';
  }
  window.PrincessData=Object.freeze({...previous,...collections,orderedIndices,renderLayer,shoeStitches});
})();
