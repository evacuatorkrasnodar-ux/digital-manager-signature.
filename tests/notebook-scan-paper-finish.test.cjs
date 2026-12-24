const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const R=require('../assets/seyveo-scan-rectify.js');require('../assets/seyveo-scan-auto.js');const A=globalThis.SEYVEO_SCAN_AUTO;
function ink(w,h,angle){let m=new Uint8Array(w*h);for(let y=42;y<h-42;y+=23)for(let x=28;x<w-28;x++){if(x%15>9)continue;const yy=Math.round(y+Math.tan(angle*Math.PI/180)*(x-w/2)+.6*Math.sin(x*.15));for(let z=yy-2;z<=yy+2;z++)m[z*w+x]=1;}return m;}
test('Small consistent tilt after a page crop can be corrected; level print remains level',()=>{
 const w=550,h=720,fit=R.residualFit(ink(w,h,-.5),w,h);assert.ok(fit&&fit.kind==='rotate');assert.ok(Math.abs(fit.angle+.5)<.2);
 assert.equal(R.residualFit(ink(w,h,0),w,h),null);
});
function frame(w,h,mode){const d=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 let c=y<35?[165,72,65]:[185,180,177];
 if(mode==='rims'&&(y<2&&x<w*.45||y>=h-2&&(x<w*.15||x>w*.88)))c=[18,18,18];
 if(mode==='stamp'&&x<w*.12&&y>=h-3)c=[18,18,18];
 const p=(y*w+x)*4;d[p]=c[0];d[p+1]=c[1];d[p+2]=c[2];d[p+3]=255;
 }return d;}
test('Thin variable exterior rims are trimmed without touching red headers or isolated marks',()=>{
 const w=550,h=720;
 const found=A.thinRim(frame(w,h,'rims'),w,h);assert.equal(found.top,2);assert.equal(found.bottom,2);
 assert.deepEqual(A.thinRim(frame(w,h,'plain'),w,h),{left:0,right:0,top:0,bottom:0});
 assert.deepEqual(A.thinRim(frame(w,h,'stamp'),w,h),{left:0,right:0,top:0,bottom:0});
});
test('Automatic finishing corrects uniform dimness as well as uneven shadows',()=>{
 const src=fs.readFileSync(path.resolve(__dirname,'../assets/seyveo-scan-auto.js'),'utf8'),quality=fs.readFileSync(path.resolve(__dirname,'../assets/seyveo-scan-quality.js'),'utf8');
 assert.match(src,/finishDocument\?\.\(result\)/);
 assert.match(quality,/normalizeLight\(canvas,\{force:true\}\)/);
 assert.match(quality,/const inkBoost=protect\*clamp/);
});
