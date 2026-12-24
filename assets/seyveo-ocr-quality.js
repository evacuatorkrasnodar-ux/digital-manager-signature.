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
   const image=ctx.getImageData(0,0,canvas.width,canvas.height);preparePixels(image.data,canvas.width,canvas.height);ctx.putImageData(image,0,0);
   return await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  }catch{return null}finally{if(url)URL.revokeObjectURL(url)}
 }
 async function recognize(worker,file,{retainLines=true,current=()=>true,report=()=>{}}={}){
  async function pass(input,psm){
   if(!current())return null;
   await worker.setParameters?.({tessedit_pageseg_mode:String(psm),preserve_interword_spaces:'0'});
   if(!current())return null;
   return worker.recognize(input,{},retainLines?{blocks:true}:undefined);
  }
  const first=await pass(file,3);
  if(!first||!current())return {result:first,quality:assess(first?.data),passes:1};
  const evaluation=assess(first.data);
  if(!evaluation.needsRetry)return {result:first,quality:evaluation,passes:1};
  report('Улучшаем контраст и повторяем распознавание…');
  const prepared=await prepare(file);
  if(!prepared||!current())return {result:first,quality:evaluation,passes:1};
  try{
   // A second segmentation choice helps dense text and low-contrast print.
   const second=await pass(prepared,evaluation.letters<16?11:6);
   const result=better(first,second);
   return {result,quality:assess(result?.data),passes:2};
  }catch{return {result:first,quality:evaluation,passes:1}}
 }
 return Object.freeze({assess,better,preparePixels,prepare,recognize});
});
