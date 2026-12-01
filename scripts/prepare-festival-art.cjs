const path = require('node:path');
const fs = require('node:fs/promises');
const sharp = require('sharp');

const root = path.resolve(__dirname, '..');
const folder = 'assets/v4.13/festival';
const source = name => path.join(root, folder, name);

async function main() {
  const kites = source('kites-original.png');
  const {height} = await sharp(kites).metadata();
  // The transparent gutters in this painting are at x=716 and x=1474.
  const panels = [['swallow', 0, 716], ['butterfly', 716, 1474], ['goldfish', 1474, 2172]];
  const files = [];
  for (const [name, left, right] of panels) {
    const slice = await sharp(kites).extract({left, top:0, width:right-left, height}).png().toBuffer();
    await sharp(slice).trim({background:'#00000000',threshold:3})
      .resize(400, 400, {fit:'inside'}).webp({quality:86, alphaQuality:96}).toFile(source(name+'.webp'));
    files.push(folder+'/'+name+'.webp');
  }
  await sharp(source('stage-original.png')).resize({width:1080})
    .webp({quality:86, alphaQuality:94}).toFile(source('stage.webp'));
  files.push(folder+'/stage.webp');
  await fs.writeFile(source('media.json'), JSON.stringify({festivalArt:files}, null, 2)+'\n');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
