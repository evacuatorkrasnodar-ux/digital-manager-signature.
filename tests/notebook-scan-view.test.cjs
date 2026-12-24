const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const V=require('../assets/seyveo-scan-view.js');
test('Zoom remains anchored at the two fingers instead of jumping to the center',()=>{
 let start={scale:1,x:0,y:0,rotation:0};let a=V.anchored(start,2,0,{x:40,y:20},{x:55,y:25});assert.deepEqual(a,{scale:2,rotation:0,x:-25,y:-15});
 let b=V.anchored({scale:2,x:0,y:0,rotation:0},2,90,{x:40,y:0},{x:40,y:0});assert.ok(Math.abs(b.x-40)<.001&&Math.abs(b.y+40)<.001);
});
test('Panning cannot lose a page completely; rotation wraps normally',()=>{
 const s=V.bounded({scale:3,x:9999,y:-9999,rotation:0},{w:300,h:450},{w:300,h:400});assert.equal(s.x,300);assert.equal(s.y,-375);
 assert.equal(V.normalizeAngle(190),-170);
 assert.equal(V.effectiveScale({scale:1,rotation:90},{w:300,h:450},{w:300,h:400}),.75);
});
test('View-only zoom does not edit raster and a pending rotation blocks save until Apply',()=>{
 const js=fs.readFileSync(path.resolve(__dirname,'../assets/notebook-scan.js'),'utf8'),view=fs.readFileSync(path.resolve(__dirname,'../assets/seyveo-scan-view.js'),'utf8');
 assert.match(view,/anchorView\(g.start,scale,angle,g.initial.mid,now.mid\)/);
 assert.match(view,/onApply\(angle\)/);
 assert.match(js,/onApply:degrees=>\{interruptBackground\(\);clearAngle\(\);clearBrightness\(\);void raster\(\{angle:degrees\}\)/);
 assert.match(js,/savePdfButton\.disabled=[^;]*scanView\?\.pending\(\)/);
 assert.match(js,/saveImageButton\.disabled=[^;]*scanView\?\.pending\(\)/);
 assert.match(js,/button\.disabled=!selected[^;]*scanView\?\.pending\(\)/);
});
