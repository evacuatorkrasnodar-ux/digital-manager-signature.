const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const quality=require('../assets/seyveo-scan-quality.js');
test('Soft monochrome keeps faint narrow ink in different lighting, without binary clipping',()=>{
 const w=400,h=480,p=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const paper=125+110*x/w,ink=y%28>=9&&y%28<=11&&x>15&&x<w-15&&x%15<9,v=paper-(ink?24:0),k=(y*w+x)*4;
  p[k]=v+6;p[k+1]=v;p[k+2]=v-5;p[k+3]=255;
 }
 quality.monochromePixels(p,w,h);
 const val=(x,y)=>p[(y*w+x)*4];
 for(const x of [30,180,360]){assert.ok(val(x,5)-val(x,10)>30);assert.ok(val(x,5)>215);}
 assert.ok(p.some((v,i)=>i%4!==3&&v>0&&v<220));
 for(let k=0;k<p.length;k+=4)assert.equal(p[k],p[k+1]),assert.equal(p[k],p[k+2]);
});
test('Brightness previews while dragging and commits real pixels on release; background OCR can be interrupted',()=>{
 const src=fs.readFileSync(path.resolve(__dirname,'../assets/notebook-scan.js'),'utf8');
 assert.match(src,/preview\.style\.setProperty\('filter','brightness\('/);
 assert.match(src,/range\.addEventListener\('change',\(\)=>void commit\(\)\)/);
 assert.match(src,/raster\(\{adjust:'exposure',value:v,sourceBase:base\}\)/);
 assert.match(src,/function interruptBackground\(\)/);
 assert.match(src,/if\(activeOcrRun===token\)/);
 assert.doesNotMatch(src,/l>155\?255:0/);
});
