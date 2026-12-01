/* Scene indices are also used by saved looks and albums. Append new places after the old catalog. */
(() => {
  'use strict';
  const previous = window.PrincessData;
  const places = [
    ['桃溪花渡', '水乡', '#f1d7ca', .54], ['燕子纸鸢坊', '手作', '#e2d5b9', .49],
    ['青瓷小窑', '手作', '#c5d7ca', .51], ['敦煌月牙泉', '塞外', '#ecd4ae', .53],
    ['云海松台', '山川', '#cfdad8', .50], ['桂香书院', '书院', '#e8d7ac', .51],
    ['海港归帆', '海港', '#c8dce1', .52], ['雪窗暖阁', '冬日', '#e3c9c4', .52],
    ['山村梯田', '田园', '#c5d7b4', .51], ['流萤溪谷', '夏夜', '#c2ced6', .53],
    ['竹影棋亭', '竹园', '#c7d5b7', .55, 'v4.11'], ['杏花水巷', '江南', '#ecd0c6', .55, 'v4.11']
  ];
  const scene = previous.scene.concat(places.map(([name, era, color, focusY, edition]) => ({name, era, color, focusY, edition})));
  const start = previous.scene.length;
  const added = places.map((_, i) => start + i);
  const favorites = [3, previous.defaultLook.scene, 6];
  const older = previous.orderedIndices('scene').filter(i => !favorites.includes(i));
  const sceneOrder = [...added.slice(-2), added[0], ...favorites, ...added.slice(1,-2), ...older];
  function orderedIndices(kind, group) {
    return kind === 'scene' ? sceneOrder.slice() : previous.orderedIndices(kind, group);
  }
  const outingDestinations = [...added, ...previous.orderedIndices('scene')];
  window.PrincessData = Object.freeze({...previous, scene, orderedIndices, outingDestinations});
})();
