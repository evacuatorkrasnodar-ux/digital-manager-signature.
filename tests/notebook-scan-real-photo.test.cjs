const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
require('../assets/seyveo-scan-auto.js');
const detector=globalThis.SEYVEO_SCAN_AUTO;
function frame(w,h,mode){
 const rgba=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4;let c=[27,26,25];
  if(mode==='uniform')c=[185,185,185];
  if(mode==='book'){
   if(x<26&&y>20&&y<h-21)c=[149,146,139];
   if(x>=26&&x<w-14&&y>=22&&y<h-20)c=y<48?[133,54,45]:[170,167,158];
   if(x>=36&&x<w-27&&y>=70&&y<h-35&&y%11<3&&x%15<12)c=[53,50,45];
  }
  rgba[i]=c[0];rgba[i+1]=c[1];rgba[i+2]=c[2];rgba[i+3]=255;
 }
 return rgba;
}
test('Coloured book page and facing page are separated by a supported edge fit',()=>{
 const w=270,h=360,r=detector.detect(frame(w,h,'book'),w,h);
 assert.ok(r);assert.ok(r[0].x>=17&&r[0].x<=32);assert.ok(r[0].y<=29);assert.ok(r[2].x>w*.90&&r[2].y>h*.88);
 assert.equal(detector.detect(frame(w,h,'uniform'),w,h),null);
});
const html=fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8');
test('Scan-specific writes preserve unrelated records, reject quota and do not evict records',()=>{
 const start=html.indexOf('function putScanNote(record)'),end=html.indexOf('// Explicit copy from Music',start);
 let rows=[{id:'health',text:'health',health:true},{id:'keep',text:'keep'}],fail=false;
 const {putScanNote}=vm.runInNewContext(html.slice(start,end)+'\n({putScanNote})',{
  NOTES_KEY:'test',localStorage:{getItem:()=>JSON.stringify(rows),setItem:(k,v)=>{if(fail)throw {name:'QuotaExceededError'};rows=JSON.parse(v);}},isHealthMeasurementNote:n=>n.health===true,window:{dispatchEvent(){}},Event:function(){}
 });
 const record={id:'scan',text:'Скан',scanDocument:true,paper:{photo:'test'}};
 assert.equal(putScanNote(record).ok,true);assert.deepEqual(rows.map(n=>n.id),['scan','health','keep']);
 fail=true;assert.equal(putScanNote({...record,id:'another'}).reason,'quota');assert.equal(rows.length,3);fail=false;
 rows=Array.from({length:100},(_,i)=>({id:String(i),text:'record'}));assert.equal(putScanNote(record).reason,'limit');assert.equal(rows.length,100);
});
test('Direct PDF destination uses personal encrypted document files and does not require OCR',()=>{
 const scan=fs.readFileSync(path.resolve(__dirname,'../assets/notebook-scan.js'),'utf8');
 assert.match(scan,/savePdfButton\.id='svScanSavePDF'/);
 assert.match(scan,/await files\.save\('personal',file,'scan'/);
 assert.match(scan,/maxSide of \[420,220,110\]/);
});
