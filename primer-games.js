/* Tangible quantities, illustrated characters and a three-page read-aloud book. */
(() => {
  'use strict';
  const {art,words,parts,numbers,shapes,pages,voice:recordings}=window.PrincessPrimer;
  const garden=window.PrincessPlaybook.art;
  const wordIds=Object.keys(words), wordDecks=new Map();
  const pondY=74;
  const leafBeds=[
    [[73,0]],[[62,-4],[82,4]],[[62,-5],[82,-5],[72,6]],
    [[62,-6],[82,-6],[62,6],[82,6]],[[57,-5],[73,-7],[88,-4],[64,6],[81,7]]
  ];
  // Horizontal positions use field width. Depth stays in the mat's local proportions on wide and tall fields.
  const rabbitTables=[[[73,1]],[[62,-2],[83,2]],[[60,-3],[85,-3],[72,5.2]]];
  const matY=81;
  const cardPlaces=[[61,36],[83,36],[61,70],[83,70]];
  const sizeNames={small:'小',middle:'中',big:'大'};
  const piece=(id,x,y,size,lift=0)=>({id,x,y,size,lift});

  function wordTurns(kind,shuffle){
    const deck=wordDecks.get(kind)||[],batch=deck.splice(0,4);
    if(batch.length<4){
      // A round can straddle two decks. Keep its four words distinct.
      const fresh=shuffle(wordIds);
      const draws=fresh.filter(id=>!batch.includes(id)).slice(0,4-batch.length);
      wordDecks.set(kind,fresh.filter(id=>!draws.includes(id)));
      batch.push(...draws);
    }
    return batch.map((word,i)=>{
      const others=shuffle(wordIds.filter(key=>key!==word&&
        (kind!=='clues'||!words[word].line.includes(words[key].glyph))));
      return {word,choices:shuffle([word,...others.slice(0,i<2?1:2)])};
    });
  }
  function createRound(kind,shuffle) {
    if(kind==='origins')return window.PrincessOrigins.createRound(shuffle);
    let turns;
    if(kind==='leaves'){
      turns=[1,2,3,4,5].map(n=>{
        const others=shuffle([1,2,3,4,5].filter(v=>v!==n&&v<=Math.max(3,n)));
        return {n,choices:shuffle([n,...others.slice(0,n<=2?1:2)])};
      });
    }else if(kind==='rabbits')turns=[1,2,3].map(n=>({n}));
    else if(kind==='windows'){
      const ids=Object.keys(shapes);
      turns=shuffle(ids).map((shape,i)=>({shape,choices:shuffle([shape,...shuffle(ids.filter(s=>s!==shape)).slice(0,i===0?1:2)])}));
    }else if(kind==='sizes'){
      turns=shuffle([art.rabbit,art.peach,8,garden.fish]).slice(0,3).map((picture,i)=>({
        picture,wanted:i===1?'small':'big',choices:shuffle(i===2?['small','middle','big']:['small','big'])
      }));
    }else if(kind==='compare'){
      turns=[[1],[1,2],[2,3],[2,3,4]].map((smaller,i)=>{
        const counts=shuffle([shuffle(smaller)[0],i+2]),more=i%2===0;
        return {counts,more,picture:shuffle([art.peach,garden.pod,art.rabbit])[0],choices:['top','bottom'],
          wanted:(counts[0]>counts[1])===more?'top':'bottom'};
      });
    }else if(kind==='parade'){
      turns=shuffle([1,2,3]).map(wanted=>({wanted,choices:[1,2,3],lamps:shuffle([8,9,10])}));
    }else if(kind==='joinfish'){
      turns=[[1,1],[1,2],[2,2],[2,3]].map(pair=>{
        const groups=shuffle(pair),wanted=pair[0]+pair[1];
        return {groups,wanted,choices:shuffle([wanted,...shuffle([1,2,3,4,5].filter(v=>v!==wanted)).slice(0,2)])};
      });
    }else if(kind==='wordparts'){
      // Work through all six complete characters in a different order on each visit.
      turns=shuffle(Object.keys(parts)).map(part=>{
        const wanted=parts[part].missing;
        return {part,wanted,choices:shuffle([wanted,...shuffle(['木','月','人','日','林','从'].filter(v=>v!==wanted)).slice(0,2)])};
      });
    }else if(kind==='story')turns=pages;
    else turns=wordTurns(kind,shuffle);
    return {kind,step:0,turns,touched:[],collected:[],revealed:false,model:false};
  }
  function pieces(round){
    if(round.kind==='origins')return window.PrincessOrigins.pieces(round);
    const {kind,step,turns,touched,collected}=round,done=step===turns.length;
    const turn=turns[Math.min(step,turns.length-1)];
    if(kind==='leaves'){
      const size=[22,19,16,15,14][turn.n-1];
      const leaves=leafBeds[turn.n-1].flatMap(([x,depth],i)=>{
        const leaf=piece(garden.leaf,x,pondY,size,-depth/size), bloom=size*.58;
        return done||touched.includes(i)?[leaf,piece(garden.lotus,x,pondY,bloom,.30-depth/bloom)]:[leaf];
      });
      return [piece(art.plate,72,pondY,56),piece(garden.ripple,72,pondY,43),...leaves];
    }
    if(kind==='rabbits'){
      const animals=rabbitTables[turn.n-1].flatMap(([x,depth],i)=>{
        const rabbitSize=turn.n===3?17:22;
        const group=[piece(art.rabbit,x,matY,rabbitSize,.5+(2-depth)/rabbitSize),piece(art.plate,x,matY,14,-depth/14)];
        if(done||touched.includes(i))group.push(piece(art.peach,x,matY,9,.31-depth/9));
        return group;
      });
      return [piece(art.mat,72,matY,55),...animals];
    }
    if(kind==='windows'){
      const spots=[[65,.57],[81,.57],[73,-.60]];
      return [piece(art.window,73,52,48),...turns.slice(0,step).map((t,i)=>piece(art[t.shape],spots[i][0],52,13,spots[i][1]))];
    }
    if(kind==='sizes'){
      const positions=turn.choices.length===2?[61,82]:[54,70,87];
      return [piece(art.mat,72,matY,55),...turn.choices.map((id,i)=>piece(turn.picture,positions[i],matY,{small:10,middle:16,big:23}[id],.50))];
    }
    if(kind==='compare')return turn.counts.flatMap((n,j)=>Array.from({length:n},(_,i)=>piece(turn.picture,54+i*8,46+j*24,9)));
    if(kind==='parade')return turn.lamps.map((id,i)=>piece(id,56+i*16,53,16));
    if(kind==='joinfish'){
      const together=round.joined||done;
      return turn.groups.flatMap((n,j)=>Array.from({length:n},(_,i)=>{
        const offset=i-(n-1)/2;
        if(together)return piece(garden.fish,72+13*offset,54,13,.54-j*1.08);
        const x=58+j*27;
        if(n===3)return piece(garden.fish,x+offset*6,52,12,i===1?-.52:.52);
        return piece(garden.fish,x,52,12,-offset);
      }));
    }
    if(kind==='wordparts')return [{...piece(parts[turn.part].picture,73,52,35),glyph:parts[turn.part].glyph}];
    const story=kind==='story', positions=story?[[73,27],[61,52],[83,72]]:cardPlaces;
    const cards=collected.map((id,i)=>{
      const w=words[id];return {...piece(w.picture,...positions[i],story?21:19),glyph:w.glyph};
    });
    if(story&&!cards.length)cards.push(piece(art.book,73,55,34));
    if(kind==='seals'&&!done&&!round.revealed)cards.push(piece(words[turn.word].picture,73,85,15));
    if(kind==='listen'&&!cards.length)cards.push(piece(art.book,73,55,34));
    return cards;
  }

  function drawCard(canvas,image,glyph,ancient,era){
    const ctx=canvas.getContext('2d'),side=256;
    canvas.width=canvas.height=side;
    function border(inset,radius){
      ctx.beginPath();
      const width=side-2*inset;
      if(ctx.roundRect)ctx.roundRect(inset,inset,width,width,radius);
      else ctx.rect(inset,inset,width,width);
    }
    ctx.fillStyle='#fcf3dd';ctx.strokeStyle='#7c5c3f';ctx.lineWidth=5;
    border(5,23);ctx.fill();ctx.stroke();
    ctx.strokeStyle='#cdb990';ctx.lineWidth=2;border(14,17);ctx.stroke();
    if(ancient){
      ctx.drawImage(image,79,15,98,98);
      ctx.drawImage(ancient,29,112,91,91);
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#4f3328';
      ctx.font='bold 74px "Kaiti SC","KaiTi","Songti SC",serif';ctx.fillText(glyph,180,157);
      ctx.font='bold 20px "Microsoft YaHei",sans-serif';
      ctx.fillText(window.PrincessOrigins.stageName(era),75,221);ctx.fillText('今天',180,221);return;
    }
    ctx.drawImage(image,57,17,142,142);
    ctx.fillStyle='#693d31';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='bold 78px "Kaiti SC","KaiTi","Songti SC",serif';ctx.fillText(glyph,128,202);
  }

  function cue(round){
    const {kind,step,touched,revealed,turns}=round,t=turns[step];
    if(kind==='leaves')return touched.length===t.n?'total-'+t.n:'count-start';
    if(kind==='rabbits')return touched.length===t.n?'share-done':'share-start';
    if(kind==='windows')return 'shape-'+t.shape;
    if(kind==='sizes')return 'size-'+t.wanted;
    if(kind==='compare')return t.more?'compare-more':'compare-less';
    if(kind==='parade')return 'parade-'+t.wanted;
    if(kind==='joinfish')return round.joined?'点一点，数一数，现在一共有几条鱼？':'join-start';
    if(kind==='wordparts')return (revealed?'built-':'part-')+t.part;
    if(kind==='clues')return (revealed?'word-':'page-')+t.word;
    if(kind==='story')return revealed?'page-'+round.collected[step]:'story-'+step;
    return (revealed?'word-':kind==='listen'?'find-':'stamp-')+t.word;
  }

  function mount(ui,sound){
    const {controls,prompt,feedback,button,el,toy,textButton}=ui;
    const museum=window.PrincessOrigins.mount(ui,sound);
    function playPrompt(key){
      if(Object.hasOwn(recordings,key))sound.sayWord(key);
      else sound.guide(key);
    }
    function voice(key){if(ui.readPrompts())playPrompt(key);}
    function readingStep(round){if(round.kind==='origins')museum.readingStep(round);else voice(cue(round));}
    function help(message,key,wanted){
      const card=[...controls.querySelectorAll('[data-action="answer"]')].find(b=>b.dataset.value===String(wanted));
      if(card)card.dataset.hint='true';
      feedback.textContent=message;voice(key);
    }
    function refreshAndFocus(action,value){
      ui.refresh();
      const node=[...controls.querySelectorAll('button')].find(b=>b.dataset.action===action&&(value==null||b.dataset.value===String(value)));
      node?.focus({preventScroll:true});
    }
    function next(round){
      sound.stop();round.step++;round.touched=[];round.revealed=false;round.model=false;round.joined=false;round.pageGroup=0;
      const done=round.step===round.turns.length;ui.advance(done);
      if(!done)readingStep(round);
    }
    function header(round){
      const bar=el('div','primer-toolbar'), listen=textButton('primer-hear',round.kind==='story'&&round.revealed?'听这页':'听一听');
      listen.prepend(el('span','primer-sound-mark','♪'));
      const step=el('span','primer-progress',(round.step+1)+' / '+round.turns.length);
      step.setAttribute('aria-label','第'+(round.step+1)+'轮，共'+round.turns.length+'轮');
      bar.append(listen,step);prompt.parentElement.append(bar);
    }
    function grid(action,values,make,style=''){
      const row=el('div','primer-options '+style);
      row.style.setProperty('--columns',Math.min(values.length,3));
      values.forEach((v,i)=>{
        const {label,children,className=''}=make(v,i);
        const b=button(action,v,'primer-choice '+className,label);b.append(...children);row.append(b);
      });
      controls.append(row);return row;
    }
    function dots(n){
      const line=el('span','primer-dots');line.setAttribute('aria-hidden','true');
      for(let i=0;i<n;i++)line.append(el('i'));
      return line;
    }
    function fieldSpots(action,places,baseY,round,subject){
      places.forEach(([x,depth],i)=>{
        if(round.touched.includes(i))return;
        const b=button(action,i,'primer-field-spot','点画面中第'+(i+1)+subject);
        b.style.left=x+'%';
        b.style.top='calc('+baseY+'% + '+depth+'cqw)';
        ui.targets.append(b);
      });
    }
    function showLeaves(round,t){
      const complete=round.touched.length===t.n;
      prompt.textContent=complete?'找一样多的点点':'每片荷叶点一下';
      const ids=Array.from({length:t.n},(_,i)=>i);
      fieldSpots('count-leaf',leafBeds[t.n-1],pondY,round,'片荷叶');
      const pond=grid('count-leaf',ids,i=>{
        const at=round.touched.indexOf(i),children=[toy(garden.leaf)];
        if(at>=0)children.push(el('b','leaf-count',String(at+1)));
        return {label:'第'+(i+1)+'片荷叶'+(at>=0?'，数过了':''),children};
      },'leaf-patch');
      [...pond.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(round.touched.includes(i))));
      if(complete)grid('answer',t.choices,n=>({label:n+'个点',children:[el('strong','digit',String(n)),dots(n)]}));
    }
    function showRabbits(round,t){
      const complete=round.touched.length===t.n;prompt.textContent=complete?'小兔都有桃啦':'点空盘，分蜜桃';
      const kids=Array.from({length:t.n},(_,i)=>i);
      fieldSpots('feed',rabbitTables[t.n-1],matY,round,'只兔子的盘子');
      const row=grid('feed',kids,i=>{
        const filled=round.touched.includes(i),plate=el('span','peach-plate');plate.append(toy(art.plate));
        if(filled)plate.append(toy(art.peach));
        return {label:'第'+(i+1)+'只小兔的'+(filled?'桃子盘':'空盘'),children:[toy(art.rabbit),plate]};
      },'rabbit-table');
      [...row.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(round.touched.includes(i))));
      controls.append(textButton('next-table',round.step===2?'一起开饭':'请下一桌',true));
      controls.lastChild.disabled=!complete;
    }
    function showWindow(t){
      prompt.textContent='哪块木片正好合适？';
      const frame=el('div','shape-template'),shape=toy(art[t.shape]);shape.className='shape-shadow';shape.alt=shapes[t.shape]+'的轮廓';
      frame.append(toy(art.window),shape);controls.append(frame);
      grid('answer',t.choices,id=>({label:shapes[id],children:[toy(art[id]),el('span','',shapes[id])]}));
    }
    function showSize(t){
      prompt.textContent=t.wanted==='big'?'找最大的一个':'找最小的一个';
      grid('answer',t.choices,(v,i)=>{
        const pic=toy(t.picture);pic.className='size-'+v;
        return {label:'第'+(i+1)+'个，'+sizeNames[v],children:[pic]};
      },'size-line');
    }
    function groupOf(id,count){
      const row=el('span','quantity-pictures');
      for(let i=0;i<count;i++)row.append(toy(id));
      return row;
    }
    function showCompare(t){
      prompt.textContent=t.more?'哪一盘更多？':'哪一盘更少？';
      const paired=Math.min(...t.counts),total=Math.max(...t.counts);
      grid('answer',t.choices,(name,i)=>{
        const count=t.counts[i],items=groupOf(t.picture,count);
        for(let j=paired;j<total;j++){
          if(j<count)items.children[j].className='compare-extra';
          else items.append(el('span','compare-space'));
        }
        return {label:(i?'下盘':'上盘')+'，'+count+'个',children:[items]};
      },'compare-plates');
    }
    function showParade(t){
      prompt.textContent='从小旗开始，找第'+numbers[t.wanted]+'盏灯';
      const flag=el('div','parade-start','⚑　从这边开始 →');controls.append(flag);
      grid('answer',t.choices,(n,i)=>({label:'第'+numbers[n]+'盏灯',children:[toy(t.lamps[i])]}),'lantern-parade');
    }
    function showFish(round,t){
      prompt.textContent=round.joined?'点一点，一共有几条鱼？':'让两群小鱼会合';
      if(!round.joined){
        const join=button('join-fish',null,'fish-join','让小鱼游到一起');
        const pond=el('span','fish-school');
        pond.append(...t.groups.map(n=>groupOf(garden.fish,n)));
        const label=el('span','outing-action','让小鱼游到一起');
        label.insertAdjacentHTML('afterbegin',window.PrincessData.icon('meet'));
        join.append(pond,label);controls.append(join);return;
      }
      const pond=el('div','fish-school together');
      let id=0;
      for(const count of t.groups){
        const group=el('span','quantity-pictures');
        for(let i=0;i<count;i++){
          const fish=button('count-fish',id,'count-fish','第'+(id+1)+'条小鱼');
          fish.setAttribute('aria-pressed','false');fish.append(toy(garden.fish));group.append(fish);id++;
        }
        pond.append(group);
      }
      controls.append(pond);
      grid('answer',t.choices,n=>({label:n+'条鱼',children:[el('strong','digit',String(n)),dots(n)]}));
    }
    function showParts(round,t){
      const entry=parts[t.part];
      prompt.textContent=round.revealed?'拼成了“'+entry.glyph+'”':'给“'+entry.glyph+'”找一块拼图';
      const card=el('div','character-puzzle');
      if(round.revealed){
        card.append(toy(entry.picture),el('strong','big-glyph',entry.glyph),el('span','',entry.word));controls.append(card);
        controls.append(textButton('turn-page',round.step+1===round.turns.length?'收好字卡':'拼下一个字',true));return;
      }
      card.append(el('strong','puzzle-model',entry.glyph));
      const pieces=el('span','puzzle-parts'+(entry.vertical?' vertical':''));
      pieces.append(el('b','',entry.fixed),el('b','missing-part','？'));card.append(pieces);controls.append(card);
      grid('answer',t.choices,glyph=>({label:glyph,children:[el('strong','stamp-glyph',glyph)]}));
    }
    function sentenceFor(w){
      const sentence=el('p','primer-sentence'),i=w.line.indexOf(w.glyph);
      sentence.append(w.line.slice(0,i),el('mark','',w.glyph),w.line.slice(i+1));
      return sentence;
    }
    function showClue(round,t){
      if(round.revealed){showWords(round,t);return;}
      prompt.textContent='听一句，找出图里的字';
      const w=words[t.word],panel=el('div','clue-picture'),listen=button('hear-word',null,'primer-listen-picture','听这个字');
      listen.append(toy(w.picture),el('span','primer-sound-mark','♪'));
      panel.append(listen,sentenceFor(w));controls.append(panel);
      grid('answer',t.choices,id=>({label:words[id].glyph,children:[el('strong','stamp-glyph',words[id].glyph)]}));
    }
    function pictureChoice(id){
      const w=words[id];return {label:w.term,children:[toy(w.picture),el('span','',w.term)]};
    }
    function wordPanel(w,{picture=true,glyph=true,line=false}={}){
      const card=el('div','primer-word-card');
      if(picture){const img=toy(w.picture);img.alt=w.term;card.append(img);}
      if(glyph)card.append(el('strong','big-glyph',w.glyph));
      if(line)card.append(sentenceFor(w));
      controls.append(card);
    }
    function showWords(round,t){
      const w=words[t.word],listen=round.kind==='listen';
      if(round.revealed){
        prompt.textContent='图和字合在一起啦';wordPanel(w);
        controls.append(textButton('turn-page',round.step===3?'收好字卡':'再看一张',true));return;
      }
      prompt.textContent=listen?'哪个图和这个字是一对？':'给这幅图盖个字';
      wordPanel(w,{picture:!listen,glyph:listen||round.model});
      if(listen)grid('answer',t.choices,pictureChoice);
      else{
        grid('answer',t.choices,id=>({label:words[id].glyph,children:[el('strong','stamp-glyph',words[id].glyph)]}));
        if(!round.model)controls.append(textButton('model','看看字样'));
      }
    }
    function showStory(round,t){
      if(!round.revealed){
        prompt.textContent=t.prompt;grid('choose-page',storyChoices(round,t),pictureChoice);
        controls.append(textButton('more-pictures','换组图'));return;
      }
      prompt.textContent='我的第'+numbers[round.step+1]+'页';wordPanel(words[round.collected[round.step]],{line:true});
      const actions=el('div','playbook-actions');
      actions.append(textButton('turn-page',round.step===2?'合上小书':'翻到下一页',true),textButton('change-page','换一幅图'));
      controls.append(actions);
    }
    function storyChoices(round,t){return [t.choices,...t.more][round.pageGroup||0];}
    function finished(round){
      if(!round.collected.length)return;
      const story=round.kind==='story';
      const list=el('div',story?'primer-pages':'primer-review');
      round.collected.forEach((id,i)=>{
        const w=round.kind==='wordparts'?parts[id]:words[id],label=story?'读第'+numbers[i+1]+'页，'+w.line:'听'+w.glyph+'字';
        const b=button('reread',id,'primer-review-card',label);
        b.append(toy(w.picture),el('strong','',w.glyph));
        if(story)b.append(el('span','',w.line));
        list.append(b);
      });
      controls.append(list);
    }
    function render(round,done){
      if(round.kind==='origins'){museum.render(round,done);return;}
      if(done){finished(round);return;}
      const t=round.turns[round.step];header(round);
      switch(round.kind){
        case 'leaves':showLeaves(round,t);break;
        case 'rabbits':showRabbits(round,t);break;
        case 'windows':showWindow(t);break;
        case 'sizes':showSize(t);break;
        case 'compare':showCompare(t);break;
        case 'parade':showParade(t);break;
        case 'joinfish':showFish(round,t);break;
        case 'wordparts':showParts(round,t);break;
        case 'clues':showClue(round,t);break;
        case 'story':showStory(round,t);break;
        default:showWords(round,t);
      }
    }
    function answer(round,t,value){
      if(round.revealed||!t.choices.some(v=>String(v)===value))return;
      const kind=round.kind;
      if(kind==='leaves'&&round.touched.length!==t.n)return;
      if(kind==='joinfish'&&!round.joined)return;
      const wanted=t.n??t.word??t.shape??t.wanted;
      if(String(wanted)!==value){
        const hints={leaves:['看看卡片上的圆点，再和荷叶比一比。','count-help'],
          windows:['顺着轮廓看一圈，再找一块。','shape-help'],sizes:['从底边往上看，再比一比。','size-help'],
          listen:['看看亮起来的图画，再试一次。','picture-help'],seals:['看看字样，找出一样的字。','seal-help']};
        if(kind==='seals'&&!round.model){round.model=true;ui.refresh();}
        if(kind==='compare')controls.querySelector('.compare-plates').classList.add('matching');
        if(kind==='clues')controls.querySelector('.clue-picture').classList.add('show-letter');
        const hint=hints[kind]||{compare:t.more?['上下配成对，找出更多的一盘。','compare-help']:
            ['上下配成对，找出更少的一盘。','上下配成对。找一找，哪一盘更少？'],
          joinfish:['两群小鱼连起来，再数一遍。','join-help'],parade:['从小旗这一头开始数。','parade-'+t.wanted],
          clues:['听一听，再找句子里亮起来的字。','word-'+t.word],wordparts:['看看完整的字，找亮起来的那一块。','school-retry']}[kind];
        help(...hint,wanted);return;
      }
      if(!t.word&&!t.part){next(round);return;}
      round.collected.push(t.word||t.part);round.revealed=true;ui.chime();refreshAndFocus('turn-page');readingStep(round);
    }
    function act(round,action,value,done){
      if(round.kind==='origins')return museum.act(round,action,value,done);
      if(done){
        if(action!=='reread'||!round.collected.includes(value))return false;
        sound.sayWord((round.kind==='story'?'page-':round.kind==='wordparts'?'built-':'word-')+value);return true;
      }
      const {kind,step,touched}=round,t=round.turns[step];
      if(action==='primer-hear'){playPrompt(cue(round));return true;}
      if(kind==='clues'&&action==='hear-word'&&!round.revealed){
        controls.querySelector('.clue-picture').classList.add('show-letter');
        sound.sayWord('word-'+t.word);return true;
      }
      if(kind==='joinfish'&&action==='join-fish'&&!round.joined){
        round.joined=true;refreshAndFocus('count-fish');readingStep(round);return true;
      }
      if(kind==='joinfish'&&round.joined&&action==='count-fish'){
        const fish=controls.querySelectorAll('.count-fish')[Number(value)];
        if(!fish)return true;
        if(!touched.includes(value)){
          touched.push(value);fish.setAttribute('aria-pressed','true');
          fish.append(el('b','fish-count',String(touched.length)));
        }
        const n=touched.indexOf(value)+1;
        voice((n===2?'两':numbers[n])+'条鱼。');return true;
      }
      if(action==='answer'&&t.choices&&kind!=='story'){answer(round,t,value);return true;}
      if((kind==='leaves'&&action==='count-leaf')||(kind==='rabbits'&&action==='feed')){
        const id=Number(value);
        if(!Number.isInteger(id)||id<0||id>=t.n)return true;
        if(touched.includes(id)){
          if(kind==='rabbits')help(touched.length===t.n?'大家都有桃子啦。':'它有桃子啦，看看哪只小兔的盘子还是空的。',touched.length===t.n?'share-done':'share-full');
          else voice('number-'+(touched.indexOf(id)+1));
          return true;
        }
        touched.push(id);
        const complete=touched.length===t.n;
        refreshAndFocus(complete?(kind==='leaves'?'answer':'next-table'):action,complete?null:id);
        if(kind==='leaves')voice((complete?'total-':'number-')+touched.length);
        else if(complete)voice('share-done');else ui.chime();
      }else if(kind==='rabbits'&&action==='next-table'&&touched.length===t.n)next(round);
      else if(kind==='seals'&&action==='model'&&!round.revealed){round.model=true;refreshAndFocus('answer');voice('word-'+t.word);}
      else if(kind==='story'&&action==='more-pictures'&&!round.revealed){
        round.pageGroup=((round.pageGroup||0)+1)%(1+t.more.length);refreshAndFocus('choose-page');
      }else if(kind==='story'&&action==='choose-page'&&!round.revealed&&storyChoices(round,t).includes(value)){
        round.collected.push(value);round.revealed=true;refreshAndFocus('turn-page');readingStep(round);
      }else if(kind==='story'&&action==='change-page'&&round.revealed){
        round.collected.pop();round.revealed=false;refreshAndFocus('choose-page');readingStep(round);
      }else if(action==='turn-page'&&round.revealed)next(round);
      else return false;
      return true;
    }
    return {render,act,readingStep};
  }
  window.PrincessPrimerGames=Object.freeze({createRound,pieces,mount,drawCard});
})();
