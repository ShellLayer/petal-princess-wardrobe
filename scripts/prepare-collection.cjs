const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const {cell, registeredPortrait} = require('./prepare-v4-assets.cjs');
const root = path.resolve(__dirname, '..');
const folder = 'assets/v4.3';
const width = 362, height = 724;
const raw = {width, height, channels: 4};
const bitmap = (pixels) => sharp(pixels, {raw});
const options = {quality: 88, alphaQuality: 100, effort: 6};
const dest = (name) => path.join(root, folder, name);

async function tuckSideBuns(portrait) {
  // Keep the face and eye anchors intact while bringing the two outer coils closer.
  const bands = [[0, 120, 96, 24], [120, 122, 122, 120], [242, 120, 96, 242]];
  const layers = await Promise.all(bands.map(async ([left, originalWidth, targetWidth, x]) => ({
    input: await bitmap(portrait).extract({left, top: 0, width: originalWidth, height})
      .resize(targetWidth, height, {fit: 'fill'}).png().toBuffer(),
    left: x, top: 0
  })));
  return sharp({create: {width, height, channels: 4, background: '#00000000'}})
    .composite(layers).raw().toBuffer();
}

async function writePortraits(files) {
  for (let item = 0; item < 6; item++) {
    const registered = await registeredPortrait(folder + '/heads-original.png', item);
    const portrait = item === 0 ? await tuckSideBuns(registered.portrait) : registered.portrait;
    const head = 'head-' + item + '.webp', thumb = 'hair-thumb-' + item + '.webp';
    await bitmap(portrait).webp(options).toFile(dest(head));
    const upper = await bitmap(portrait).extract({left: 30, top: 0, width: 302, height: 300}).png().toBuffer();
    await sharp(upper).trim({threshold: 8}).resize({width: 190, height: 188, fit: 'inside'}).webp(options).toFile(dest(thumb));
    files.hair.push(folder + '/' + head);
    files.hairstyles.push(folder + '/' + thumb);
  }
}

async function writeClothes(files) {
  // These are the bottom rows of the woven hems in each cell, before the ankle begins.
  const hems = [631, 623, 634, 636, 636, 629];
  for (let item = 0; item < hems.length; item++) {
    const {data, info} = await cell(folder + '/garments-original.png', item);
    const pixels = await sharp(data, {raw: info}).resize(width, height, {fit: 'fill'}).raw().toBuffer();
    const isBase = item === 5;
    const feet = isBase ? Buffer.alloc(pixels.length) : null;
    for (let i = 0; i < pixels.length; i += 4) {
      const y = Math.floor(i / (width * 4)), x = (i / 4) % width;
      if (pixels[i + 3] < 14) pixels[i + 3] = 0;
      if (isBase && y >= 623 && x > 122 && x < 237) {
        // Extract the painted feet. Olive trouser fabric has almost equal red and green.
        if (pixels[i] - pixels[i + 1] > 25) {
          pixels.copy(feet, i, i, i + 4);
          pixels[i + 3] = 0;
        }
      }
      if (y < 214 || y > hems[item] + (isBase ? 4 : 0)) pixels[i + 3] = 0;
    }
    const name = isBase ? 'base-garment.webp' : 'garment-' + item + '.webp';
    await bitmap(pixels).webp(options).toFile(dest(name));
    if (isBase) {
      await bitmap(feet).webp(options).toFile(dest('bare-feet.webp'));
      files.baseGarment = folder + '/' + name;
      files.bareFeet = folder + '/bare-feet.webp';
    } else {
      const thumb = 'dress-' + item + '.webp';
      await bitmap(pixels).extract({left: 0, top: 214, width, height: 426})
        .resize({width: 190, height: 205, fit: 'inside'}).webp(options).toFile(dest(thumb));
      files.garments.push(folder + '/' + name);
      files.dresses.push(folder + '/' + thumb);
    }
  }
}

module.exports = async function extendAssets(files) {
  fs.mkdirSync(path.join(root, folder), {recursive: true});
  await writePortraits(files);
  await writeClothes(files);
};
