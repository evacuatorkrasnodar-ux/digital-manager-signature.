/* Local OCR preparation and evidence-based retry. No generated corrections:
   every character returned comes from an actual OCR pass. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.SEYVEO_OCR_QUALITY=api;
})(typeof window==='object'?window:globalThis,function(){
 'use strict';
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 function assess(data){
  const text=String(data?.text||'').trim(),confidence=Number(data?.confidence);
  const tokens=text.match(/[\p{L}\p{N}]+/gu)||[],letters=tokens.join('').length;
  const singles=tokens.filter(t=>t.length===1).length/(tokens.length||1);
  const mixed=tokens.filter(t=>/[А-Яа-яЁё]/.test(t)&&/[A-Za-z]/.test(t)).length/(tokens.length||1);
  const punctuation=(text.match(/[^\p{L}\p{N}\s.,:;!?()«»"№%+\-–—/]/gu)||[]).length/(text.length||1);
  const conf=Number.isFinite(confidence)?clamp(confidence,0,100):65;
  const score=letters?conf-25*singles-22*mixed-30*punctuation:-100;
  const needsRetry=!letters||conf<77||singles>.40||mixed>.16||punctuation>.13;
  return {letters,confidence:conf,score,needsRetry,low:!letters||conf<55||score<49};
 }
 // A table often arrives from OCR as separate columns. Reassemble only
 // short cells with repeated horizontal alignment; ordinary paragraphs and
 // multi-column prose keep the engine's original reading order.
 function tableText(data){
  const words=[];
  for(const block of data?.blocks||[])for(const para of block.paragraphs||[])for(const line of para.lines||[])for(const word of line.words||[]){
   const b=word.bbox,t=String(word.text||'').trim();
   if(t&&b&&[b.x0,b.y0,b.x1,b.y1].every(Number.isFinite)&&b.x1>b.x0&&b.y1>b.y0)words.push({t,x:b.x0,right:b.x1,y:(b.y0+b.y1)/2,h:b.y1-b.y0});
  }
  if(words.length<8)return null;
  const median=v=>{const a=v.slice().sort((x,y)=>x-y);return a[Math.floor(a.length/2)]||1};
  const height=median(words.map(w=>w.h)),unit=median(words.map(w=>(w.right-w.x)/Math.max(1,w.t.length)));
  words.sort((a,b)=>a.y-b.y);const rows=[];
  for(const w of words){let row=rows[rows.length-1];if(!row||Math.abs(row.y-w.y)>height*.6){row={y:w.y,words:[]};rows.push(row)}row.words.push(w);}
  const sets=rows.map(row=>{
   row.words.sort((a,b)=>a.x-b.x);const cells=[];
   for(const w of row.words){const last=cells[cells.length-1];if(!last||w.x-last.right>Math.max(unit*3.1,height*1.14)){cells.push({x:w.x,right:w.right,t:w.t});}else{last.t+=' '+w.t;last.right=Math.max(last.right,w.right)}}
   return cells;
  });
  const eligible=sets.filter(c=>c.length>=2&&c.length<=8&&c.every(v=>v.t.length<=45)&&c.some(v=>/\d/.test(v.t)));
  if(eligible.length<3||eligible.length<sets.length*.64)return null;
  const clusters=[];
  for(const cells of eligible)for(const c of cells){let cluster=clusters.find(v=>Math.abs(v.x-c.x)<=Math.max(unit*3,height*.9));if(!cluster){cluster={x:c.x,count:0};clusters.push(cluster)}cluster.count++;}
  let anchors=clusters.filter(c=>c.count>=Math.max(3,Math.ceil(eligible.length*.65))).sort((a,b)=>a.x-b.x);
  if(anchors.length<2||anchors.length>8)return null;
  if(eligible.filter(c=>c.filter(v=>anchors.some(a=>Math.abs(a.x-v.x)<=Math.max(unit*3,height*.9))).length>=2).length<eligible.length*.8)return null;
  const tolerance=Math.max(unit*3,height*.9),header=sets[0];
  if(header.length>anchors.length&&header.length<=8&&anchors.every(a=>header.some(v=>Math.abs(a.x-v.x)<=tolerance)))anchors=header.map(v=>({x:v.x}));
  return sets.map(c=>{
   if(c.length<2)return c.map(v=>v.t).join(' ');
   const cells=new Array(anchors.length).fill('');
   for(const v of c){
    let idx=0;for(let i=1;i<anchors.length;i++)if(Math.abs(v.x-anchors[i].x)<Math.abs(v.x-anchors[idx].x))idx=i;
    if(Math.abs(v.x-anchors[idx].x)>tolerance)return c.map(v=>v.t).join('\t');
    cells[idx]+=(cells[idx]?' ':'')+v.t;
   }
   return cells.join('\t');
  }).join('\n');
 }
 function better(a,b){
  if(!a)return b;if(!b)return a;
  const aa=assess(a.data),bb=assess(b.data),coverage=Math.max(aa.letters,bb.letters,1);
  // A tiny high-confidence fragment must not routinely beat a readable full page.
  const value=q=>q.score-16*(1-q.letters/coverage);
  return value(bb)>value(aa)?b:a;
 }
 function preparePixels(pixels,w,h){
  const count=w*h,gray=new Uint8Array(count),stride=w+1,integral=new Uint32Array(stride*(h+1));
  for(let y=0;y<h;y++){
   let row=0;
   for(let x=0;x<w;x++){
    const i=y*w+x,p=i*4;
    const g=(77*pixels[p]+150*pixels[p+1]+29*pixels[p+2]+128)>>8;
    gray[i]=g;row+=g;integral[(y+1)*stride+x+1]=integral[y*stride+x+1]+row;
   }
  }
  const radius=Math.max(8,Math.min(64,Math.round(Math.min(w,h)*.025)));
  for(let y=0;y<h;y++){
   const y0=Math.max(0,y-radius),y1=Math.min(h,y+radius+1);
   for(let x=0;x<w;x++){
    const x0=Math.max(0,x-radius),x1=Math.min(w,x+radius+1),i=y*w+x,p=i*4;
    const sum=integral[y1*stride+x1]-integral[y0*stride+x1]-integral[y1*stride+x0]+integral[y0*stride+x0];
    const mean=sum/((y1-y0)*(x1-x0));
    // Flatten dim or uneven illumination while retaining antialiased letters.
    const v=gray[i],detail=mean-v;
    const left=gray[y*w+Math.max(0,x-1)],right=gray[y*w+Math.min(w-1,x+1)],up=gray[Math.max(0,y-1)*w+x],down=gray[Math.min(h-1,y+1)*w+x];
    const sharp=v-(left+right+up+down)/4;
    const result=clamp(235-2.65*detail+.62*sharp,0,255);
    pixels[p]=pixels[p+1]=pixels[p+2]=result;pixels[p+3]=255;
   }
  }
  return pixels;
 }
 async function prepare(file){
  if(!file?.size||typeof document==='undefined')return null;
  let url;
  try{
   url=URL.createObjectURL(file);
   const img=new Image();await new Promise((ok,fail)=>{img.onload=ok;img.onerror=fail;img.src=url});
   const W=img.naturalWidth,H=img.naturalHeight;if(!W||!H)return null;
   const scale=Math.min(1.7,2400/Math.max(W,H),Math.sqrt(4_200_000/(W*H)));
   const canvas=document.createElement('canvas');canvas.width=Math.max(2,Math.round(W*scale));canvas.height=Math.max(2,Math.round(H*scale));
   const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return null;
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const rectified=typeof window!=='undefined'&&window.SEYVEO_SCAN_RECTIFY?window.SEYVEO_SCAN_RECTIFY.straighten(canvas).canvas:canvas;
   const target=rectified.getContext('2d',{willReadFrequently:true});
   const image=target.getImageData(0,0,rectified.width,rectified.height);preparePixels(image.data,rectified.width,rectified.height);target.putImageData(image,0,0);
   return await new Promise(resolve=>rectified.toBlob(resolve,'image/png'));
  }catch{return null}finally{if(url)URL.revokeObjectURL(url)}
 }
 async function recognize(worker,file,{retainLines=true,pdf=false,current=()=>true,report=()=>{}}={}){
  async function pass(input,psm){
   if(!current())return null;
   await worker.setParameters?.({tessedit_pageseg_mode:String(psm),preserve_interword_spaces:'0'});
   if(!current())return null;
   return worker.recognize(input,{},pdf?{pdf:true,blocks:retainLines}:retainLines?{blocks:true}:undefined);
  }
  const first=await pass(file,3);
  if(!first||!current())return {result:first,original:first,quality:assess(first?.data),passes:1};
  const evaluation=assess(first.data);
  let lighting=null;try{lighting=typeof window!=='undefined'?await window.SEYVEO_SCAN_QUALITY?.inspect?.(file):null}catch{}
  const table=tableText(first.data);
  if(!evaluation.needsRetry&&!lighting?.uneven&&!table)return {result:first,original:first,quality:evaluation,passes:1};
  report(table?'Уточняем строки и столбцы таблицы…':'Улучшаем контраст и повторяем распознавание…');
  const prepared=table&&!lighting?.uneven?file:await prepare(file);
  if(!prepared||!current())return {result:first,original:first,quality:evaluation,passes:1};
  try{
   // A second segmentation choice helps dense text and low-contrast print.
   const second=await pass(prepared,table?6:evaluation.letters<16?11:6);
   let result=better(first,second);
   if(table&&second){const next=tableText(second.data),a=assess(first.data),b=assess(second.data);if(next&&b.letters>=a.letters&&b.confidence>=a.confidence-12&&next.split('\t').filter(Boolean).length>table.split('\t').filter(Boolean).length)result=second;}
   return {result,original:first,quality:assess(result?.data),passes:2};
  }catch{return {result:first,original:first,quality:evaluation,passes:1}}
 }
 return Object.freeze({assess,better,preparePixels,prepare,recognize,tableText});
});
