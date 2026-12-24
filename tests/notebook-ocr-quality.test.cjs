const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');const path=require('node:path');
const quality=require('../assets/seyveo-ocr-quality.js');
const window={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/seyveo-scan-auto.js'),'utf8'),{window});
test('adaptive boundaries recover dim white paper while rejecting uniform frames',()=>{
 const w=160,h=120,data=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=x>=25&&x<=135&&y>=18&&y<=102?120:42;if(x>40&&x<120&&[40,50,60,70,80].includes(y))v=50;let i=(y*w+x)*4;data[i]=data[i+1]=data[i+2]=v;data[i+3]=255}
 const q=window.SEYVEO_SCAN_AUTO.detect(data,w,h);assert.ok(q);assert.ok(Math.abs(q[0].x-25)<4);assert.ok(Math.abs(q[2].y-102)<4);
 const flat=new Uint8ClampedArray(w*h*4).fill(100);assert.equal(window.SEYVEO_SCAN_AUTO.detect(flat,w,h),null);
});
test('manual perspective corners accept convex geometry and reject crossed handles',()=>{
 const q=[{x:.05,y:.05},{x:.95,y:.02},{x:.96,y:.95},{x:.04,y:.92}];
 assert.equal(window.SEYVEO_SCAN_AUTO.validCorners(q),true);
 assert.equal(window.SEYVEO_SCAN_AUTO.validCorners([q[0],q[2],q[1],q[3]]),false);
});
test('OCR confidence and fragment count choose actual better reading, not fabricated text',()=>{
 const bad={data:{text:'в р о л о ж Ff и u : к Vv',confidence:38}},good={data:{text:'Изучение истории. Документ 2026.',confidence:91}};
 assert.equal(quality.assess(bad.data).low,true);assert.equal(quality.assess(good.data).needsRetry,false);
 assert.equal(quality.better(bad,good),good);assert.equal(quality.better(good,bad),good);
});
test('illumination normalization improves dark ink contrast without modifying the source',()=>{
 const a=new Uint8ClampedArray(40*40*4);for(let y=0;y<40;y++)for(let x=0;x<40;x++){const i=(y*40+x)*4,v=x>=18&&x<=20?80:150;a[i]=a[i+1]=a[i+2]=v;a[i+3]=255}
 const b=a.slice();quality.preparePixels(b,40,40);assert.ok(b[(20*40+5)*4]>a[(20*40+5)*4]);assert.ok(b[(20*40+5)*4]-b[(20*40+19)*4]>70);assert.equal(a[(20*40+19)*4],80);
});
