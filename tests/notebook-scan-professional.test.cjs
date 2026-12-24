const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const quality=require('../assets/seyveo-scan-quality.js'),rectify=require('../assets/seyveo-scan-rectify.js');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
function image(w,h,mode){
 const data=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const p=(y*w+x)*4;
  let v=mode==='dark'?70:mode==='shade'?120+118*x/w:244;
  if(mode==='sharp'&&y%27>=8&&y%27<12&&x%15<9)v=30;
  if(mode==='blur')v=225-48*Math.exp(-((y%34-15)**2)/45);
  data[p]=data[p+1]=data[p+2]=v;data[p+3]=255;
 }
 return data;
}
test('Camera detects dark and blurred documents without rejecting blank paper',()=>{
 const w=400,h=480;
 assert.equal(quality.measure(image(w,h,'dark'),w,h).reason,'dark');
 assert.equal(quality.measure(image(w,h,'blur'),w,h).reason,'blur');
 assert.equal(quality.measure(image(w,h,'sharp'),w,h).ok,true);
 assert.equal(quality.measure(image(w,h,'blank'),w,h).ok,true);
 assert.equal(quality.measure(image(w,h,'shade'),w,h).uneven,true);
});
function lines(w,h,bend,tilt){
 const ink=new Uint8Array(w*h);
 for(let x=25;x<w-25;x++)for(let row=0;row<14;row++){
  const yc=52+row*32+Math.round(bend*Math.sin(x/w*Math.PI)+tilt*(x-w/2));
  if(x%13<9)for(let y=yc-2;y<=yc+2;y++)if(y>=0&&y<h)ink[y*w+x]=1;
 }
 return ink;
}
test('Text line geometry detects a four-degree tilt without disturbing aligned pages',()=>{
 const w=520,h=620;
 const flat=lines(w,h,0,0),tilted=lines(w,h,0,Math.tan(4*Math.PI/180));
 assert.equal(rectify.estimateRotation(flat,w,h).angle,0);
 assert.ok(Math.abs(rectify.estimateRotation(tilted,w,h).angle-4)<.6);
 assert.equal(rectify.estimateBend(flat,w,h),null);
 const curve=rectify.estimateBend(lines(w,h,14,0),w,h);
 assert.ok(curve&&curve.bend>=3);
 assert.ok(curve.offsets.every(Number.isFinite));
});
test('Automatic OCR keeps the photo open and image-only saving invalidates the run',()=>{
 const scan=read('assets/notebook-scan.js'),attachment=read('assets/seyveo-note-attachments.js'),ocr=read('assets/seyveo-ocr-quality.js');
 assert.match(scan,/if\(background\)\{\s*backgroundReady=true/);
 assert.match(scan,/if\(backgroundRunning\)\{session\+\+;backgroundReady=false;\}/);
 assert.match(scan,/PDF с поиском по тексту/);
 assert.match(scan,/await window\.SEYVEO_OCR_QUALITY\.recognize\(worker,source,\{pdf:true/);
 assert.match(ocr,/!evaluation\.needsRetry&&!lighting\?\.uneven&&!table/);
 assert.match(attachment,/id:'scan-source:'\+noteId,noteId,kind:'scan-source'/);
 assert.match(attachment,/filter\(entry=>entry\.kind!=='scan-source'\)/);
});

test('Table rows preserve missing cells instead of sliding prices into quantity columns',()=>{
 const make=(rows)=>({blocks:[{paragraphs:[{lines:rows.map((row,i)=>({words:row.map(([text,x])=>({text,bbox:{x0:x,x1:x+text.length*8,y0:i*35+10,y1:i*35+24}}))}))}]}]});
 const ocr=require('../assets/seyveo-ocr-quality.js');
 const rows=[[['Товар',10],['Количество',200],['Цена',400]],[['Микрофон',10],['12500',400]],[['Наушники',10],['8900',400]],[['Кабель',10],['10',200],['350',400]]];
 const result=ocr.tableText(make(rows));
 assert.match(result,/Микрофон\t\t12500/);
 assert.match(result,/Кабель\t10\t350/);
 assert.equal(ocr.tableText(make([[['Обычный',10],['текст',80]],[['Другая',10],['строка',70]],[['Конец',10],['абзаца',60]]])),null);
});
