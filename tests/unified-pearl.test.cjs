'use strict';
const fs=require('node:fs'),path=require('node:path'),test=require('node:test'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
const css=read('assets/seyveo-2030/unified-pearl.css'),index=read('index.html'),chat=read('sayvi-chat-new.html');
test('the first material layer is shared by the app and embedded/direct Sayvi',()=>{
 for (const html of [index,chat]){
  const sheets=[...html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)];
  assert.match(sheets[0][1],/unified-pearl\.css\?v=/);
 }
 assert.match(index,/@layer svPearlFoundation,svPorcelain,/);
 assert.match(css,/--sv-porcelain-page:#fbf6f4;\s*--sv-porcelain-rgb:251,246,244/);
});
test('light routes and the scroll chrome derive from one page token',()=>{
 for(const token of ['sv-surface','sv-edge','sv-paper','sv-route','sv-route-edge','sv-chrome-paper','sv-frost-header','sv-frost-dock','sv-doc-home-bg','sv-doc-polish-page','sv-contact-paper','med-paper','vin-page']){
  assert.ok(css.includes('--'+token+':var(--sv-porcelain-page)!important'),token);
 }
 assert.match(css,/:root\[data-theme=light\]/);
 assert.match(css,/@media \(forced-colors:none\)/);
});
test('the system bars and PWA startup use the exact same base',()=>{
 const manifest=JSON.parse(read('manifest.webmanifest'));
 assert.equal(manifest.background_color,'#fbf6f4');
 assert.equal(manifest.theme_color,'#fbf6f4');
 assert.match(index,/<meta name="theme-color" content="#fbf6f4" data-android-light="#fbf6f4">/);
 assert.match(index,/const edge=theme==='dark'\?'#062529':pearl/);
 assert.match(chat,/isLight\?\(getComputedStyle\(document.documentElement\).getPropertyValue\('--sv-porcelain-page'\)/);
});
test('special scenes are not flattened into the day material',()=>{
 assert.match(css,/\.s30-home\[data-s30-scene=night\]/);
 assert.match(css,/\.sv-music-player-open\[data-s30-player-theme=dark\]/);
 assert.match(css,/\.sv-listening-ambient:has\(#svWatchGallery\.is-power-saver\[open\]\)/);
 assert.match(css,/html\.sv-health-night,html\.sv-health-night body\{background:#04203a!important/);
 assert.doesNotMatch(css,/iframe\s*\{|canvas\s*\{|img\s*\{/);
});
