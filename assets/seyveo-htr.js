/* On-device handwriting fallback. Only local public model files are fetched.
   Cancel terminates the worker and rejects its pending result immediately. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SEYVEO_HTR=api;})(typeof window==='object'?window:globalThis,function(){
 'use strict';
 function candidate(primary,alternate,assess,{uncovered=false}={}){
  const a=assess(primary?.data),b=assess(alternate?.data);
  // Never replace a confident printed result, nor let a short fragment win
  // solely because a different engine emits higher confidence scores.
  if(!b.letters||b.confidence<42)return primary;
  if(!a.letters)return alternate;
  if(!a.needsRetry&&!a.low){
   if(!uncovered||b.letters<a.letters+Math.max(8,Math.floor(a.letters*.15))||b.confidence<Math.max(78,a.confidence-12))return primary;
   const tokens=t=>String(t||'').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[],old=tokens(primary.data.text),next=tokens(alternate.data.text);
   let pos=0,matched=0;for(const token of old){const at=next.indexOf(token,pos);if(at>=0){matched++;pos=at+1;}}
   return matched/Math.max(1,old.length)>=.82?alternate:primary;
  }
  if(b.letters<Math.max(3,Math.floor(a.letters*.52)))return primary;
  const coverageBonus=Math.min(12,Math.max(0,Math.log2(b.letters/Math.max(1,a.letters))*9));
  if(b.score+coverageBonus>=a.score+(a.low?0:8)&&b.confidence>=Math.max(45,a.confidence-12))return alternate;
  return primary;
 }
 const shouldTry=(result,quality)=>!result?.data?.text?.trim()||!quality||quality.low||quality.needsRetry;
 // On a mixed printed/handwritten page, Tesseract may confidently recognise
 // only the print. Detect dark text-sized line bands outside its real boxes.
 // This probes coverage, not language; high-confidence results are replaced
 // only if the alternate preserves the recognised tokens and adds real text.
 async function hasUncoveredInk(file,result){
  const lines=[];for(const block of result?.data?.blocks||[])for(const para of block.paragraphs||[])for(const line of para.lines||[]){const b=line.bbox;if(line.text?.trim()&&b&&[b.x0,b.y0,b.x1,b.y1].every(Number.isFinite))lines.push(b);}
  if(!lines.length)return false;
  let url;
  try{
   url=URL.createObjectURL(file);const img=new Image();await new Promise((ok,fail)=>{img.onload=ok;img.onerror=fail;img.src=url});
   const W=img.naturalWidth,H=img.naturalHeight,k=Math.min(1,640/Math.max(W,H)),w=Math.max(1,Math.round(W*k)),h=Math.max(1,Math.round(H*k)),canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
   if(w<80||h<80)return false;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(img,0,0,w,h);
   const p=ctx.getImageData(0,0,w,h).data,g=new Uint8Array(w*h),stride=w+1,integral=new Uint32Array((h+1)*stride),occupied=new Uint8Array(h);
   for(const l of lines){let y0=Math.max(0,Math.floor(l.y0*k)-3),y1=Math.min(h,Math.ceil(l.y1*k)+3);for(let y=y0;y<y1;y++)occupied[y]=1;}
   for(let y=0;y<h;y++){let sum=0;for(let x=0;x<w;x++){let i=y*w+x,j=i*4;g[i]=(77*p[j]+150*p[j+1]+29*p[j+2]+128)>>8;sum+=g[i];integral[(y+1)*stride+x+1]=integral[y*stride+x+1]+sum;}}
   let band=0;
   for(let y=3;y<h-3;y++){
    if(occupied[y]){band=0;continue;}
    let count=0,min=w,max=0;const y0=Math.max(0,y-7),y1=Math.min(h,y+8);
    for(let x=Math.round(w*.04);x<w*.96;x++){const x0=Math.max(0,x-7),x1=Math.min(w,x+8),m=(integral[y1*stride+x1]-integral[y0*stride+x1]-integral[y1*stride+x0]+integral[y0*stride+x0])/((x1-x0)*(y1-y0));if(m-g[y*w+x]>23&&g[y*w+x]<200){count++;min=Math.min(min,x);max=Math.max(max,x);}}
    if(count>w*.018&&count<w*.48&&max-min>w*.17){if(++band>=4)return true;}else band=0;
   }
   return false;
  }catch{return false;}finally{if(url)URL.revokeObjectURL(url);}
 }
 function create(){
  let worker=null,closed=false,rejectPending=null,timer=0,sourceURL=null;
  function terminate(){
   if(closed)return;closed=true;clearTimeout(timer);worker?.terminate();worker=null;if(sourceURL){URL.revokeObjectURL(sourceURL);sourceURL=null;}
   if(rejectPending){const reject=rejectPending;rejectPending=null;reject(new Error('Распознавание отменено.'));}
  }
  async function pixels(file){
   sourceURL=URL.createObjectURL(file);
   try{
    const img=new Image();await new Promise((ok,fail)=>{img.onload=ok;img.onerror=()=>fail(new Error('Не удалось открыть снимок.'));img.src=sourceURL;});
    if(closed)throw Error('Распознавание отменено.');
    const w=img.naturalWidth,h=img.naturalHeight,k=Math.min(1,2200/Math.max(w,h),Math.sqrt(4_200_000/(w*h)));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(w*k));canvas.height=Math.max(1,Math.round(h*k));
    const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
    return {width:canvas.width,height:canvas.height,buffer:ctx.getImageData(0,0,canvas.width,canvas.height).data.buffer};
   }finally{if(sourceURL){URL.revokeObjectURL(sourceURL);sourceURL=null;}}
  }
  async function recognize(file,{report=()=>{}}={}){
   if(closed)throw Error('Распознавание отменено.');
   const input=await pixels(file);if(closed)throw Error('Распознавание отменено.');
   return new Promise((resolve,reject)=>{
    rejectPending=reject;
    const finish=(error,result)=>{if(!rejectPending)return;rejectPending=null;clearTimeout(timer);if(error)reject(error);else resolve(result);};
    timer=setTimeout(()=>{finish(new Error('Рукописный текст не удалось обработать вовремя.'));terminate();},75000);
    try{
     worker=new Worker(new URL('assets/seyveo-htr-worker.js?v=1',document.baseURI));
     worker.onmessage=e=>{const d=e.data;if(closed)return;if(d.type==='progress')report(d.message);else if(d.type==='result')finish(null,{data:d.data,source:'handwriting'});else if(d.type==='error')finish(new Error(d.message));};
     worker.onerror=()=>finish(new Error('Локальный модуль рукописи недоступен.'));
     worker.postMessage({type:'recognize',...input},[input.buffer]);
    }catch(error){finish(error);}
   });
  }
  return {recognize,terminate};
 }
 return Object.freeze({create,shouldTry,candidate,hasUncoveredInk});
});
