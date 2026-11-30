/* Textile and garden designs. New entries append to the saved numeric IDs. */
(() => {
  'use strict';
  const previous = window.PrincessData;
  const rose = '#cc8397', ivory = '#fff0d7', gold = '#c8a05f', jade = '#82aaa1', ink = '#846e62';
  const cardColors = ['#f8e9e3', '#e8efe5', '#eee8f4', '#faf0dc', '#e6eff3', '#f2e8df'];
  function item(name, era, design, extra = {}) { return {name, era, design, group: 'ancient', ...extra}; }
  function dress(name, era, group) { return item(era + '·' + name, era, '', {group}); }
  const additions = {
    dress: [
      dress('菱纹直裾', '西汉', 'qinhan'), dress('秋锦袴褶', '北朝', 'northsouth'),
      dress('柿花半臂间裙', '初唐', 'suitang'), dress('蜂荷花罗衫', '元初', 'songyuan'),
      dress('翠鸟长比甲', '明', 'mingqing')
    ],
    shoes: [
      item('海棠盘花履', '绣履', 'blossom'), item('青篾交带履', '编织', 'woven'),
      item('柿蒂云头履', '唐风', 'cloudToe'), item('菱格窄筒靴', '北朝风', 'diamond', {boot: true}),
      item('双鱼贴绣履', '吉纹', 'fish'), item('秋叶翻边靴', '织锦', 'leafBoot', {boot: true})
    ],
    hair: [
      item('双螺盘髻', '唐风'), item('斜折小髻', '唐风'), item('对环双鬟', '古风'),
      item('侧绾编辫', '古风'), item('花苞低双髻', '童趣'), item('垂云偏髻', '唐风')
    ],
    makeup: [
      item('海棠点额', '花钿', 'petalDot'), item('米珠双靥', '淡妆', 'pearls'),
      item('小蝶颊贴', '童趣', 'butterfly'), item('莲子花心', '花钿', 'lotusSeed'),
      item('桂蕊淡颊', '淡妆', 'osmanthus'), item('燕尾花钿', '花钿', 'swallow')
    ],
    headwear: [
      item('钿花月牙梳', '敦煌灵感', 'comb'), item('海棠绢花簪', '绢花', 'sprig'),
      item('双蝶金钗', '蝶纹', 'paired'), item('银叶坠珠步摇', '珠饰', 'pendant'),
      item('菱锦编发带', '织锦', 'band'), item('葫芦双绳结', '吉纹', 'knots')
    ],
    mask: [
      item('海棠花窗面罩', '游园', 'window'), item('鱼鳞绫面罩', '童趣', 'scales'),
      item('折扇纹面罩', '游园', 'pleats'), item('绒兔游园面罩', '童趣', 'rabbit'),
      item('小燕剪影面罩', '童趣', 'swallow'), item('菱格织锦面罩', '织锦', 'woven')
    ],
    wings: [
      item('海棠双绦披帛', '绢帛', 'streamers'), item('扇褶四合云肩', '云肩', 'fanCollar'),
      item('荷叶斜披', '荷纹', 'leafWrap'), item('银杏秋斗篷', '童趣', 'cape'),
      item('蝶翅短围肩', '蝶纹', 'butterfly'), item('双鱼锦绣霞帔', '明风', 'stole')
    ],
    accessory: [
      item('海棠花鸟团扇', '绣扇', 'fan'), item('菱花小铜镜', '铜镜', 'mirror'),
      item('绣葫芦香包', '吉纹', 'pouch'), item('采茧小丝篮', '织作', 'basket'),
      item('红鱼纱灯', '节令', 'lantern'), item('彩丝小梭', '织作', 'shuttle')
    ],
    scene: [
      item('海棠花窗', '园林', '', {focusY: .53}), item('秋日织锦坊', '织作', '', {focusY: .52})
    ]
  };
  const collections = {}, newIndices = {};
  for (const [kind, entries] of Object.entries(additions)) {
    collections[kind] = previous[kind].concat(entries.map((entry, i) => ({...entry, color: cardColors[i % cardColors.length]})));
    newIndices[kind] = entries.map((_, i) => previous[kind].length + i);
  }
  function orderedIndices(kind, group) {
    const older = previous.orderedIndices(kind, group);
    const newer = newIndices[kind];
    if (group && kind === 'dress') return older.concat(newer.filter(i => collections.dress[i].group === group));
    if (older[0] === 0 && kind !== 'dress') return [0, ...newer, ...older.slice(1)];
    return [...newer, ...older];
  }

  const place = (art, x, y, scale = 1, angle = 0) =>
    `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${art}</g>`;
  const stroke = (d, color = ink, width = 1.4) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
  const shape = (d, fill, line = ink, width = 1) => `<path d="${d}" fill="${fill}" stroke="${line}" stroke-width="${width}"/>`;
  const bead = (x, y, r = 2, fill = ivory) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${gold}" stroke-width=".7"/>`;
  const petal = shape('M0 1C-5-1-10-8-8-13c1-3 5-3 7-1 3-4 7-3 8 1 2 5-2 11-7 14Z','#edb4b6','#bd858b',.7)
    + stroke('M0-1q-4-6-5-9m5 9q1-6 4-10','#f8ddd2',.9) + stroke('m0 0-1-6','#ce949a',.8);
  const flower = Array.from({length:5}, (_,i) => `<g transform="rotate(${i*72})">${petal}</g>`).join('')
    + bead(0,0,2.7,'#cd9b55') + [[-2,-1],[1,-2],[2,1],[-1,2]].map(([x,y]) => bead(x,y,.72,'#ffe5a5')).join('');
  const leaf = shape('M0 0Q-11-6-7-18Q5-12 0 0Z', jade, '#658a79') + stroke('M0 0-6-15', '#d6dfb4', .8);
  const butterfly = shape('M0 0C-17-19-27-9-17 0q-15 12-1 15 11 0 18-12 8 14 18 12 13-5-1-15 10-15-1-13Q6-10 0 0Z','#a6bfca','#8c8794')
    + stroke('M-19-8-3 2l-13 9m35-19L3 2l13 9M0-3v10',ivory,1.5) + bead(0,1,2.2);
  const fish = shape('M-14 0Q-5-12 8-4l9-6-2 10 2 9-9-6Q-4 12-14 0Z','#dc947c','#ad7067')
    + stroke('M-4-5q4 5 0 10m4-10q4 5 0 9',ivory,1) + bead(-8,-1,1.3,'#594e4b');
  const bird = shape('M-12 3q8 1 10-7 4-6 9-1l7 2-7 2q-4 13-14 10l-8 4 5-8Z','#759b9a','#657c7a')
    + stroke('M-5 4q4 6 9-2','#e8d49d',1.3) + bead(4,-3,1,'#4d5755');
  const gourd = shape('M0-13c-9-4-12 5-6 9-18 12-3 25 8 19 9-5 7-14 1-19 7-5 4-12-3-9Z','#e8b76e','#ad805e')
    + stroke('M-1-13q-2-7 4-8m-8 19 10 1', '#8c9674', 2);
  const cord = (x,y,length) => place(stroke(`M0 0v${length}`,gold,1.4) + bead(0,length-4) + bead(0,length,2.7)
    + stroke(`M0 ${length+2}l-3 10m3-10v11m0-11 3 10`,rose,1.2), x, y);
  const svg = (art, thumb, box) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${thumb ? box : '0 0 362 724'}" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${art}</svg>`;

  const shoeStitches = {
    blossom: place(flower,1,14,.55) + place(leaf,1,14,.45,60),
    woven: stroke('M-9 1 10 12M9 0-8 13m0-8 16 9m-1-10L-6 16','#f6d79d',2.5),
    cloudToe: shape('M2 19q4-8 12-9 10-1 8-11 11 10 0 19-9 7-20 1Z','#dda78e','#9a706a')
      + stroke('M5 18q12-1 17-9',ivory),
    diamond: shape('M-6-19 1-27l7 8-7 8Z','#eac482') + stroke('m-6-5 7-8 7 8M-10-31h20',ivory),
    fish: place(fish,0,15,.56,-14) + stroke('M-8 21q5-3 9 0t9-1',ivory,1),
    leafBoot: shape('M-11-37q10 7 22-2l-1 11q-11 5-21-2Z','#d8b580') + place(leaf,3,-7,.72,-17)
  };

  const headArt = {
    comb: place(shape('M-32 0q32-43 64 0l-4 8q-28-10-56 0Z','#dec38d','#aa864f')
      + Array.from({length:11},(_,i) => stroke(`M${-25+i*5} 4v12`,gold,2)).join('')
      + place(flower,0,-8,.58) + place(leaf,-10,-4,.55,-45) + place(leaf,11,-4,.55,65),181,80),
    sprig: stroke('m211 101 37-35m-20 19 17 4','#bb9460',3) + place(leaf,231,84,.8,75)
      + place(flower,238,73,.85) + place(flower,221,88,.55) + cord(246,81,20),
    paired: place(butterfly,121,91,.8,-20) + place(butterfly,239,91,.8,20)
      + stroke('m124 94 20 9m93-9-20 9',gold,2.8),
    pendant: stroke('m202 98 43-23',gold,2.8) + place(leaf,224,86,1,10) + place(leaf,232,83,.85,70)
      + cord(239,80,39) + cord(245,79,32) + bead(228,85,4),
    band: shape('M102 111q78-84 157 0l-4 9q-76-78-149-1Z','#a67283','#895b72')
      + stroke('M108 108q74-72 144 0','#eecb99',2) + place(butterfly,179,82,.52),
    knots: [113,246].map((x,i) => place(stroke('M0 0q-13-10-11-2T0 2q14-10 12-2T0 2m0-2 2 16',rose,2.5)
      + place(gourd,2,19,.53), x,91,1,i?15:-15)).join('')
  };
  const headBox = {
    comb:'140 49 83 55', sprig:'197 50 62 69', paired:'98 61 166 60',
    pendant:'191 51 68 93', band:'94 58 176 74', knots:'89 74 181 60'
  };

  const maskDesign = {
    window: ['M112 149q2-17 23-14 8-12 22-4l23 12 22-12q15-8 25 4 19-3 23 14l-10 25q-6 10-23 7l-37-7-37 7q-16 4-21-7Z','#d8a0a4',
      place(flower,180,153,.6)+stroke('m121 150 9-8m102 0 10 8',ivory,2)],
    scales: ['M110 142q33-17 70 4 38-22 69-4l-9 30q-32 17-59-3-25 20-59 5Z','#89b6b9',
      [130,145,160,190,205,220].map(x=>stroke(`M${x} 166q5 8 10 0m-9 5q5 8 10 0`,ivory)).join('')],
    pleats: ['M110 146l9-14 23 2 12-9 26 17 24-17 14 9 23-2 11 14-15 29-58-7-56 9Z','#dbb37c',
      [118,133,146,161,198,214,228,243].map((x,i)=>stroke(`M180 169 ${x} ${i%2?138:145}`,ivory,1)).join('')],
    rabbit: ['M114 148q-13-48-3-53 12-5 22 39l12-1q6-3 21 4l15 7 16-7q15-7 28-4l6 1q10-45 22-40 10 5-4 54l-8 27q-13 11-29 3l-31-7-33 7q-20 8-28-3Z','#e5d3cc',
      stroke('M114 110l10 24m124-24-9 24','#d99ca4',4)+bead(181,163,3,rose)],
    swallow: ['M108 121q35 22 58 18l15 8 15-8q25 2 58-18l-10 31 7-3q-7 27-26 32l-44-12-45 12q-17-6-27-32l8 3Z','#97acbf',
      stroke('m115 134 30 15m101-15-30 15',ivory,2)+place(bird,180,155,.61)],
    woven: ['M111 142q36-18 69 4 35-22 70-4l-8 28-22 11-40-12-40 12-21-11Z','#b698b6',
      [124,143,163,186,205,225].map(x=>shape(`M${x} 143l5-4 5 4-5 4Z`,'#f5d79c','#c69d75',.5)).join('')]
  };
  function maskArt(design) {
    const [outline,fill,trim] = maskDesign[design];
    const id = 'garden-eye-holes';
    return `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="90" y="82" width="186" height="111"><rect x="90" y="82" width="186" height="111" fill="white"/><ellipse cx="151" cy="156" rx="20" ry="10" fill="black"/><ellipse cx="208" cy="156" rx="20" ry="10" fill="black"/></mask></defs><g mask="url(#${id})">${shape(outline,fill)}${trim}</g>`;
  }

  // Watercolour folds and interrupted embroidery keep the larger textiles legible when enlarged.
  function silkPanel(path, id, dark, base, light) {
    const gradient = `<defs><linearGradient id="cloth-${id}" x1="0" y1=".3" x2="1" y2=".6"><stop stop-color="${dark}"/><stop offset=".19" stop-color="${light}"/><stop offset=".38" stop-color="${base}"/><stop offset=".52" stop-color="${light}"/><stop offset=".8" stop-color="${base}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>`;
    return gradient + shape(path, 'url(#cloth-' + id + ')', dark, .9);
  }
  const stitch = (d, colour) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="1.4" stroke-dasharray="2 2.4"/>`;
  const ribbons = silkPanel('M135 241C87 266 82 343 53 383S33 498 56 562l18-10c-16-65-8-101 11-148s16-114 55-143m86-20c48 25 53 103 82 143s22 114-2 178l-17-10c15-65 8-101-11-148s-17-114-57-143','ribbons','#ac7889','#d9a5ae','#edc6ca')
    + stitch('M128 255Q95 296 77 355T44 455q-1 50 15 99m175-299q39 39 58 111t31 90q0 54-16 99','#f6dcc7')
    + [[55,525,13],[50,504,-5],[299,524,-8],[305,503,12]].map(([x,y,a])=>place(flower,x,y,.28,a)).join('');
  const collars = {
    streamers: [ribbons,stroke('M129 247q49 66 104 0','#cc939f',11) + place(flower,181,278,.65)],
    fanCollar: ['',silkPanel('M131 231q50 49 100 0l28 38q-27 19-44 12-12 20-34 24-21-4-34-24-18 7-43-12Z','fan','#8ca5a0','#b7c9bd','#d5d9b9')
      + [117,135,151,165,181,197,211,227,245].map(x=>stroke(`M181 254L${x} ${300-Math.abs(x-181)*.48}`,'#f5e3b9',1.5)).join('') + stitch('M112 268q22 14 36 8 14 18 33 23 17-4 32-23 19 6 37-9','#a68d62') + place(flower,181,266,.44)],
    leafWrap: ['',silkPanel('M116 239q69 34 119-7l13 21q-48 41-101 66l-19-12q49-24 76-48-45 20-86 4Z','leaf','#739486','#a1bfaa','#d5d9ba')
      + stroke('M134 306q55-25 100-63','#ece3c2',1.7) + [[155,298],[176,287],[198,273],[220,256]].map(([x,y])=>place(leaf,x,y,.46,68)).join('') + stitch('M119 259q44 13 71 1','#ece3c2')],
    cape: [silkPanel('M123 241q-33 57-51 136L52 529q28 43 128 46 97-3 129-46l-25-161q-20-76-53-127Z','gingko','#ad8459','#d5ac77','#e9cf9e')
      + stroke('M58 523q112 64 243 1','#f3ddab',5) + stitch('M60 517q119 65 241 1','#a77b54')
      + [[75,495],[285,495],[70,514],[291,514]].map(([x,y])=>place(leaf,x,y,.78,x<181?-30:30)).join(''),stroke('M126 242q52 46 107 0','#e8c48c',8) + place(leaf,181,266,.82,35)],
    butterfly: ['',silkPanel('M124 232q30 27 56 18 28 9 57-18 31 32 23 50-16 7-39-7-5 20-22 21l-19-21-19 21q-17-1-22-21-23 14-39 7-8-18 24-50Z','butterfly','#9988aa','#c0b2cd','#ded2d9')
      + stroke('M111 271q39-1 64-16m10 0q33 16 65 16',ivory,1.5)+stitch('M107 278q17 4 32-7 7 15 18 18m46 0q9-4 18-18 15 12 32 7','#f2ddbc')+place(butterfly,180,258,.57)],
    stole: ['',silkPanel('M126 235l18-8 30 39-10 153-23-5 11-143Zm109 0-18-8-30 39 10 153 23-5-11-143Z','stole','#77939f','#aac4c9','#d4d9c2')
      + stitch('M132 234l26 35-11 139m82-174-26 35 11 139',ivory)
      + [0,1].map(i=>place(fish,157-i*4,305+i*68,.6,72)+place(fish,204+i*4,305+i*68,.6,-72)).join('')
      + stroke('m145 403 17 3m35 0 19-3',gold,2)+cord(151,414,10)+cord(208,414,10)]
  };
  const fanRim = 'M1-135c-24 0-39 18-38 41 0 21 17 36 38 37 22-1 37-17 37-38 0-24-17-40-37-40Z';
  const silkFan = '<defs><linearGradient id="garden-fan-silk" x2=".8" y2="1"><stop stop-color="#fffae7"/><stop offset=".56" stop-color="#f7e7c8"/><stop offset="1" stop-color="#e6d2ae"/></linearGradient></defs>'
    + stroke('M0 7 1-60','#946a47',4) + stroke('M-1 3 0-60','#ddba8b',1.1)
    + shape(fanRim,'url(#garden-fan-silk)','#987e5e',1.8)
    + '<ellipse cx="1" cy="-96" rx="34" ry="36" fill="none" stroke="#fff5db" stroke-width="1.8" stroke-dasharray="1.1 1.6"/>'
    + stroke('M-29-77q13-8 22-18 8-7 28-13m-26 12q-4-6-4-17m17 11q0-7 6-14','#928664',1.55)
    + [[-19,-84,.45,-48],[-14,-91,.44,54],[-5,-101,.36,-22],[9,-106,.43,58]].map(args => place(leaf,...args)).join('')
    + [[-19,-87,.52],[-9,-103,.49],[7,-108,.43],[15,-115,.29]].map(args => place(flower,...args)).join('')
    + place(bird,11,-85,.68,-7) + stroke('m12-82 7 3m-5-1 5 3','#8b8270',.8)
    + stroke('M-3-57h8m-8 2h8','#ceb485',1.3);
  const propDesign = {
    fan: [silkFan,'265 255 94 161'],
    mirror: [shape('M-3 8-5-52l-13-2-13-13 1-17-2-8 10-16 17-5 7-5 16 8 10 3 7 15-2 14 2 10-13 14-17 4 1 58Z','#d9bc87','#99825d',2)
      + '<ellipse cx="0" cy="-82" rx="24" ry="25" fill="#cad2c6" stroke="#f8e5b8" stroke-width="3"/>'
      + stroke('m-16-81 18-17m-11 19 13-13','#f6f2dc',2.5),'266 271 90 149'],
    pouch: [stroke('M0 1q-10 13-3 35m4-36q12 14 5 35',rose,2)
      + place(gourd,2,59,1.85)+place(flower,2,65,.57)+cord(4,88,12),'280 393 67 127'],
    basket: [stroke('M-26 47q-3-48 26-47 30 4 30 47','#a07b55',3)
      + shape('M-31 45q28-9 63 0l-8 29q-25 12-48-2Z','#d4ae7d')
      + [-17,-5,8,19].map(x=>stroke(`M${x} 47l6 23`,'#aa855d')).join('')
      + stroke('M-27 54q26 8 54 0m-52 9q22 7 46 0','#f7deb4',2)
      + [-15,0,14].map((x,i)=>`<ellipse cx="${x}" cy="${42-i%2*4}" rx="7" ry="10" transform="rotate(25 ${x} 40)" fill="#f5e6c8" stroke="#c8b89b"/>`).join(''),'273 394 76 94'],
    lantern: [stroke('M0 0-12 43m13-43 13 44','#ad8660',2)
      + place(fish,0,57,1.98) + stroke('M-11 44q-7 14 1 27m12-30q-6 16 2 31',ivory,1.4)
      + cord(-3,73,14),'273 393 83 118'],
    shuttle: [place(shape('M-10-48Q10-36 11 1L0 30Q-18 15-13-27Z','#b48360','#80634c',2)
      + shape('M-6-29q10 5 11 27l-6 15q-7-11-6-24Z','#f2dfc1')
      + stroke('m-7-12 13-4m-13 9 15-4m-14 9 14-4m-13 9 12-3',jade,3),0,0,1.1,27)
      + stroke('M7 18q20 16 1 34-9 7-2 15',rose,2),'275 343 77 135']
  };
  const makeupArt = {
    petalDot: place(flower,180,120,.40)+bead(180,129,1.2,rose),
    pearls: bead(169,191,1.9,'#ffebd4')+bead(191,191,1.9,'#ffebd4'),
    butterfly: place(butterfly,133,178,.39,-12)+place(butterfly,226,178,.27,16),
    lotusSeed: [0,-5,5].map((x,i)=>`<ellipse cx="${180+x}" cy="${i?119:116}" rx="1.9" ry="3.5" fill="${i?rose:gold}" transform="rotate(${x*4} ${180+x} 119)"/>`).join(''),
    osmanthus: [135,225].map(x=>place(flower,x,180,.31)+bead(x+5,177,1.3,'#dfae67')+bead(x-4,183,1,'#e8bd74')).join(''),
    swallow: place(bird,180,119,.50,-10)
  };
  function renderLayer(kind, index, thumb = false, phase) {
    if (!newIndices[kind]?.includes(index)) return previous.renderLayer(kind, index, thumb, phase);
    const {design} = collections[kind][index];
    switch (kind) {
      case 'headwear': return svg(headArt[design], thumb, headBox[design]);
      case 'mask': return svg(maskArt(design), thumb, '98 88 166 104');
      case 'makeup': return svg(makeupArt[design], thumb, '108 106 146 112');
      case 'accessory': {
        const [drawing, box] = propDesign[design];
        return svg(place(drawing,310,400), thumb, box);
      }
      case 'wings': {
        const [back, front] = collars[design];
        return svg(phase === 'back' ? back : phase === 'front' ? front : back + front, thumb,
          design === 'cape' || design === 'streamers' ? '24 218 314 375' : design === 'stole' ? '110 218 142 225' : '91 214 182 112');
      }
      default: return '';
    }
  }
  const invitations = previous.invitations.concat([
    {name:'花窗寻春', detail:'拿上花鸟团扇，去海棠花窗找一只绣在扇上的小鸟。', scene:12,
      look:{...previous.defaultLook, dress:51, shoes:36, hair:30, headwear:42, mask:0, wings:0, accessory:42, makeup:16, scene:12}},
    {name:'秋日织锦', detail:'带着彩丝小梭，去看看织机上的菱形花纹。', scene:13,
      look:{...previous.defaultLook, dress:49, shoes:39, hair:33, headwear:46, mask:0, wings:0, accessory:47, makeup:0, scene:13}}
  ]);
  window.PrincessData = Object.freeze({...previous, ...collections, orderedIndices, invitations, renderLayer, shoeStitches});
})();
