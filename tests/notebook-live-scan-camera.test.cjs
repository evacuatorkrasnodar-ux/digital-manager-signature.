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
 assert.match(source,/stable>=4&&now-stableSince>=620/);
 assert.match(source,/root\.SEYVEO_SCAN_AUTO\?\.detect/);
 assert.doesNotMatch(source,/fetch\(|XMLHttpRequest|sendBeacon/);
});

test('The outline tracks new actual frames and holds briefly without permitting capture on a miss',()=>{
 const smooth=window.SEYVEO_SCAN_CAMERA.smoothCorners;
 const a=[{x:.2,y:.1},{x:.8,y:.1},{x:.8,y:.9},{x:.2,y:.9}],b=a.map(p=>({x:p.x+.04,y:p.y}));
 assert.ok(smooth(a,b)[0].x>a[0].x&&smooth(a,b)[0].x<b[0].x);
 assert.equal(smooth(null,b),b);
 assert.match(source,/observed=null;resetStability\(\)/);
 assert.match(source,/stage\.dataset\.tracking='hold'/);
 assert.match(source,/onCapture\(file,bounds\)/);
});
test('Actual camera entry is an explicit button and native capture is only a fallback',()=>{
 const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
 const html=read('index.html'),scan=read('assets/notebook-scan.js'),auto=read('assets/seyveo-scan-auto.js'),launch=read('assets/seyveo-notebook-launch.js');
 assert.match(html,/<button id="svScanLiveLaunch" type="button"/);
 assert.match(scan,/\$\('svScanLiveLaunch'\)\?\.addEventListener\('click'/);
 assert.match(scan,/onCapture:\(file,corners\)=>\{restoreCameraStep\(\);void select\(file,\{liveCorners:corners\}\);\}/);
 assert.match(auto,/validCorners\(options\.liveCorners\)/);
 assert.match(launch,/scanner\.openCamera\(\)/);
 assert.doesNotMatch(scan,/if\(!liveCamera\|\|!window\.SEYVEO_SCAN_CAMERA\.available\(\)\)\{camera\?\.click/);
});

test('The torch uses the shared header and status no longer overlays the document',()=>{
 const css=fs.readFileSync(path.join(__dirname,'../assets/seyveo-notebook-signature.css'),'utf8');
 assert.match(source,/torch\.id='svScanTorch';dialog\.insertBefore\(torch,stage\)/);
 assert.match(source,/stage\.insertBefore\(status,stage\.querySelector\('\.sv-live-scan-controls'\)\)/);
 assert.match(css,/#noteScanDialog\[open\]\[data-step=camera\] > #svScanTorch:not\(\[hidden\]\)\{[\s\S]*?top:var\(--sv-note-header-top\)/);
 assert.match(css,/#svLiveScanCamera > \.sv-live-scan-status\{[\s\S]*?position:relative!important/);
});
