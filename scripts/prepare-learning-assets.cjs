const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const sharp = require('sharp'), cutAtlas = require('./prepare-play-pieces.cjs');
const root = path.resolve(__dirname, '..');

async function poemMedia(folder) {
  const nature = await cutAtlas(root, folder, 'nature-original.png', 'nature');
  const crafts = await cutAtlas(root, folder, 'craft-original.png', 'craft');
  const frame = folder + '/frame.webp';
  await sharp(path.join(root,folder,'frame-original.png')).trim({background:'#00000000',threshold:18})
    .resize(384,384,{fit:'contain',background:'#00000000'}).webp({quality:87,alphaQuality:98}).toFile(path.join(root,frame));
  const context = {window:{}};
  vm.runInNewContext(fs.readFileSync(path.join(root,'playbook-data.js'),'utf8'),context);
  const audio = Object.entries(context.window.PrincessPlaybook.poems).flatMap(([slug,poem]) =>
    ['all', ...poem.lines.map((_,i)=>i+1)].map(take => folder+'/audio/'+slug+'-'+take+'.mp3'));
  const instrumentAudio = ['drum','bell','sticks'].map(id=>folder+'/audio/'+id+'.mp3');
  return {learningPieces:[...nature,...crafts,frame],poemAudio:audio,instrumentAudio};
}
async function primerMedia(folder) {
  const context={window:{}};
  for (const src of ['playbook-data.js','primer-data.js']) vm.runInNewContext(fs.readFileSync(path.join(root,src),'utf8'),context);
  const primerPieces=await cutAtlas(root,folder,'primer-original.png','piece');
  const mat=folder+'/mat.webp';
  await sharp(path.join(root,folder,'mat-original.png')).trim({background:'#00000000',threshold:18})
    .resize(384,384,{fit:'contain',background:'#00000000'}).webp({quality:85,alphaQuality:98}).toFile(path.join(root,mat));
  primerPieces.push(mat);
  const primerAudio=context.window.PrincessPrimer.voiceKeys.map(key=>folder+'/audio/'+key+'.mp3');
  return {primerPieces,primerAudio};
}
async function main() {
  const primer=process.argv.includes('--primer'),folder=primer?'assets/v4.6':'assets/v4.5';
  const media=await (primer?primerMedia(folder):poemMedia(folder));
  for (const file of Object.values(media).flat()) fs.accessSync(path.join(root,file));
  fs.writeFileSync(path.join(root,folder,'media.json'),JSON.stringify(media,null,2)+'\n');
  const manifestPath = path.join(root,'asset-manifest.json');
  const manifest = {...JSON.parse(fs.readFileSync(manifestPath,'utf8')), ...media};
  fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');
  fs.writeFileSync(path.join(root,'assets.js'),'window.PrincessAssetFiles = '+JSON.stringify(manifest)+';\n');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
