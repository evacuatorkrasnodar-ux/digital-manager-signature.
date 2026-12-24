const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
require('../assets/seyveo-scan-auto.js');const scan=globalThis.SEYVEO_SCAN_AUTO;
const w=480,h=580,pts=[{x:85,y:50},{x:412,y:110},{x:350,y:520},{x:45,y:470}];
function pixels(){const rgba=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const inside=pts.every((a,i)=>{const b=pts[(i+1)%4];return (b.x-a.x)*(y-a.y)-(b.y-a.y)*(x-a.x)>=0});
 const j=(y*w+x)*4,v=inside?231:31;rgba[j]=rgba[j+1]=rgba[j+2]=v;rgba[j+3]=255;
 }return rgba;}
const norm=q=>q.map(p=>({x:p.x/(w-1),y:p.y/(h-1)}));
const error=q=>q.reduce((s,v,i)=>s+Math.hypot(v.x*(w-1)-pts[i].x,v.y*(h-1)-pts[i].y),0)/4;
test('Still-frame boundary refinement corrects drift without guessing page content',()=>{
 const bad=norm(pts.map((v,i)=>({x:v.x+[8,-9,-6,7][i],y:v.y+[9,10,-8,-6][i]})));
 const corrected=scan.refineCorners(pixels(),w,h,bad);
 assert.ok(scan.validCorners(corrected));assert.ok(error(corrected)<error(bad)*.35,`error ${error(corrected)} instead of ${error(bad)}`);
});
test('Uniform image cannot invent new boundaries',()=>{
 const blank=new Uint8ClampedArray(w*h*4).fill(180),q=norm(pts);
 const found=scan.refineCorners(blank,w,h,q);assert.ok(error(found)<1e-5);
});
test('Default format is A4 and format selection no longer crops the source',()=>{
 const js=fs.readFileSync(path.resolve(__dirname,'../assets/notebook-scan.js'),'utf8');
 assert.match(js,/let pageFormat='a4'/);assert.match(js,/aspect.value=pageFormat/);assert.match(js,/paper:f\?\.mm/);
 assert.match(js,/const input=scanSource\|\|source/);assert.match(js,/pageFormat=aspect.value;shareCache=null/);
});

test('A4/A5 PDF pages preserve source proportions and remain editable',async()=>{
 global.window=global;require('../assets/seyveo-docs-export.js');const api=global.SEYVEO_DOCS_EXPORT;
 const jpegBytes=Uint8Array.of(255,216,255,217);
 for(const [paper,box] of [[[210,297],[595.276,841.89]],[[148,210],[419.528,595.276]]]){
  const pdf=api.pdfFromJpegs([{width:763,height:1002,jpegBytes,paper}]);
  const str=await pdf.text();assert.ok(str.includes('/MediaBox [0 0 '+box.join(' ')+']'));
  const [page]=await api.readScanPdf(pdf);assert.deepEqual(page.pagePoints,box);
  assert.deepEqual(page.jpegBytes,jpegBytes);
  assert.ok((await api.pdfFromJpegs([page]).text()).includes('/MediaBox [0 0 '+box.join(' ')+']'));
 }
 const legacy=api.pdfFromJpegs([{width:763,height:1002,jpegBytes}]);assert.equal((await api.readScanPdf(legacy))[0].pagePoints,undefined);
});
