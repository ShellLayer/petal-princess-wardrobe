const path = require('node:path');
const sharp = require('sharp');

// Find the clear space between hand-painted rows and columns before trimming each object.
function dividers(start, end, pieces, countInk) {
  const cuts = [start], step = (end - start) / pieces;
  for (let i = 1; i < pieces; i++) {
    const center = start + i * step;
    let best = Math.round(center), score = Infinity;
    for (let k = Math.ceil(center - step * .22); k <= center + step * .22; k++) {
      const cost = countInk(k) + Math.abs(k - center) / step;
      if (cost < score) { best = k; score = cost; }
    }
    cuts.push(best);
  }
  return [...cuts, end];
}

module.exports = async function preparePieces(root, folder='assets/v4.4', source='play-pieces-original.png', prefix='play', columns=4, rowCount=3, cleanPaper=false) {
  const {data, info} = await sharp(path.join(root, folder, source)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const {width, height} = info;
  if(cleanPaper){
    for(let i=0;i<data.length;i+=4){
      const min=Math.min(data[i],data[i+1],data[i+2]),max=Math.max(data[i],data[i+1],data[i+2]);
      const paper=Math.max(0,Math.min(1,(min-157)/33))*Math.max(0,Math.min(1,(22-(max-min))/14));
      data[i+3]=Math.round(data[i+3]*(1-paper));
    }
  }
  const opaque = (x, y) => data[(y * width + x) * 4 + 3] > 75;
  const rows = dividers(0, height, rowCount, y => {
    let count = 0;
    for (let x = 0; x < width; x++) if (opaque(x, y)) count++;
    return count;
  });
  const files = [];
  for (let row = 0; row < rowCount; row++) {
    const top = rows[row], bottom = rows[row + 1];
    const cols = dividers(0, width, columns, x => {
      let count = 0;
      for (let y = top; y < bottom; y++) if (opaque(x, y)) count++;
      return count;
    });
    for (let col = 0; col < columns; col++) {
      const cell = await sharp(data, {raw:info}).extract({left:cols[col], top, width:cols[col+1]-cols[col], height:bottom-top}).png().toBuffer();
      const trimmed = await sharp(cell).trim({background:'#00000000', threshold:18}).png().toBuffer();
      const file = folder + '/' + prefix + '-' + files.length + '.webp';
      await sharp(trimmed).resize(248, 248, {fit:'contain', background:'#00000000'}).extend({top:4,bottom:4,left:4,right:4,background:'#00000000'}).webp({quality:86, alphaQuality:98, effort:6}).toFile(path.join(root,file));
      files.push(file);
    }
  }
  return files;
};
