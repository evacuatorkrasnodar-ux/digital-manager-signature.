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
 assert.match(source,/await finish\(file,bounds\)/);
});
test('Actual camera entry is an explicit button and native capture is only a fallback',()=>{
 const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
 const html=read('index.html'),scan=read('assets/notebook-scan.js'),auto=read('assets/seyveo-scan-auto.js'),launch=read('assets/seyveo-notebook-launch.js');
 assert.match(html,/<button id="svScanLiveLaunch" type="button"/);
 assert.match(scan,/\$\('svScanLiveLaunch'\)\?\.addEventListener\('click'/);
 assert.match(scan,/onCapture:\(file,corners\)=>\{const intent=cameraIntent;restoreCameraStep\(\);void select\(file,\{liveCorners:corners,append:intent==='append'\}\);\}/);
 assert.match(auto,/validCorners\(options\.liveCorners\)/);
 assert.match(launch,/scanner\.openCamera\(\)/);
 assert.doesNotMatch(scan,/if\(!liveCamera\|\|!window\.SEYVEO_SCAN_CAMERA\.available\(\)\)\{camera\?\.click/);
});

test('The torch uses the shared header and status no longer overlays the document',()=>{
 const css=fs.readFileSync(path.join(__dirname,'../assets/seyveo-notebook-signature.css'),'utf8');
 assert.match(source,/torch\.id='svScanTorch';dialog\.insertBefore\(torch,stage\)/);
 assert.match(source,/previewArea\.append\(view,status\)/);
 assert.match(css,/#noteScanDialog\[open\]\[data-step=camera\] > #svScanTorch:not\(\[hidden\]\)\{[\s\S]*?top:var\(--sv-note-header-top\)/);
 assert.match(css,/#svLiveScanCamera \.sv-live-scan-preview-area > \.sv-live-scan-status\{[\s\S]*?position:relative!important/);
});

test('The viewport fits its source region without stretching in portrait and landscape',()=>{
 const fit=window.SEYVEO_SCAN_CAMERA.fitFrame;
 for(const [w,h,W,H] of [[1440,1080,360,600],[1080,1440,360,600],[1080,1920,360,500],[1920,1080,720,280]]){
  const box=fit(w,h,W,H);assert.ok(Math.abs(box.width/box.height-w/h)<.00001);
  assert.ok(box.width<=W+.01&&box.height<=H+.01);
  assert.ok(Math.abs(box.width-W)<.01||Math.abs(box.height-H)<.01);
 }
 assert.equal(fit(0,0,320,500),null);
 assert.match(source,/video\.addEventListener\('resize',scheduleFit\)/);
 assert.match(source,/fitFrame\(upright\?210:297,upright\?297:210,w\*\.86,h\*\.86\)/);
 assert.match(source,/aspectRatio:\{ideal:portrait \? \.75 : 4\/3\}/);
});

test('Android horizontal stream on an upright phone uses the same center frame for preview and capture',()=>{
 const crop=window.SEYVEO_SCAN_CAMERA.visibleFrame;
 const wide=crop(1440,1080,true);
 assert.equal(wide.x,315);assert.equal(wide.y,0);assert.equal(wide.width,810);assert.equal(wide.height,1080);assert.equal(wide.cropped,true);
 const upright=crop(1080,1440,true);assert.equal(upright.width,1080);assert.equal(upright.height,1440);assert.equal(upright.cropped,false);
 const landscape=crop(1440,1080,false);assert.equal(landscape.x,0);assert.equal(landscape.width,1440);assert.equal(landscape.cropped,false);
 assert.equal(crop(0,0,true),null);
 assert.match(source,/ctx\.drawImage\(video,source\.x,source\.y,W,H,0,0,w,h\)/);
 assert.match(source,/qualityCtx\.drawImage\(video,source\.x,source\.y,W,H/);
 assert.match(source,/canvas\.getContext\('2d'\)\.drawImage\(video,source\.x,source\.y,source\.width,source\.height/);
 assert.match(source,/frameKey===keyOf\(source\)&&observed/);
 assert.match(source,/stableCorners\(liveBounds,boundaries,\.12\)/);
});

test('manual shutter lights locally without changing automatic capture',()=>{
 assert.match(source,/shutter\.addEventListener\('click',\(\)=>\{delete stage\.dataset\.shutterPressed;void take\(true\);\}\)/);
 assert.match(source,/shutter\.addEventListener\('pointerdown'/);
 assert.match(source,/stage\.dataset\.shutterPressed='true'/);
 assert.match(source,/if\(manual\)stage\.dataset\.shutterFlash='true'/);
 assert.match(source,/const remaining=220-\(performance.now\(\)-flashStarted\)/);
 assert.match(source,/delete stage\.dataset\.shutterFlash/);
 assert.match(source,/stable>=4&&now-stableSince>=620\)void take\(\)/);
 const css=fs.readFileSync(path.join(__dirname,'../assets/seyveo-notebook-signature.css'),'utf8');
 assert.match(css,/svShutterLight \.48s ease-out both/);
 assert.match(css,/stroke:#fff!important;filter:none!important/);
 assert.match(css,/radial-gradient\(circle at 50% 49%,#fff 0%,#fff 72%/);
 assert.match(css,/data-shutter-pressed=true/);
});
