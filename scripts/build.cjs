const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {createHash} = require('node:crypto');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const mediaTypes={'.webp':'image/webp','.mp3':'audio/mpeg','.mp4':'video/mp4'};
const embed = file => 'data:'+mediaTypes[path.extname(file)]+';base64,' + fs.readFileSync(path.join(root,file)).toString('base64');
const manifest = JSON.parse(read('asset-manifest.json'));
const demos=JSON.parse(read('assets/v4.20/demonstrations.json'));
for(const [index,name] of ['dress','fish','wood'].entries()){
  const clip=demos.films[name];
  for(const [file,hash] of [[manifest.demoVideos[index],clip.sha256],[manifest.demoSteps[index],clip.stepsSha256]]){
    if(createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex')!==hash)
      throw Error('Recheck the demonstration for '+name);
  }
}
for(const collection of ['v4.12/footwear','v4.12/adornments','v4.12/music','v4.13/festival']){
  const media=JSON.parse(read('assets/'+collection+'/media.json'));
  for(const [group,files] of Object.entries(media)){
    if(!Array.isArray(files)||!files.length||JSON.stringify(manifest[group])!==JSON.stringify(files)){
      throw new Error('Rebuild the media catalog for '+group+' with npm run assets:studio.');
    }
  }
}
const context={window:{}};vm.createContext(context);
vm.runInContext(read('game-data.js'),context);
vm.runInContext(read('ancient-data.js'),context);
vm.runInContext(read('beauty-data.js'),context);
vm.runInContext(read('collection-data.js'),context);
vm.runInContext(read('heritage-data.js'),context);
vm.runInContext(read('fitting-data.js'),context);
vm.runInContext(read('garden-data.js'),context);
vm.runInContext(read('playbook-data.js'),context);
vm.runInContext(read('primer-data.js'),context);
vm.runInContext(read('voice-catalog.js'),context);
vm.runInContext(read('tales-data.js'),context);
vm.runInContext(read('poem-cues.js'),context);
const data=context.window.PrincessData;
if(manifest.invitationLooks?.length!==data.invitations.length)throw new Error('Rebuild the illustrated invitations with scripts/prepare-invitations.cjs.');
if(['footwearArt','footwearDyes','footwearFits'].some(key=>manifest[key]?.length!==data.shoes.length)||
    manifest.backgroundMusic.length!==3)throw new Error('Footwear or background music is missing from the game.');
vm.runInContext(read('adornment-layout.js'),context);
for(const kind of ['headwear','mask','wings','accessory']){
  const rows=context.window.PrincessAdornmentLayout[kind];
  if(rows.length!==data[kind].length||rows[0]!==null)throw new Error('Incomplete accessory catalog for '+kind);
  for(let index=1;index<rows.length;index++){
    const row=rows[index],base='assets/v4.12/adornments/'+kind+'-'+index;
    if(!row||manifest.adornmentPieces[row[0]]!==base+'.webp'||manifest.adornmentPieces[row[0]+1]!==base+'-dye.webp'){
      throw new Error('Missing painted accessory or dye mask for '+kind+' '+index);
    }
  }
}
for(const [kind,asset] of [['dress','garments'],['hair','hair'],['scene','scenes']])if(data[kind].length!==manifest[asset].length)throw new Error(`${kind} catalog does not match its images.`);
if(manifest.dresses.length!==data.dress.length||manifest.hairstyles.length!==data.hair.length)throw new Error('Thumbnail catalog does not match.');
if(manifest.sceneThumbnails.length!==data.scene.length||manifest.playPieces?.length!==12)throw new Error('Outing art does not match the catalog.');
const book=context.window.PrincessPlaybook,poems=Object.entries(book.poems);
if(manifest.learningPieces.length!==book.names.length)throw new Error('New play pieces do not match the games.');
const primer=context.window.PrincessPrimer;
if(manifest.primerPieces?.length!==primer.names.length||manifest.primerAudio?.length!==primer.voiceKeys.length||
    primer.voiceKeys.some((key,i)=>manifest.primerAudio[i]!=='assets/v4.9/audio/primer/'+key+'.mp3'))throw new Error('Math and literacy illustrations or Vivian recordings do not match their catalog.');
const guides=context.window.PrincessVoiceCatalog.entries;
if(manifest.guideAudio?.length!==guides.length||guides.some(({key,edition},i)=>manifest.guideAudio[i]!=='assets/'+edition+'/audio/guide/'+key+'.mp3'))throw new Error('Wardrobe and garden Vivian recordings do not match their prompts.');
for(const edition of new Set(guides.map(line=>line.edition))){
  const dir='assets/'+edition,voiceIndex=JSON.parse(read(dir+'/voices.json'));
  const voiceLines=guides.filter(line=>line.edition===edition).map(({key,text})=>['guide/'+key,text]);
  if(edition==='v4.9')voiceLines.push(...primer.voiceKeys.map(key=>['primer/'+key,primer.voice[key]]));
  if(voiceIndex.speaker!=='Vivian'||voiceIndex.model!=='Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice'||Object.keys(voiceIndex.clips).length!==voiceLines.length)throw new Error('The Qwen recording index is incomplete for '+edition);
  for(const [key,text] of voiceLines){
    const entry=voiceIndex.clips[key],file=path.join(root,dir,'audio',key+'.mp3');
    if(entry?.text!==text||!entry.input||createHash('sha256').update(fs.readFileSync(file)).digest('hex')!==entry.sha256)throw new Error('Recheck the text and recording for '+key);
  }
}
for(const stage of ['oracle','seal']){
  const files=manifest[stage+'Forms'];
  if(files?.length!==primer.originIds.length||primer.originIds.some((key,i)=>path.posix.basename(files[i])!==key+'-'+stage+'.webp'))throw new Error('Historical forms do not match the illustrated words.');
}
if(manifest.instrumentAudio?.length!==3)throw new Error('The illustrated instruments need three matching sound samples.');
for(const [slug,poem] of poems){
  const expected=['all',...poem.lines.map((_,i)=>i+1)].map(take=>poem.audioFolder+'/'+slug+'-'+take+'.mp3');
  const cues=context.window.PrincessPoemCues[slug];
  if(expected.some((file,i)=>manifest.poemAudio[poem.firstClip+i]!==file)||cues?.length!==poem.lines.length||
      cues[0]!==0||cues.some((time,i)=>!Number.isFinite(time)||(i>0&&time<=cues[i-1])))throw new Error('Poem recordings or verse timings do not match '+slug);
}
const tales=context.window.PrincessTales;
if(manifest.storyAudio?.length!==tales.voiceFiles.length || tales.voiceFiles.some((file,i)=>manifest.storyAudio[i]!==file))throw Error('Story pages and Vivian recordings do not match.');
for(const [id,tale] of Object.entries(tales.tales)){
  if(!data.scene[tale.scene]||tale.pages.some(p=>!p.text||!p.props.length||p.choices&&!p.choices.includes(p.right)))throw Error('Incomplete story scene or prop for '+id);
}
const assets = Object.fromEntries(Object.entries(manifest).map(([key, value]) => [key, Array.isArray(value) ? value.map(embed) : embed(value)]));
const source = read('index.html');
const scriptTags = /\s*<script src="([a-z-]+\.js)" defer><\/script>/g;
const scripts = [...source.matchAll(scriptTags)].map(match => match[1]).filter(file => file !== 'assets.js');
const script = ('window.PRINCESS_ASSETS=' + JSON.stringify(assets) + ';\n' + scripts.map(read).join('\n')).replace(/<\/script/gi, '<\\/script');
const html = source.replace(/<link rel="stylesheet" href="([a-z-]+\.css)">/g, (_, file) => {
  const css = read(file).replace("url('assets/princesses.webp')", 'none').replace("url('assets/scenes.webp')", 'none');
  return '<style>' + css + '</style>';
}).replace(scriptTags, '').replace('</body>', () => '<script>' + script + '</script>\n</body>');
const output = path.join(root, '花间小公主.html');
fs.writeFileSync(output, html, 'utf8');
console.log(`已生成单文件离线版：${output} (${(Buffer.byteLength(html) / 1024 / 1024).toFixed(2)} MiB)`);
