const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const embed = (file) => 'data:'+(file.endsWith('.mp3')?'audio/mpeg':'image/webp')+';base64,' + fs.readFileSync(path.join(root,file)).toString('base64');
const manifest = JSON.parse(read('asset-manifest.json'));
const context={window:{}};vm.createContext(context);
vm.runInContext(read('game-data.js'),context);
vm.runInContext(read('ancient-data.js'),context);
vm.runInContext(read('beauty-data.js'),context);
vm.runInContext(read('collection-data.js'),context);
vm.runInContext(read('fitting-data.js'),context);
vm.runInContext(read('garden-data.js'),context);
vm.runInContext(read('playbook-data.js'),context);
vm.runInContext(read('primer-data.js'),context);
vm.runInContext(read('tales-data.js'),context);
vm.runInContext(read('poem-cues.js'),context);
const data=context.window.PrincessData;
for(const [kind,asset] of [['dress','garments'],['hair','hair'],['scene','scenes']])if(data[kind].length!==manifest[asset].length)throw new Error(`${kind} catalog does not match its images.`);
if(manifest.dresses.length!==data.dress.length||manifest.hairstyles.length!==data.hair.length)throw new Error('Thumbnail catalog does not match.');
if(manifest.sceneThumbnails.length!==data.scene.length||manifest.playPieces?.length!==12)throw new Error('Outing art does not match the catalog.');
const book=context.window.PrincessPlaybook,poems=Object.entries(book.poems);
if(manifest.learningPieces.length!==book.names.length)throw new Error('New play pieces do not match the games.');
const primer=context.window.PrincessPrimer;
if(manifest.primerPieces?.length!==primer.names.length||manifest.primerAudio?.length!==primer.voiceKeys.length||
    primer.voiceKeys.some((key,i)=>path.posix.basename(manifest.primerAudio[i])!==key+'.mp3'))throw new Error('Math and literacy illustrations or recordings do not match their catalog.');
for(const stage of ['oracle','seal']){
  const files=manifest[stage+'Forms'];
  if(files?.length!==primer.originIds.length||primer.originIds.some((key,i)=>path.posix.basename(files[i])!==key+'-'+stage+'.webp'))throw new Error('Historical forms do not match the illustrated words.');
}
if(manifest.instrumentAudio?.length!==3)throw new Error('The illustrated instruments need three matching sound samples.');
for(const [slug,poem] of poems){
  const expected=['all',...poem.lines.map((_,i)=>i+1)].map(take=>(poem.mode?'assets/v4.8/audio/':'assets/v4.7.2/audio/vivian/')+slug+'-'+take+'.mp3');
  const cues=context.window.PrincessPoemCues[slug];
  if(expected.some((file,i)=>manifest.poemAudio[poem.firstClip+i]!==file)||cues?.length!==poem.lines.length||
      cues[0]!==0||cues.some((time,i)=>!Number.isFinite(time)||(i>0&&time<=cues[i-1])))throw new Error('Poem recordings or verse timings do not match '+slug);
}
const tales=context.window.PrincessTales;
if(manifest.storyAudio?.length!==tales.voiceKeys.length || tales.voiceKeys.some((id,i)=>manifest.storyAudio[i]!=='assets/v4.8/audio/'+id+'.mp3'))throw Error('Story pages and Vivian recordings do not match.');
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
