const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const cut=require('./prepare-play-pieces.cjs'), root=path.resolve(__dirname,'..'),folder='assets/v4.7';
const read=file=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
global.window={};
require('../playbook-data.js');require('../primer-data.js');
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
  const objects=await cut(root,folder,'objects-original.png','object');
  const studio=await cut(root,folder,'studio-original.png','studio',3,2,true);
  const learningPieces=[...oldBook.learningPieces];learningPieces.splice(20,3,studio[3],studio[4],studio[2]);
  const sources=read(folder+'/forms/sources.json');
  const media={learningPieces,primerPieces:[...oldPrimer.primerPieces,...objects,studio[0],studio[1],studio[5]],
    poemAudio:oldBook.poemAudio.map(f=>f.replace('v4.5/audio','v4.7.2/audio/vivian')),
    instrumentAudio:['drum','bell','sticks'].map(name=>folder+'/audio/'+name+'.mp3'),
    primerAudio:voiceKeys.map(key=>{
      const old='assets/v4.6/audio/'+key+'.mp3';return oldPrimer.primerAudio.includes(old)?old:folder+'/audio/'+key+'.mp3';
    })};
  for(const stage of ['oracle','seal']){
    media[stage+'Forms']=await Promise.all(originIds.map(id=>ink(path.join(root,folder,'forms',sources[id][stage].file))));
  }
  for(const file of Object.values(media).flat())fs.accessSync(path.join(root,file));
  fs.writeFileSync(path.join(root,folder,'media.json'),JSON.stringify(media,null,2)+'\n');
  const manifest={...read('asset-manifest.json'),...media};
  fs.writeFileSync(path.join(root,'asset-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  fs.writeFileSync(path.join(root,'assets.js'),'window.PrincessAssetFiles = '+JSON.stringify(manifest)+';\n');
}
main().catch(err=>{console.error(err);process.exitCode=1;});
