/* Conservative local text-line rectification for scan photos. Rotation is
   estimated from printed line concentration; curved baselines are corrected
   only if independent columns agree. The source file remains unchanged. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.SEYVEO_SCAN_RECTIFY=api;
})(typeof window==='object'?window:globalThis,function(){
 'use strict';
 function inkMask(pixels,w,h){
  const n=w*h,gray=new Uint8Array(n),stride=w+1,integral=new Uint32Array((h+1)*stride),ink=new Uint8Array(n);
  for(let y=0;y<h;y++){let row=0;for(let x=0;x<w;x++){
   const k=y*w+x,p=k*4,g=(77*pixels[p]+150*pixels[p+1]+29*pixels[p+2]+128)>>8;gray[k]=g;row+=g;
   integral[(y+1)*stride+x+1]=integral[y*stride+x+1]+row;
  }}
  const radius=Math.max(5,Math.round(Math.min(w,h)*.019));
  for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
   const x0=Math.max(0,x-radius),x1=Math.min(w,x+radius+1),y0=Math.max(0,y-radius),y1=Math.min(h,y+radius+1);
   const mean=(integral[y1*stride+x1]-integral[y0*stride+x1]-integral[y1*stride+x0]+integral[y0*stride+x0])/((x1-x0)*(y1-y0));
   ink[y*w+x]=mean-gray[y*w+x]>14?1:0;
  }
  return ink;
 }
 function estimateRotation(ink,w,h){
  const points=[];for(let y=Math.ceil(h*.09);y<h*.91;y++)for(let x=Math.ceil(w*.07);x<w*.93;x+=2)if(ink[y*w+x])points.push([x-w/2,y]);
  if(points.length<Math.max(100,w*h*.0012)||points.length>w*h*.12)return {angle:0,gain:0};
  const margin=Math.ceil(w*.22),bins=new Float64Array(h+margin*2+2);
  function score(angle){
   bins.fill(0);const slope=Math.tan(angle*Math.PI/180);
   for(const [x,y] of points){const p=y-slope*x+margin,i=Math.floor(p),t=p-i;bins[i]+=1-t;bins[i+1]+=t;}
   let power=0;for(let i=1;i<bins.length-1;i++)power+=(bins[i-1]+2*bins[i]+bins[i+1])**2;
   return power;
  }
  const base=score(0);let best=base,angle=0;
  for(let a=-10;a<=10;a+=.5){const s=score(a);if(s>best){best=s;angle=a;}}
  const coarse=angle;
  for(let a=coarse-.4;a<=coarse+.401;a+=.1){const s=score(a);if(s>best){best=s;angle=a}}
  const gain=base?best/base:0;
  return {angle:Math.abs(angle)>=.35&&gain>1.16?angle:0,gain,candidate:angle};
 }
 /* Estimate residual inclination independently in three overlapping text
    regions. A page may be geometrically rectangular yet have sloping or
    fanned text lines near the binding. Do not straighten from one heading. */
 function residualFit(ink,w,h){
  const bands=[[.10,.44],[.32,.68],[.56,.90]].map(([a,b])=>{
   const y0=Math.floor(a*h),y1=Math.ceil(b*h);
   return estimateRotation(ink.subarray(y0*w,y1*w),w,y1-y0);
  });
  // A real user scan had a consistent -0.5° residual tilt in all three
  // regions, yet each gain was under 1.16. Accept only weak *unanimous*
  // evidence for such small corrections, never an isolated line or logo.
  const whole=estimateRotation(ink,w,h),small=bands.map(b=>b.candidate||0),mean=small.reduce((s,v)=>s+v,0)/3;
  if(Math.abs(mean)>=.35&&Math.abs(mean)<=1.4&&whole.gain>=1.07&&Math.abs((whole.candidate||0)-mean)<.36&&
     bands.every((b,i)=>b.gain>=1.075&&Math.sign(small[i])===Math.sign(mean)&&Math.abs(small[i])>=.30)&&
     Math.max(...small)-Math.min(...small)<=.45)return {kind:'rotate',angle:mean};
  const strong=bands.map(b=>Math.abs(b.angle)>=.45&&b.gain>=1.18);
  const good=bands.filter((b,i)=>strong[i]);
  if(good.length<2)return null;
  const angles=bands.map(b=>b.angle);
  if(good.every(b=>Math.abs(b.angle)<=7)&&Math.max(...good.map(b=>b.angle))-Math.min(...good.map(b=>b.angle))<=1.1){
   const angle=good.reduce((s,b)=>s+b.angle,0)/good.length;
   // A clearly level third region contradicts a large uniform rotation.
   if(good.length===2&&Math.abs(angle)>2.1)return null;
   if(Math.abs(angle)>=.55)return {kind:'rotate',angle};
  }
  // Opposite inclinations or a gradual fan are characteristic of residual
  // perspective. Demand independently measured outer bands and a plausible
  // midpoint; reject arbitrary curved/rotated artwork.
  if(!strong[0]||!strong[2]||Math.max(Math.abs(angles[0]),Math.abs(angles[2]))>6||
     Math.abs(angles[2]-angles[0])<1.4||Math.abs(angles[2]-angles[0])>9)return null;
  const mid=(angles[0]+angles[2])/2;
  if(strong[1]?Math.abs(angles[1]-mid)>1.4:Math.abs(mid)>1.1)return null;
  return {kind:'fan',angles:[angles[0],strong[1]?angles[1]:mid,angles[2]],centers:[.27,.50,.73]};
 }
 // Cross-correlate nearby vertical strips after global deskew. The
 // sequential shift limit prevents snapping onto a neighbouring text line.
 function estimateBend(ink,w,h){
  const cols=7,profiles=[],centers=[],top=Math.round(h*.08),bottom=Math.round(h*.91);
  const xMass=new Uint32Array(w);let total=0;
  for(let y=top;y<bottom;y++)for(let x=Math.round(w*.04);x<w*.96;x++){const v=ink[y*w+x];xMass[x]+=v;total+=v}
  if(total<300)return null;
  let left=0,right=w-1,acc=0;
  for(let x=0;x<w;x++){acc+=xMass[x];if(acc>=total*.04){left=x;break}}
  acc=0;for(let x=w-1;x>=0;x--){acc+=xMass[x];if(acc>=total*.04){right=x;break}}
  if(right-left<w*.35)return null;
  for(let c=0;c<cols;c++){
   const x0=Math.round(left+c*(right-left)/cols),x1=Math.round(left+(c+1)*(right-left)/cols),p=new Float64Array(h);
   for(let y=top;y<bottom;y++)for(let x=x0;x<x1;x++)p[y]+=ink[y*w+x];
   const smooth=new Float64Array(h);
   for(let y=top+1;y<bottom-1;y++)smooth[y]=(p[y-1]+2*p[y]+p[y+1])/4;
   profiles.push(smooth);centers.push((x0+x1)/(2*w));
  }
  function correlation(a,b,shift){
   let sx=0,sy=0,sxx=0,syy=0,sxy=0,n=0;
   for(let y=top+8;y<bottom-8;y++){const z=y+shift;if(z<top||z>=bottom)continue;const x=a[y],v=b[z];sx+=x;sy+=v;sxx+=x*x;syy+=v*v;sxy+=x*v;n++}
   const den=Math.sqrt(Math.max(0,sxx-sx*sx/n)*Math.max(0,syy-sy*sy/n));
   return den>1e-7?(sxy-sx*sy/n)/den:0;
  }
  const offsets=new Array(cols).fill(0),scores=[],limit=Math.max(2,Math.min(14,Math.round(h*.022)));
  const mid=(cols-1)/2;
  for(const direction of [-1,1])for(let i=mid+direction;i>=0&&i<cols;i+=direction){
   const prev=i-direction;let shift=0,best=correlation(profiles[prev],profiles[i],0),base=best;
   for(let s=-limit;s<=limit;s++){const value=correlation(profiles[prev],profiles[i],s)-Math.abs(s)*.0015;if(value>best){best=value;shift=s}}
   if(best<.52||Math.abs(shift)>=limit||offsets[prev]+shift>h*.065||offsets[prev]+shift< -h*.065)return null;
   // An indistinct peak cannot be trusted to reposition text.
   if(best-base<.045)shift=0;
   offsets[i]=offsets[prev]+shift;scores.push(best);
  }
  const spread=Math.max(...offsets)-Math.min(...offsets);
  const meanScore=scores.reduce((a,b)=>a+b,0)/scores.length;
  // Do not change pages with no measurable curvature or irregular layouts.
  // Remove near-linear residual slopes (ordinary perspective/deskew).
  const a=offsets[0],b=offsets[cols-1],residual=offsets.map((v,i)=>v-(a+(b-a)*i/(cols-1)));
  const bend=Math.max(...residual)-Math.min(...residual);
  if(spread<3||bend<2.2||meanScore<.68||spread>h*.065)return null;
  const changes=residual.slice(1).map((v,i)=>v-residual[i]);
  if(changes.filter((v,i)=>i>0&&v*changes[i-1]<-2).length>2)return null;
  return {centers,offsets:offsets.map(v=>v/h),score:meanScore,bend};
 }
 function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
 function sample(source){
  const s=Math.min(1,720/Math.max(source.width,source.height)),w=Math.max(2,Math.round(source.width*s)),h=Math.max(2,Math.round(source.height*s));
  const c=canvas(w,h),cx=c.getContext('2d',{willReadFrequently:true});cx.drawImage(source,0,0,w,h);
  return {ink:inkMask(cx.getImageData(0,0,w,h).data,w,h),w,h};
 }
 function rotate(source,angle){
  const a=-angle*Math.PI/180,w=source.width,h=source.height;
  const dw=Math.ceil(Math.abs(w*Math.cos(a))+Math.abs(h*Math.sin(a))),dh=Math.ceil(Math.abs(h*Math.cos(a))+Math.abs(w*Math.sin(a)));
  const c=canvas(dw,dh),x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,dw,dh);x.translate(dw/2,dh/2);x.rotate(a);x.drawImage(source,-w/2,-h/2);return c;
 }
 function dewarp(source,fit){
  const w=source.width,h=source.height,pad=Math.ceil(Math.max(...fit.offsets.map(Math.abs))*h)+1,oh=h+pad*2,c=canvas(w,oh),ctx=c.getContext('2d'),src=source.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data,out=ctx.createImageData(w,oh),p=out.data;
  const a=fit.centers,b=fit.offsets;let segment=0;
  for(let x=0;x<w;x++){
   const u=x/(w-1);while(segment<a.length-2&&u>a[segment+1])segment++;
   const t=Math.max(0,Math.min(1,(u-a[segment])/(a[segment+1]-a[segment]))),shift=(b[segment]*(1-t)+b[segment+1]*t)*h;
   for(let y=0;y<oh;y++){const sy=y-pad+shift,j=Math.floor(sy),f=sy-j,k=(y*w+x)*4;
    if(j<0||j>=h-1){p[k]=p[k+1]=p[k+2]=255;p[k+3]=255;continue;}
    const v=(j*w+x)*4,n=v+w*4;for(let z=0;z<3;z++)p[k+z]=src[v+z]*(1-f)+src[n+z]*f;p[k+3]=255;
   }
  }
  ctx.putImageData(out,0,0);return c;
 }
 function flattenFan(source,fit){
  const w=source.width,h=source.height,a=fit.centers,slopes=fit.angles.map(v=>Math.tan(v*Math.PI/180));
  const pad=Math.ceil(Math.max(...slopes.map(Math.abs))*w*.5)+2;
  if(pad>h*.095)return source;
  const oh=h+pad*2,c=canvas(w,oh),ctx=c.getContext('2d'),src=source.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data,out=ctx.createImageData(w,oh),p=out.data;
  for(let y=0;y<oh;y++){
   const v=(y-pad)/Math.max(1,h-1),segment=v<a[1]?0:1,t=Math.max(0,Math.min(1,(v-a[segment])/(a[segment+1]-a[segment]))),m=slopes[segment]*(1-t)+slopes[segment+1]*t;
   for(let x=0;x<w;x++){
    const sy=y-pad+m*(x-(w-1)/2),k=(y*w+x)*4;
    if(sy<0||sy>h-1){p[k]=p[k+1]=p[k+2]=p[k+3]=255;continue;}
    const j=Math.floor(sy),f=sy-j,v=(j*w+x)*4,n=(Math.min(h-1,j+1)*w+x)*4;
    for(let z=0;z<3;z++)p[k+z]=src[v+z]*(1-f)+src[n+z]*f;p[k+3]=255;
   }
  }
  ctx.putImageData(out,0,0);return c;
 }
 function straighten(source,{bend=true,rotatePage=true,residual=false}={}){
  let s=sample(source),rotation=estimateRotation(s.ink,s.w,s.h),result=source,curve=null,refined=false,angle=0;
  if(rotatePage&&rotation.angle){angle=rotation.angle;result=rotate(result,angle);s=sample(result);}
  else if(residual){const fit=residualFit(s.ink,s.w,s.h);if(fit?.kind==='rotate'){angle=fit.angle;result=rotate(result,angle);refined=true;s=sample(result);}else if(fit?.kind==='fan'){const next=flattenFan(result,fit);if(next!==result){result=next;refined=true;s=sample(result);}}}
  if(bend){curve=estimateBend(s.ink,s.w,s.h);if(curve)result=dewarp(result,curve)}
  return {canvas:result,angle,bend:!!curve,refined};
 }
 return Object.freeze({inkMask,estimateRotation,estimateBend,residualFit,straighten});
});
