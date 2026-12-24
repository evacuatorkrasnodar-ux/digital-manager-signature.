/* Frame quality checks run locally on a reduced camera frame. The camera
   never sends frames or evaluates recognition content. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.SEYVEO_SCAN_QUALITY=api;
})(typeof window==='object'?window:globalThis,function(){
 'use strict';
 function measure(rgba,w,h,corners=null){
  if(w<32||h<32||rgba.length<w*h*4)return {ok:false,reason:'unknown'};
  const center=corners?.length===4?{x:corners.reduce((s,p)=>s+p.x,0)/4,y:corners.reduce((s,p)=>s+p.y,0)/4}:null;
  const q=center?corners.map(p=>({x:(center.x+(p.x-center.x)*.84)*w,y:(center.y+(p.y-center.y)*.84)*h})):
   [{x:w*.08,y:h*.08},{x:w*.92,y:h*.08},{x:w*.92,y:h*.92},{x:w*.08,y:h*.92}];
  const gray=new Uint8Array(w*h),hist=new Uint32Array(256);
  for(let i=0;i<gray.length;i++){const p=i*4;gray[i]=(77*rgba[p]+150*rgba[p+1]+29*rgba[p+2]+128)>>8;}
  const loX=Math.max(2,Math.ceil(Math.min(...q.map(p=>p.x)))),hiX=Math.min(w-3,Math.floor(Math.max(...q.map(p=>p.x))));
  const loY=Math.max(2,Math.ceil(Math.min(...q.map(p=>p.y)))),hiY=Math.min(h-3,Math.floor(Math.max(...q.map(p=>p.y))));
  let count=0,edgeCount=0,gradTotal=0,lapTotal=0;
  const tiles=Array.from({length:16},()=>new Uint32Array(256)),tileCounts=new Uint32Array(16);
  // Skip the document rim. A sharp black border should not hide fuzzy words.
  for(let y=loY;y<=hiY;y+=2)for(let x=loX;x<=hiX;x+=2){
   if(!q.every((p,i)=>{const a=q[(i+1)%4];return (a.x-p.x)*(y-p.y)-(a.y-p.y)*(x-p.x)>=0}))continue;
   const i=y*w+x,v=gray[i];hist[v]++;count++;
   const tile=Math.min(3,Math.floor(4*(y-loY)/(hiY-loY+1)))*4+Math.min(3,Math.floor(4*(x-loX)/(hiX-loX+1)));tiles[tile][v]++;tileCounts[tile]++;
   const dx=Math.abs(gray[i+1]-gray[i-1]),dy=Math.abs(gray[i+w]-gray[i-w]),g=Math.max(dx,dy);
   if(g>=10){
    edgeCount++;gradTotal+=g;
    lapTotal+=Math.abs(4*v-gray[i-1]-gray[i+1]-gray[i-w]-gray[i+w]);
   }
  }
  if(count<100)return {ok:false,reason:'unknown'};
  function percentile(f){let n=0;for(let i=0;i<256;i++){n+=hist[i];if(n>=count*f)return i}return 255;}
  const brightness=percentile(.65),contrast=percentile(.90)-percentile(.10);
  const texture=edgeCount/count,sharpness=gradTotal?lapTotal/gradTotal:0;
  const backgrounds=[];for(let t=0;t<tiles.length;t++){if(tileCounts[t]<count*.016)continue;let sum=0;for(let i=0;i<256;i++){sum+=tiles[t][i];if(sum>=tileCounts[t]*.82){backgrounds.push(i);break}}}
  backgrounds.sort((a,b)=>a-b);const illuminationSpread=backgrounds.length>4?backgrounds[backgrounds.length-2]-backgrounds[1]:0;
  // A genuinely blank sheet is allowed. Only visible but softened detail is
  // a blur indicator; no OCR or semantic guesses are needed for auto capture.
  const reason=brightness<93?'dark':texture>.012&&sharpness<.42?'blur':'ready';
  return {ok:reason==='ready',reason,brightness,contrast,texture,sharpness,illuminationSpread,uneven:illuminationSpread>42||brightness<150};
 }
 function message(reason){
  return reason==='dark'?'Недостаточно света. Осветите документ.':reason==='blur'?'Дождитесь фокусировки камеры.':'Держите телефон неподвижно.';
 }
 async function inspect(file){
  if(!file?.size||typeof document==='undefined')return null;
  let url;
  try{
   url=URL.createObjectURL(file);const img=new Image();
   await new Promise((ok,fail)=>{img.onload=ok;img.onerror=fail;img.src=url});
   const s=Math.min(1,640/Math.max(img.naturalWidth,img.naturalHeight));
   const c=document.createElement('canvas');c.width=Math.max(2,Math.round(img.naturalWidth*s));c.height=Math.max(2,Math.round(img.naturalHeight*s));
   const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,c.width,c.height);
   const p=ctx.getImageData(0,0,c.width,c.height);
   return measure(p.data,p.width,p.height);
  }catch{return null}finally{if(url)URL.revokeObjectURL(url)}
 }
 // Smooth a coarse paper-brightness field. This lifts shadows without
 // replacing pixels, changing geometry, or turning coloured stamps black.
 function normalizeLight(canvas,{force=false}={}){
  const w=canvas.width,h=canvas.height;if(w<40||h<40)return false;
  const sw=Math.max(2,Math.round(w*Math.min(1,640/Math.max(w,h)))),sh=Math.max(2,Math.round(h*Math.min(1,640/Math.max(w,h))));
  const c=document.createElement('canvas');c.width=sw;c.height=sh;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(canvas,0,0,sw,sh);
  const small=x.getImageData(0,0,sw,sh).data,quality=measure(small,sw,sh);
  if(!force&&!quality.uneven)return false;
  const cols=8,rows=10,field=new Float64Array(cols*rows);
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const hist=new Uint32Array(256);let count=0;
   for(let y=Math.floor(j*sh/rows);y<Math.floor((j+1)*sh/rows);y++)for(let u=Math.floor(i*sw/cols);u<Math.floor((i+1)*sw/cols);u++){
    const p=(y*sw+u)*4;hist[(77*small[p]+150*small[p+1]+29*small[p+2]+128)>>8]++;count++;
   }
   let sum=0;for(let v=0;v<256;v++){sum+=hist[v];if(sum>=count*.83){field[j*cols+i]=Math.max(110,v);break}}
  }
  const ctx=canvas.getContext('2d',{willReadFrequently:true}),img=ctx.getImageData(0,0,w,h),p=img.data;
  for(let y=0;y<h;y++){
   const py=Math.max(0,Math.min(rows-1,y*rows/h-.5)),j=Math.floor(py),j1=Math.min(rows-1,j+1),fy=py-j;
   for(let u=0;u<w;u++){
    const px=Math.max(0,Math.min(cols-1,u*cols/w-.5)),i=Math.floor(px),i1=Math.min(cols-1,i+1),fx=px-i;
    const bg=(field[j*cols+i]*(1-fx)+field[j*cols+i1]*fx)*(1-fy)+(field[j1*cols+i]*(1-fx)+field[j1*cols+i1]*fx)*fy;
    const k=(y*w+u)*4,gain=Math.min(1.95,Math.max(1,238/bg));
    // Neutral paper receives the full illumination correction. Keep
    // saturated stamps, illustrations and coloured headers close to their
    // original colour and avoid clipping a single colour channel.
    const chroma=Math.max(p[k],p[k+1],p[k+2])-Math.min(p[k],p[k+1],p[k+2]);
    const protect=Math.max(0,Math.min(1,(chroma-32)/48)),adjusted=1+(gain-1)*(1-protect*.84);
    for(let z=0;z<3;z++)p[k+z]=Math.min(255,p[k+z]*adjusted);
   }
  }
  ctx.putImageData(img,0,0);return true;
 }
 /* Document monochrome is a tone curve, not a single hard threshold.
    Estimate the paper's local illumination and keep antialiased/thin ink
    and the tonal detail of stamps, photographs and coloured headers. */
 function monochromePixels(p,w,h){
  const count=w*h;if(w<2||h<2||p.length<count*4)return p;
  const gray=new Uint8Array(count),stride=w+1,integral=new Uint32Array(stride*(h+1));
  for(let y=0;y<h;y++){let row=0;for(let x=0;x<w;x++){
   const k=y*w+x,i=k*4,g=(77*p[i]+150*p[i+1]+29*p[i+2]+128)>>8;gray[k]=g;row+=g;integral[(y+1)*stride+x+1]=integral[y*stride+x+1]+row;
  }}
  const cols=10,rows=12,bg=new Float64Array(cols*rows);
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const hist=new Uint32Array(256);let n=0;
   for(let y=Math.floor(j*h/rows);y<Math.floor((j+1)*h/rows);y+=2)for(let x=Math.floor(i*w/cols);x<Math.floor((i+1)*w/cols);x+=2){hist[gray[y*w+x]]++;n++}
   let sum=0;for(let v=0;v<256;v++){sum+=hist[v];if(sum>=n*.86){bg[j*cols+i]=Math.max(1,v);break}}
  }
  const radius=Math.max(9,Math.min(72,Math.round(Math.min(w,h)*.022)));
  for(let y=0;y<h;y++){
   const y0=Math.max(0,y-radius),y1=Math.min(h,y+radius+1),py=Math.max(0,Math.min(rows-1,y*rows/h-.5)),j=Math.floor(py),j1=Math.min(rows-1,j+1),fy=py-j;
   for(let x=0;x<w;x++){
    const x0=Math.max(0,x-radius),x1=Math.min(w,x+radius+1),px=Math.max(0,Math.min(cols-1,x*cols/w-.5)),i=Math.floor(px),i1=Math.min(cols-1,i+1),fx=px-i,k=y*w+x,pos=k*4;
    const field=(bg[j*cols+i]*(1-fx)+bg[j*cols+i1]*fx)*(1-fy)+(bg[j1*cols+i]*(1-fx)+bg[j1*cols+i1]*fx)*fy;
    const mean=(integral[y1*stride+x1]-integral[y0*stride+x1]-integral[y1*stride+x0]+integral[y0*stride+x0])/((x1-x0)*(y1-y0));
    const paper=Math.max(75,Math.min(field,mean+24)),g=gray[k],v=g*Math.min(3.2,248/paper);
    // Keep dark solid regions dark, but lift shadows across light paper.
    const soft=Math.max(0,Math.min(255,250-2.0*Math.max(0,248-v)-.34*Math.max(0,mean-g)));
    const value=field<65?g:soft;
    p[pos]=p[pos+1]=p[pos+2]=value;p[pos+3]=255;
   }
  }
  return p;
 }
 return Object.freeze({measure,message,inspect,normalizeLight,monochromePixels});
});
