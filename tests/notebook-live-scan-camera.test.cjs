const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../assets/seyveo-scan-camera.js'),'utf8');
const window={};vm.runInNewContext(source,{window});
const stable=window.SEYVEO_SCAN_CAMERA.stableCorners;
test('autocapture accepts still corners, not movement or incomplete detection',()=>{
 const a=[{x:.2,y:.1},{x:.8,y:.1},{x:.8,y:.9},{x:.2,y:.9}];
 assert.equal(stable(a,a.map(p=>({x:p.x+.01,y:p.y}))),true);
 assert.equal(stable(a,a.map(p=>({x:p.x+.05,y:p.y}))),false);
 assert.equal(stable(a,null),false);assert.equal(stable(a,a.slice(1)),false);
});
test('camera has no audio or remote OCR upload, and releases every track',()=>{
 assert.match(source,/getUserMedia\(\{video:\{facingMode:\{ideal:'environment'\}[\s\S]*?audio:false\}\)/);
 assert.match(source,/for\(const track of candidate\?\.getTracks\?\.\(\)\|\|\[\]\)try\{track\.stop\(\)/);
 assert.match(source,/if\(token!==epoch\|\|!active\|\|!dialog\.open\)\{release\(candidate\);return\}/);
 assert.match(source,/stable>=4&&now-stableSince>=700/);
 assert.match(source,/root\.SEYVEO_SCAN_AUTO\?\.detect/);
 assert.doesNotMatch(source,/fetch\(|XMLHttpRequest|sendBeacon/);
});
