const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const cut=require('./prepare-play-pieces.cjs'), root=path.resolve(__dirname,'..'),folder='assets/v4.7';
const read=file=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
global.window={};
for(const file of ['game-data','ancient-data','beauty-data','collection-data','heritage-data','fitting-data','garden-data','playbook-data','primer-data','voice-catalog','tales-data'])require('../'+file+'.js');
const {originIds,voiceKeys}=window.PrincessPrimer;

async function ink(file){
  const {data,info}=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  for(let i=0;i<data.length;i+=4){
    data[i+3]=Math.round(data[i+3]*(1-data[i]/255));
    data[i]=65;data[i+1]=48;data[i+2]=39;
  }
  const png=await sharp(data,{raw:info}).png().toBuffer();
  const bounds=await sharp(png).trim({background:'#00000000',threshold:5}).png().toBuffer();
  const output=file.replace(/\.png$/,'.webp');
  await sharp(bounds).resize(216,216,{fit:'contain',background:'#00000000'})
    .extend({top:20,bottom:20,left:20,right:20,background:'#00000000'}).webp({lossless:true}).toFile(output);
  return path.relative(root,output).split(path.sep).join('/');
}
async function main(){
  const oldBook=read('assets/v4.5/media.json'),oldPrimer=read('assets/v4.6/media.json');
  const extension='assets/v4.8';
  const objects=await cut(root,folder,'objects-original.png','object');
  const studio=await cut(root,folder,'studio-original.png','studio',3,2,true);
  const learningPieces=[...oldBook.learningPieces];learningPieces.splice(20,3,studio[3],studio[4],studio[2]);
  const sources=read(folder+'/forms/sources.json'),newForms=read(extension+'/forms/sources.json');
  const illustrations=await cut(root,extension,'theatre-original.png','theatre',4,4);
  const verses=await cut(root,extension,'verse-original.png','verse',4,2);
  const newStories=await cut(root,'assets/v4.10','story-original.png','story',3,3);
  const newPoems=await cut(root,'assets/v4.10','verse-original.png','verse',4,3);
  const paintings=await cut(root,'assets/v4.11','painting-original.png','painting',4,3);
  const poems=Object.entries(window.PrincessPlaybook.poems);
  const media={learningPieces,primerPieces:[...oldPrimer.primerPieces,...objects,studio[0],studio[1],studio[5],...illustrations,...verses,...newStories,...newPoems,...paintings],
    poemAudio:poems.flatMap(([id,p])=>['all',...p.lines.map((_,i)=>i+1)].map(n=>p.audioFolder+'/'+id+'-'+n+'.mp3')),
    storyAudio:window.PrincessTales.voiceFiles,
    instrumentAudio:['drum','bell','sticks'].map(name=>folder+'/audio/'+name+'.mp3'),
    primerAudio:voiceKeys.map(key=>'assets/v4.9/audio/primer/'+key+'.mp3'),
    guideAudio:window.PrincessVoiceCatalog.entries.map(({key,edition})=>'assets/'+edition+'/audio/guide/'+key+'.mp3')};
  for(const stage of ['oracle','seal']){
    media[stage+'Forms']=await Promise.all(originIds.map(id=>{
      const entry=newForms[id]||sources[id];return ink(path.join(root,newForms[id]?extension:folder,'forms',entry[stage].file));
    }));
  }
  for(const file of Object.values(media).flat())fs.accessSync(path.join(root,file));
  const manifest={...read('asset-manifest.json'),...media};
  for (const collection of ['v4.12/footwear','v4.12/adornments','v4.12/music','v4.13/festival']) {
    const additions=read('assets/'+collection+'/media.json');
    for (const files of Object.values(additions)) {
      for (const file of files) fs.accessSync(path.join(root,file));
    }
    Object.assign(manifest,additions);
  }
  const wardrobeDir='assets/v4.11/wardrobe/';
  for(const [group,additional] of Object.entries(read(wardrobeDir+'media.json'))){
    for(const file of additional)fs.accessSync(path.join(root,file));
    manifest[group]=[...manifest[group].filter(file=>!file.startsWith(wardrobeDir)),...additional];
  }
  fs.writeFileSync(path.join(root,'asset-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  fs.writeFileSync(path.join(root,'assets.js'),'window.PrincessAssetFiles = '+JSON.stringify(manifest)+';\n');
}
main().catch(err=>{console.error(err);process.exitCode=1;});
