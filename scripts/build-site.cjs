/* Publish only the game and the compressed images in the current manifest. */
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const root = path.resolve(__dirname, '..');
const output = path.resolve(root, 'dist');

// Keep recursive cleanup confined to this project's fixed build directory.
if (path.dirname(output) !== root || path.basename(output) !== 'dist') {
  throw new Error('Invalid site output directory.');
}
fs.rmSync(output, {recursive: true, force: true});
fs.mkdirSync(output, {recursive: true});

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'asset-manifest.json'), 'utf8'));
const media = [...new Set(Object.values(manifest).flat())];
for (const file of media) {
  if (typeof file !== 'string' || !/^assets\/[a-zA-Z0-9/_.-]+\.(?:webp|mp3|mp4)$/.test(file) || file.split('/').includes('..')) {
    throw new Error(`Invalid production asset: ${file}`);
  }
}
const files = [
  'demonstrations.css','demonstrations.js',
  'seasons.css','seasons.js',
  'index.html', 'styles.css', 'large-play.css', 'ancient-play.css', 'beauty-play.css', 'outing.css', 'playbook.css','primer.css','theatre.css','background-music.css','festival.css',
  'neighborhood-closet.css', 'photo-decor.css', 'photo-decor.js', 'outfit-book.css', 'outfit-book.js', 'assets.js', 'game-data.js', 'ancient-data.js', 'beauty-data.js', 'collection-data.js', 'heritage-data.js', 'fitting-data.js',
  'garden-data.js','footwear-art.js','adornment-layout.js','wearable-landmarks.js','costume-landmarks.js','prop-actions.js','wearable-fit.js','adornment-art.js','pose-rig.js','shoulderwear.js','character-renderer.js','playbook-data.js','primer-data.js','voice-catalog.js','tales-data.js','poem-cues.js','playbook-games.js','percussion.js','playbook-sound.js','origin-game.js','primer-games.js','theatre.js','festival-games.js','outing.js','background-music.js','album-store.js','app.js','LICENSE', ...media
];
let bytes = 0;
for (const file of files) {
  const source = path.join(root, file);
  const target = path.join(output, file);
  fs.mkdirSync(path.dirname(target), {recursive: true});
  if (file === 'assets.js') {
    // A revised take keeps its catalog key. Let returning players fetch its new bytes.
    const online = {...manifest};
    for (const group of ['guideAudio', 'primerAudio']) {
      online[group] = manifest[group].map(clip => {
        const hash = createHash('sha256').update(fs.readFileSync(path.join(root, clip))).digest('hex');
        return clip + '?v=' + hash.slice(0, 12);
      });
    }
    fs.writeFileSync(target, 'window.PrincessAssetFiles = ' + JSON.stringify(online) + ';\n');
  } else if (file === 'styles.css') {
    const css = fs.readFileSync(source, 'utf8')
      .replace("url('assets/princesses.webp')", 'none')
      .replace("url('assets/scenes.webp')", 'none');
    fs.writeFileSync(target, css);
  } else {
    fs.copyFileSync(source, target);
  }
  bytes += fs.statSync(target).size;
}
// Returning players may have the preceding edition's CSS and catalog in the browser cache.
const entryPath = path.join(output, 'index.html');
const entry = fs.readFileSync(entryPath, 'utf8');
const versionedEntry = entry.replace(/(href|src)="([a-z-]+\.(?:css|js))"/g, (_, attribute, file) => {
  const digest = createHash('sha256').update(fs.readFileSync(path.join(output, file))).digest('hex').slice(0, 12);
  return attribute + '="' + file + '?v=' + digest + '"';
});
fs.writeFileSync(entryPath, versionedEntry);
bytes += Buffer.byteLength(versionedEntry) - Buffer.byteLength(entry);
fs.writeFileSync(path.join(output, '.nojekyll'), '');
console.log(`Static site: ${files.length} files, ${(bytes / 1048576).toFixed(2)} MiB. No source PNGs or development files included.`);
