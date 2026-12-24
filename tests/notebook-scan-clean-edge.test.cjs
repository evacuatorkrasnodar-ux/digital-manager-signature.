const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
require('../assets/seyveo-scan-auto.js');const scan=globalThis.SEYVEO_SCAN_AUTO;
function frame(w,h,mode){
 const rgba=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let c=y<50?[140,55,47]:[226,221,210];
  if(mode==='band'&&(x<5||x>=w-7||y<6||y>=h-4))c=[20,21,19];
  if(mode==='stamp'&&x<10&&y>60&&y<120)c=[20,20,20];
  const i=(y*w+x)*4;rgba[i]=c[0];rgba[i+1]=c[1];rgba[i+2]=c[2];rgba[i+3]=255;
 }
 return rgba;
}
test('Padded dark background is trimmed but a red header and a local stamp are kept',()=>{
 assert.deepEqual(scan.darkMargins(frame(400,520,'band'),400,520),{left:5,right:7,top:6,bottom:4});
 assert.deepEqual(scan.darkMargins(frame(400,520,'plain'),400,520),{left:0,right:0,top:0,bottom:0});
 assert.deepEqual(scan.darkMargins(frame(400,520,'stamp'),400,520),{left:0,right:0,top:0,bottom:0});
});
test('Automatic detection recovers a coloured printed band instead of cropping it off',()=>{
 const w=300,h=400,rgba=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let c=[22,22,22];if(x>25&&x<w-25&&y>28&&y<h-28)c=y<62?[152,52,43]:[234,230,222];
  const i=(y*w+x)*4;rgba[i]=c[0];rgba[i+1]=c[1];rgba[i+2]=c[2];rgba[i+3]=255;
 }
 const q=scan.detect(rgba,w,h);assert.ok(q);assert.ok(q[0].y<36);assert.ok(q[0].x>=18&&q[0].x<=32);
});
test('View choices are simplified and color and black-and-white share the same unfiltered source',()=>{
 const text=fs.readFileSync(path.resolve(__dirname,'../assets/notebook-scan.js'),'utf8');
 assert.match(text,/crop:action\(rail,'Выравнивание'/);
 assert.match(text,/choose\('Цветной'/);assert.match(text,/choose\('Чёрно-белый'/);assert.match(text,/choose\('Оригинал'/);
 assert.match(text,/source===filterOutput&&filterBase\?filterBase:source/);
 assert.match(text,/sourceCanvas\(false,base\)/);
 assert.match(text,/if\(filtering\)\{filterBase=base;filterOutput=selected;\}/);
});
