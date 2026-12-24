const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const rectify=require('../assets/seyveo-scan-rectify.js'),w=600,h=800;
function ink(mode){const d=new Uint8Array(w*h);for(let y0=55;y0<h-50;y0+=29){
 const a=mode==='fan'?5-10*y0/h:mode==='tilt'?2.8:0;
 for(let x=45;x<w-45;x++){if(x%15>9)continue;const y=Math.round(y0+Math.tan(a*Math.PI/180)*(x-w/2));for(let z=y-2;z<=y+2;z++)d[z*w+x]=1;}}return d;}
test('Residual text correction distinguishes aligned, inclined and fanned baselines',()=>{
 assert.equal(rectify.residualFit(ink('flat'),w,h),null);
 const tilt=rectify.residualFit(ink('tilt'),w,h);assert.equal(tilt.kind,'rotate');assert.ok(Math.abs(tilt.angle-2.8)<.4);
 const fan=rectify.residualFit(ink('fan'),w,h);assert.equal(fan.kind,'fan');assert.ok(fan.angles[0]>2&&fan.angles[2]<-2);
});
test('Capture attempts a higher resolution still and never passes stale video corners',()=>{
 const js=fs.readFileSync(path.resolve(__dirname,'../assets/seyveo-scan-camera.js'),'utf8');
 assert.match(js,/camera.takePhoto\(\)/);assert.match(js,/if\(hasLiveBounds&&!boundaries\)return null/);
 assert.match(js,/stop\(\);onCapture\(file,still.boundaries\)/);assert.match(js,/stop\(\);onCapture\(file,bounds\)/);
 assert.match(js,/bitmap\?\.close\?\.\(\)/);
});
