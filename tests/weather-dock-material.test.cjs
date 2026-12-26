const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const dir='assets/seyveo-2030/';
const css=read(dir+'interface.css');
const block=selector=>css.slice(css.indexOf(selector),css.indexOf('}',css.indexOf(selector))+1);

test('day and night weather ceramics use the approved native Home stills',()=>{
 assert.match(block('.s30-art .s30-day::after{'),/sayvi-home-dock-matte\.webp/);
 assert.match(block('.s30-art .s30-night::after{'),/sayvi-home-dock-glossy\.webp/);
 for(const name of ['matte','glossy'])assert.equal(fs.readFileSync(path.join(root,dir+'sayvi-home-dock-'+name+'.webp')).subarray(8,12).toString(),'WEBP');
});
test('surface masks keep the city layer and golden dial independent',()=>{
 assert.match(block('.s30-art .s30-day::after{'),/city-porcelain-mask\.svg/);
 assert.match(block('.s30-art .s30-night::after{'),/city-night-porcelain-mask\.svg/);
 assert.match(block('.s30-art .s30-day::before,.s30-art .s30-night::before{'),/city-emerald-mask\.svg/);
 assert.match(block('\n .s30-art .s30-night::before{'),/city-night-emerald-mask\.svg/);
 for(const name of ['city-emerald-mask.svg','city-night-emerald-mask.svg','city-night-porcelain-mask.svg']) assert.match(read(dir+name),/<path d=/);
 assert.match(css,/\.s30-weather-shell\{/);
 assert.match(css,/\.s30-time-dial>svg/);
});
test('entry point invalidates the previous weather material cache',()=>{
 assert.match(read('index.html'),/interface\.css\?v=[^"]*weather-dock-material-v1/);
});
