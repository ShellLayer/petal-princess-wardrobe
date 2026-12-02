/* The thumbnails show the whole shoe. On the doll the rear rim sits behind the ankle. */
(() => {
  'use strict';
  const previous = window.PrincessData;
  const files = window.PRINCESS_ASSETS || window.PrincessAssetFiles;
  const boots = new Set([12, 13, 14, 23, 28, 33, 39, 41, 45]);
  const escape = text => String(text).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const artFor = index => files?.footwearArt?.[index];
  const image = (href, attributes = '') => `<image x="0" y="0" width="100" height="100" preserveAspectRatio="none" href="${escape(href)}" ${attributes}/>`;

  function layerAssets(kind, index, color) {
    if (kind !== 'shoes' || !artFor(index)) return previous.layerAssets?.(kind, index, color) || {};
    const sources = {footwearTile: artFor(index), footwearFit: files.footwearFits[index]};
    if (color) sources.footwearDye = files.footwearDyes[index];
    return sources;
  }

  function renderLayer(kind, index, thumbnail = false, phase, assets, tint) {
    if (kind !== 'shoes' || !artFor(index)) return previous.renderLayer(kind, index, thumbnail, phase, assets, tint);
    if (phase === 'skin') return '';
    const art = assets?.footwearTile || artFor(index);
    if (thumbnail) {
      // Natural aspect ratio with enough breathing room between the left and right shoes.
      const thumb = `<image x="0" y="1" width="80" height="99" href="${escape(art)}" preserveAspectRatio="xMidYMax meet"/>`;
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 176 103" aria-hidden="true"><g transform="translate(84 0) scale(-1 1)">${thumb}</g><g transform="translate(92 0)">${thumb}</g></svg>`;
    }

    const boot = boots.has(index);
    const height = boot ? 60 : 35;
    const width = boot ? 35.5 : 37;
    const sole = 682;
    const swatch = tint?.color;
    const prefix = 'fitted-cloth-shoe-' + index + (swatch ? '-' + swatch.slice(1) : '') + (phase||'');
    let paint = image(art);
    let dye = '';
    if (swatch) {
      const rgb = swatch.match(/[\da-f]{2}/gi).map(channel => parseInt(channel, 16) / 255);
      // The dye atlas has its textile midtone at 50% grey. Keep the fine painted relief.
      const channels = rgb.map((target, channel) => {
        const shadow = target * .16;
        const highlight = target + (1 - target) * .80;
        return `<feFunc${'RGB'[channel]} type="table" tableValues="${shadow} ${target} ${highlight}"/>`;
      }).join('');
      dye = `<filter id="${prefix}-dye" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feComponentTransfer>${channels}</feComponentTransfer></filter>`;
      paint += image(assets?.footwearDye || files.footwearDyes[index], `filter="url(#${prefix}-dye)"`);
    }
    const front = `<mask id="${prefix}-front" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x="0" y="0" width="100" height="100" mask-type="alpha">${image(assets?.footwearFit || files.footwearFits[index])}</mask>`;
    const skin = `<linearGradient id="${prefix}-skin" x1="0%" y1="0%" x2="100%" y2="0%"><stop stop-color="#d2a383"/><stop offset=".18" stop-color="#e6b797"/><stop offset=".46" stop-color="#f2cbaa"/><stop offset=".79" stop-color="#e6b99b"/><stop offset="1" stop-color="#d1a281"/></linearGradient>`;
    // Continue the original shins into the painted toe box. Their bottom
    // is under the painted vamp, keeping a crossing ribbon visible over the instep.
    const visible=side=>phase!=='left'&&phase!=='right'||side===(phase==='left'?0:1);
    const shins = previous.rig.footX.map((x, side) => {
      if(!visible(side))return '';
      const shift = side ? 1.2 : -1.2;
      return `<path transform="translate(${x} 0)" d="M-11.1 624Q-10.9 640 -10.8 650Q-11.2 655 ${-10.8+shift} 662Q${-10.6+shift} 672 ${shift} 674Q${11+shift} 672 ${11+shift} 662Q10.6 654 11 649Q11.4 638 11.6 624Z" fill="url(#${prefix}-skin)"/>`;
    }).join('');
    const pair = previous.rig.footX.map((x, side) => {
      if(!visible(side))return '';
      const foot = side ? 'right' : 'left';
      const direction = side ? 1 : -1;
      const skew = boot ? .030 : .065;
      return `<g data-foot="${foot}" id="shoe-${foot}" data-sole="${sole}" transform="translate(${x} ${sole-height}) matrix(${direction} 0 ${skew*direction} 1 0 0) scale(${width/100} ${height/100}) translate(-50 0)"><g mask="url(#${prefix}-front)">${paint}</g></g>`;
    }).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 362 724" aria-hidden="true"><defs>${front}${skin}${dye}</defs>${shins}${pair}</svg>`;
  }
  function handlesLayerTint(kind, index) {
    return (kind === 'shoes' && !!artFor(index)) || !!previous.handlesLayerTint?.(kind, index);
  }
  window.PrincessData = Object.freeze({
    ...previous, layerAssets, renderLayer, handlesLayerTint, shoeIsBoot: index => boots.has(index)
  });
})();
