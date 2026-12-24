/* SEYVEO local handwriting OCR: geometry, model tensors and literal CTC decoding.
   No language model, spell correction or synthesized words. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SEYVEO_HTR_CORE=api;})(typeof self==='object'?self:globalThis,function(){
 'use strict';
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 function sample(pixels,w,h,x,y,c){
  if(x<0||y<0||x>w-1||y>h-1)return 255;
  const x0=Math.floor(x),y0=Math.floor(y),x1=Math.min(w-1,x0+1),y1=Math.min(h-1,y0+1),u=x-x0,v=y-y0;
  const a=pixels[(y0*w+x0)*4+c],b=pixels[(y0*w+x1)*4+c],d=pixels[(y1*w+x0)*4+c],e=pixels[(y1*w+x1)*4+c];
  return (a+(b-a)*u)*(1-v)+(d+(e-d)*u)*v;
 }
 function detectionInput(pixels,w,h,maxEdge=960){
  const k=Math.min(1,maxEdge/Math.max(w,h)),dw=Math.max(32,Math.round(w*k/32)*32),dh=Math.max(32,Math.round(h*k/32)*32);
  const data=new Float32Array(3*dw*dh),plane=dw*dh,mean=[.485,.456,.406],std=[.229,.224,.225];
  for(let y=0;y<dh;y++)for(let x=0;x<dw;x++){
   const sx=(x+.5)*w/dw-.5,sy=(y+.5)*h/dh-.5,i=y*dw+x;
   for(let c=0;c<3;c++)data[c*plane+i]=(sample(pixels,w,h,clamp(sx,0,w-1),clamp(sy,0,h-1),2-c)/255-mean[c])/std[c];
  }
  return {data,width:dw,height:dh};
 }
 // DB probability map: bounded 8-connected contours, oriented rectangles and
 // conservative expansion to recover thin ascenders/descenders outside the mask.
 function boxes(prob,w,h,sourceW,sourceH){
  const seen=new Uint8Array(w*h),queue=new Int32Array(w*h),out=[],sx=sourceW/w,sy=sourceH/h;
  for(let i=0;i<prob.length;i++){
   if(seen[i]||prob[i]<.30)continue;
   seen[i]=1;queue[0]=i;let tail=1,head=0,sum=0,X=0,Y=0,XX=0,YY=0,XY=0;
   let minX=w,maxX=0,minY=h,maxY=0;
   while(head<tail){
    const j=queue[head++],x=j%w,y=Math.floor(j/w),a=x*sx,b=y*sy;sum+=prob[j];X+=a;Y+=b;XX+=a*a;YY+=b*b;XY+=a*b;
    minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
     if(!dx&&!dy)continue;const nx=x+dx,ny=y+dy;if(nx<0||nx>=w||ny<0||ny>=h)continue;const n=ny*w+nx;
     if(!seen[n]&&prob[n]>=.30){seen[n]=1;queue[tail++]=n;}
    }
   }
   if(tail<12||maxX-minX<3||maxY-minY<2||sum/tail<.43)continue;
   const cx=X/tail,cy=Y/tail,xx=XX/tail-cx*cx,yy=YY/tail-cy*cy,xy=XY/tail-cx*cy;
   let angle=.5*Math.atan2(2*xy,xx-yy);
   if(Math.abs(angle)>Math.PI/7||(maxX-minX)*sx<(maxY-minY)*sy*1.3)angle=0;
   const co=Math.cos(angle),si=Math.sin(angle);let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
   for(let k=0;k<tail;k++){
    const j=queue[k],x=(j%w)*sx-cx,y=Math.floor(j/w)*sy-cy,u=x*co+y*si,v=-x*si+y*co;
    l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,v);b=Math.max(b,v);
   }
   const width=r-l,height=b-t;if(width<5||height<3||width<height*.35)continue;
   const pad=Math.max(2,Math.min(height*.65,width*height*1.5/(2*(width+height))));
   l-=pad;r+=pad;t-=pad;b+=pad;
   const corners=[[l,t],[r,t],[r,b],[l,b]].map(([u,v])=>[cx+u*co-v*si,cy+u*si+v*co]);
   const bbox={x0:clamp(Math.floor(Math.min(...corners.map(p=>p[0]))),0,sourceW-1),x1:clamp(Math.ceil(Math.max(...corners.map(p=>p[0]))),1,sourceW),y0:clamp(Math.floor(Math.min(...corners.map(p=>p[1]))),0,sourceH-1),y1:clamp(Math.ceil(Math.max(...corners.map(p=>p[1]))),1,sourceH)};
   if(bbox.x1<=bbox.x0||bbox.y1<=bbox.y0)continue;
   out.push({cx,cy,l,r,t,b,angle,bbox,prob:sum/tail});
  }
  // Limit pathological busy images without hanging a phone. Prefer actual
  // high-confidence text contours, then restore their reading order.
  return out.sort((a,b)=>b.prob-a.prob).slice(0,160).sort((a,b)=>a.bbox.y0-b.bbox.y0||a.bbox.x0-b.bbox.x0);
 }
 function recognitionInput(pixels,w,h,box){
  const rad=box.angle,co=Math.cos(rad),si=Math.sin(rad),bw=box.r-box.l,bh=box.b-box.t;
  const scaledWidth=clamp(Math.ceil(48*bw/bh),8,2560),width=Math.min(2560,Math.max(640,Math.ceil(scaledWidth*1.5/8)*8)),height=48,plane=width*height,data=new Float32Array(3*plane);
  for(let y=0;y<height;y++)for(let x=0;x<scaledWidth;x++){
   const u=box.l+(x+.5)*bw/scaledWidth,v=box.t+(y+.5)*bh/height;
   const xx=box.cx+u*co-v*si,yy=box.cy+u*si+v*co,i=y*width+x;
   for(let c=0;c<3;c++)data[c*plane+i]=sample(pixels,w,h,xx,yy,2-c)/127.5-1;
  }
  return {data,width,height};
 }
 function decode(data,dims,dict){
  const nc=dims[dims.length-1],steps=dims[dims.length-2];
  if(nc!==dict.length+2||!steps)return {text:'',confidence:0};
  let text='',prev=-1,sum=0,count=0;
  for(let t=0;t<steps;t++){
   const offset=t*nc;let best=0,value=data[offset];for(let i=1;i<nc;i++)if(data[offset+i]>value){best=i;value=data[offset+i];}
   if(best!==0&&best!==prev){
    const char=best===nc-1?' ':dict[best-1];if(char!==undefined){text+=char;sum+=value;count++;}
   }
   prev=best;
  }
  return {text:text.trim(),confidence:count?clamp(sum/count*100,0,100):0};
 }
 // Join nearby boxes on the same baseline. Distinct columns remain separated
 // by a tab instead of silently injecting words. Preserve every detected line.
 function combine(items){
  const sorted=items.filter(a=>a.text.trim()&&a.confidence>=30).map(a=>({...a,h:a.bbox.y1-a.bbox.y0,mid:(a.bbox.y0+a.bbox.y1)/2})).sort((a,b)=>a.mid-b.mid);
  const rows=[];
  for(const item of sorted){let row=rows.find(r=>Math.abs(r.mid-item.mid)<=Math.max(3,Math.min(r.h,item.h)*.48));
   if(!row){row={mid:item.mid,h:item.h,items:[]};rows.push(row);}
   row.items.push(item);row.mid=row.items.reduce((s,x)=>s+x.mid,0)/row.items.length;
  }
  rows.sort((a,b)=>a.mid-b.mid);let sum=0,count=0;
  const lines=rows.map(row=>{
   row.items.sort((a,b)=>a.bbox.x0-b.bbox.x0);let text='',end=null;
   for(const a of row.items){if(end!==null)text+=a.bbox.x0-end>row.h*3?'\t':' ';text+=a.text;end=a.bbox.x1;const n=Array.from(a.text).length;sum+=a.confidence*n;count+=n;}
   return {text,bbox:{x0:Math.min(...row.items.map(a=>a.bbox.x0)),x1:Math.max(...row.items.map(a=>a.bbox.x1)),y0:Math.min(...row.items.map(a=>a.bbox.y0)),y1:Math.max(...row.items.map(a=>a.bbox.y1))},words:row.items.map(a=>({text:a.text,bbox:a.bbox,confidence:a.confidence}))};
  });
  return {text:lines.map(l=>l.text).join('\n'),confidence:count?sum/count:0,blocks:[{paragraphs:[{lines}]}],lineCount:lines.length};
 }
 return Object.freeze({detectionInput,boxes,recognitionInput,decode,combine});
});
