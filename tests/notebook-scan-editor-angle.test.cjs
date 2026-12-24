const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
const scan=read('assets/notebook-scan.js'),css=read('assets/seyveo-notebook-signature.css');
test('Arbitrary rotation preserves all source pixels and 90 degree rotation swaps dimensions',()=>{
 const start=scan.indexOf('function rotationSize('),end=scan.indexOf('async function raster(',start);
 const f=vm.runInNewContext(scan.slice(start,end)+'\nrotationSize');
 const old=f(800,1100,90);assert.equal(old.w,1100);assert.equal(old.h,800);
 const next=f(800,1100,7);assert.ok(next.w>800&&next.h>1100);
 assert.equal(f(800,1100,-7).w,next.w);
 assert.match(scan,/ctx\.fillRect\(0,0,out\.width,out\.height\);ctx\.translate\(out\.width\/2,out\.height\/2\)/);
});
test('Manual angle preview is reversible and blocks save until applied',()=>{
 assert.match(scan,/preview\.style\.setProperty\('transform','rotate\('/);
 assert.match(scan,/clearAngle\(\);clearBrightness\(\);filterBase=filterOutput=null;\s*if\(remember&&selected\)/);
 assert.match(scan,/savePdfButton\.disabled=[^;]*\|\|!!angleDraft/);
 assert.match(scan,/saveImageButton\.disabled=[^;]*\|\|!!angleDraft/);
 assert.match(scan,/button\.disabled=!selected[^;]*\|\|!!angleDraft/);
 assert.match(scan,/autoStraighten\(\)/);
 assert.match(css,/#noteScanDialog\[open\]:is\(\[data-step=photo\],\[data-step=edit\]\) > :is\([^}]+position:fixed!important/);
});
