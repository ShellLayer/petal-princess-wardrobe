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

module.exports = async function preparePieces(root, folder='assets/v4.4', source='play-pieces-original.png', prefix='play') {
  const {data, info} = await sharp(path.join(root, folder, source)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const {width, height} = info;
  const opaque = (x, y) => data[(y * width + x) * 4 + 3] > 75;
  const rows = dividers(0, height, 3, y => {
    let count = 0;
    for (let x = 0; x < width; x++) if (opaque(x, y)) count++;
    return count;
  });
  const files = [];
  for (let row = 0; row < 3; row++) {
    const top = rows[row], bottom = rows[row + 1];
    const cols = dividers(0, width, 4, x => {
      let count = 0;
      for (let y = top; y < bottom; y++) if (opaque(x, y)) count++;
      return count;
    });
    for (let col = 0; col < 4; col++) {
      const cell = await sharp(data, {raw:info}).extract({left:cols[col], top, width:cols[col+1]-cols[col], height:bottom-top}).png().toBuffer();
      const trimmed = await sharp(cell).trim({background:'#00000000', threshold:18}).png().toBuffer();
      const file = folder + '/' + prefix + '-' + files.length + '.webp';
      await sharp(trimmed).resize(248, 248, {fit:'contain', background:'#00000000'}).extend({top:4,bottom:4,left:4,right:4,background:'#00000000'}).webp({quality:86, alphaQuality:98, effort:6}).toFile(path.join(root,file));
      files.push(file);
    }
  }
  return files;
};
