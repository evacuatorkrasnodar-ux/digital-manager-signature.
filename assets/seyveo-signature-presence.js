/* SEYVEO Signature V313 — shared R150 by default, embedded chat and Studio consume the same scene. */
(()=>{
'use strict';
if(window.SEYVEO_SIGNATURE)return;
// An embedded chat is a surface of the main application's renderer, not a
// second graphics engine. The parent owns both music and chat presence.
try{
 if(parent!==window&&parent.location.origin===location.origin&&new URLSearchParams(location.search).get('embed')==='player'&&parent.SEYVEO_SIGNATURE?.attachChat){
  const nav=document.getElementById('sayviTopActions');
  if(nav){
   const c=document.createElement('canvas');c.dataset.seyveoSignature='chat';c.setAttribute('aria-hidden','true');c.width=c.height=128;nav.append(c);
   const bridge=parent.SEYVEO_SIGNATURE;
   const update=p=>bridge.chatPresence(c,p);
   bridge.attachChat(c);
   window.SEYVEO_SIGNATURE=Object.freeze({presence:update,pulse:()=>update('ack'),wake:()=>bridge.wake()});
   document.addEventListener('seyveo:assistant-presence',e=>update(e.detail?.phase));
   window.addEventListener('pagehide',()=>bridge.detachChat(c));
   return;
  }
 }
}catch(error){console.warn('SEYVEO chat surface:',error);}

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let signatureBassLight=0,signatureBreathLight=0,signatureFlowPhase=0,signatureFlowLevel=0,signatureVoiceLevel=0,signatureAmber=0,signatureRed=0;
const signatureOriginal=new Image();
signatureOriginal.decoding='async';
signatureOriginal.addEventListener('error',()=>{signatureOriginal.src='assets/seyveo-soundlab-original-petals.svg?v=238'},{once:true});
signatureOriginal.src='assets/seyveo-soundlab-original-petals.png?v=288';
// V244: shared optical boundary and gently rounded joins, in original artwork coordinates.
const signatureSilhouette=new Path2D();
signatureSilhouette.ellipse(611,630,394,402,0,0,Math.PI*2);
function signatureSmoothGlass(points){
 const path=new Path2D();
 const toward=(a,b)=>{const d=Math.hypot(b[0]-a[0],b[1]-a[1]);const t=d?Math.min(.22,2.4/d):0;return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]};
 for(let i=0;i<points.length;i++){
  const p=points[i],prev=points[(i+points.length-1)%points.length],next=points[(i+1)%points.length];
  const before=toward(p,prev),after=toward(p,next);
  if(i===0)path.moveTo(...before);else path.lineTo(...before);
  path.quadraticCurveTo(p[0],p[1],after[0],after[1]);
 }
 path.closePath();return path;
}
const signatureGlass=[[[580,227],[610,221],[649,233],[613,237],[576,248],[552,259],[514,285],[492,307],[470,341],[461,370],[460,402],[464,420],[476,445],[487,460],[508,480],[532,497],[567,515],[600,529],[702,565],[741,584],[764,598],[787,615],[819,646],[836,668],[855,701],[868,735],[873,757],[876,788],[873,828],[868,851],[861,871],[847,901],[818,943],[783,977],[753,998],[738,1005],[720,1015],[699,1023],[627,1033],[655,1027],[673,1020],[690,1012],[720,993],[751,965],[766,947],[779,927],[793,894],[799,865],[799,830],[794,807],[786,784],[769,755],[753,736],[734,718],[707,699],[685,686],[641,665],[541,625],[500,605],[455,577],[437,563],[406,533],[388,510],[372,479],[365,444],[368,410],[376,385],[390,358],[414,327],[451,292],[480,272],[502,259],[536,243],[571,231]],[[221,624],[230,574],[234,599],[241,621],[259,655],[285,687],[323,720],[357,741],[405,763],[473,786],[557,810],[588,822],[620,838],[638,850],[665,874],[680,894],[691,916],[696,943],[695,958],[690,977],[679,996],[664,1012],[644,1025],[627,1033],[618,1033],[622,1027],[626,1021],[629,1008],[625,982],[608,955],[591,939],[572,925],[543,909],[486,886],[446,873],[392,849],[344,819],[321,801],[289,770],[258,730],[240,696],[226,654]]].map(signatureSmoothGlass);
// Smooth centerlines follow the actual cutouts in the original artwork.
const signatureLightNodes=[
 [[611,230],[480,289],[424,355],[412,421],[435,483],[519,545],[624,590],[734,641],[799,704],[832,775],[834,845],[801,918],[736,982],[650,1030]],
 [[223,610],[255,682],[321,743],[405,792],[493,830],[579,864],[633,902],[659,944],[656,976],[639,1008],[620,1032]]
];
const signatureLightTracks=signatureLightNodes.map(nodes=>{
 const points=[],path=new Path2D();let length=0;
 for(let i=0;i<nodes.length-1;i++){
  const a=nodes[Math.max(0,i-1)],b=nodes[i],c=nodes[i+1],d=nodes[Math.min(nodes.length-1,i+2)];
  for(let n=0;n<=12;n++){
   if(i&&n===0)continue;
   const t=n/12,t2=t*t,t3=t2*t;
   const axis=k=>.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t2+(-a[k]+3*b[k]-3*c[k]+d[k])*t3);
   const px=axis(0),py=axis(1),prev=points[points.length-1];
   if(prev){length+=Math.hypot(px-prev.x,py-prev.y);path.lineTo(px,py)}else path.moveTo(px,py);
   points.push({x:px,y:py,length});
  }
 }
 return {path,points,length};
});
function signatureLightAt(track,t){
 const goal=clamp(t,0,1)*track.length,pts=track.points;
 let lo=0,hi=pts.length-1;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(pts[mid].length<goal)lo=mid;else hi=mid}
 const a=pts[lo],b=pts[hi],u=(goal-a.length)/Math.max(.0001,b.length-a.length);
 return [a.x+(b.x-a.x)*u,a.y+(b.y-a.y)*u];
}
// V243: optical edge polish and subtle platinum reflection; fixed original silhouette.
let signatureGlassOptics=null,signaturePolishedPetals=null;
// V247: sculptural inner sphere, with softly lit, material-matched recessed walls.
const signatureInnerSphere=new Path2D();
signatureInnerSphere.ellipse(611,630,394,402,0,0,Math.PI*2);
let signatureRecessWall=null,signaturePressMesh=null;
let signatureVectorEdges=[[],[],[]],signatureVectorKnots=[[],[],[]],signatureMaterialMasks=null,signatureMaterialTexture=null,signaturePartTextures=null;
// The raster provides color only. Native paths own the visible material coverage.
// Trace the exact source coverage once. The curve is rendered by the native canvas
// at display resolution, rather than enlarging the bitmap's already soft seam.
// Every closed contour is a continuous cubic spline. The outer envelope
// stays fixed while internal wing control points change shape together.
function signatureCurve(pts){
 const path=new Path2D(),n=pts.length;
 path.moveTo(...pts[0]);
 for(let i=0;i<n;i++){
  const a=pts[(i+n-1)%n],b=pts[i],c=pts[(i+1)%n],d=pts[(i+2)%n];
  path.bezierCurveTo(b[0]+(c[0]-a[0])/6,b[1]+(c[1]-a[1])/6,c[0]-(d[0]-b[0])/6,c[1]-(d[1]-b[1])/6,c[0],c[1]);
 }
 path.closePath();return path;
}
function signatureTraceEdges(input,size,mesh){
 signatureVectorKnots=[[],[],[]];
 const stride=size+1,edges=new Map(),parts=[[],[],[]];
 const opaque=(x,y)=>x>=0&&y>=0&&x<size&&y<size&&input[(y*size+x)*4+3]>=128;
 const add=(a,b)=>{let list=edges.get(a);if(!list)edges.set(a,list=[]);list.push(b)};
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  if(!opaque(x,y))continue;
  const a=y*stride+x,b=a+1,c=a+stride+1,d=a+stride;
  if(!opaque(x,y-1))add(a,b);if(!opaque(x+1,y))add(b,c);
  if(!opaque(x,y+1))add(c,d);if(!opaque(x-1,y))add(d,a);
 }
 const coord=k=>[k%stride,Math.floor(k/stride)];
 // Fit the smoothed vector contour to the true 50% coverage, not the
 // corners of the binary pixel grid. The bounded correction preserves tips.
 const alpha=(x,y)=>x>=0&&y>=0&&x<size&&y<size?input[(y*size+x)*4+3]/255:0;
 const coverage=(x,y)=>{
  x-=.5;y-=.5;
  const ix=Math.floor(x),iy=Math.floor(y),u=x-ix,v=y-iy;
  return (alpha(ix,iy)*(1-u)+alpha(ix+1,iy)*u)*(1-v)+(alpha(ix,iy+1)*(1-u)+alpha(ix+1,iy+1)*u)*v;
 };
 const fit=(x,y)=>{
  const gx=coverage(x+.5,y)-coverage(x-.5,y),gy=coverage(x,y+.5)-coverage(x,y-.5);
  const norm=gx*gx+gy*gy;
  if(norm<.04)return [x,y];
  const d=clamp((.5-coverage(x,y))/Math.sqrt(norm),-.85,.85)/Math.sqrt(norm);
  return [x+gx*d,y+gy*d];
 };
 while(edges.size){
  const first=edges.keys().next().value,loop=[first];let p=first,guard=0;
  do{const list=edges.get(p);if(!list?.length)break;const next=list.pop();if(!list.length)edges.delete(p);p=next;loop.push(p)}while(p!==first&&guard++<size*size*4);
  if(p!==first||loop.length<24)continue;
  loop.pop();let area=0;const votes=[0,0,0];
  for(let i=0;i<loop.length;i++){
   const [x,y]=coord(loop[i]),[nx,ny]=coord(loop[(i+1)%loop.length]);area+=x*ny-y*nx;
   if(mesh){const ix=Math.floor((x+nx)/2-(ny-y)*.5),iy=Math.floor((y+ny)/2+(nx-x)*.5);if(ix>=0&&ix<size&&iy>=0&&iy<size){const label=mesh.labels[iy*size+ix],k=mesh.wings.findIndex(w=>w.id===label);votes[k+1]++}}
  }
  if(Math.abs(area)<120)continue;
  const part=votes.indexOf(Math.max(...votes)),pts=[];
  // Periodic, symmetric averaging removes grid quantization, then a cubic
  // Catmull-Rom spline supplies continuous tangent directions at every knot.
  // Keep the displacement local to preserve the approved shape and tips.
  const sub=loop.map(k=>fit(...coord(k)));
  const count=Math.max(8,Math.ceil(loop.length/10)),radius=10;
  for(let i=0;i<count;i++){
   const k=Math.floor(i*loop.length/count);let x=0,y=0,w=0;
   for(let j=-radius;j<=radius;j++){const v=sub[(k+j+loop.length)%loop.length],weight=radius+1-Math.abs(j);x+=v[0]*weight;y+=v[1]*weight;w+=weight}
   pts.push([200+x/w,215+y/w]);
  }
  signatureVectorKnots[part].push(pts);
  parts[part].push(signatureCurve(pts));
 }
 return parts;
}
// Extend the original material colors beyond the cutout before applying a
// vector mask. Otherwise the PNG's alpha would still create a second, pixelated
// outline underneath the mathematically antialiased path.
function signatureVectorMaterial(input,size,nearest){
 const all=new Path2D(),masks=signatureVectorEdges.map(paths=>{const mask=new Path2D();for(const path of paths){mask.addPath(path);all.addPath(path)}return mask});
 if(!signatureVectorEdges.some(paths=>paths.length))return;
 const c=document.createElement('canvas');c.width=c.height=size;
 const g=c.getContext('2d'),image=g.createImageData(size,size),out=image.data;
 for(let i=0;i<nearest.length;i++){
  const p=i*4;
  const j=input[p+3]===255?i:nearest[i];
  if(j<0)continue;
  const q=j*4;out[p]=input[q];out[p+1]=input[q+1];out[p+2]=input[q+2];out[p+3]=255;
 }
 g.putImageData(image,0,0);
 signatureMaterialTexture=c;
 signatureMaterialMasks={all,masks,split:signatureVectorEdges.every(paths=>paths.length>0)};
 if(signatureMaterialMasks.split&&signaturePressMesh)signaturePartTextures=signatureExtendParts(input,size,signaturePressMesh);
}
// Extend each material independently. A silver face must never pick up
// jade pixels when its contour expands into glass (or the reverse).
// Smooth only the extrapolated texture and a narrow transition band.
// Separable sliding-window convolution is computed once, not every frame.
// The actual silhouette and bevel paths remain crisp vector geometry.
function signatureSmoothExtension(out,size,core){
 const count=size*size,radius=6,span=radius*2+1;
 const tmp=new Uint8ClampedArray(count*3),blur=new Uint8ClampedArray(count*3);
 for(let y=0;y<size;y++)for(let c=0;c<3;c++){
  const row=y*size;let sum=0;
  for(let k=-radius;k<=radius;k++)sum+=out[(row+clamp(k,0,size-1))*4+c];
  for(let x=0;x<size;x++){
   tmp[(row+x)*3+c]=sum/span;
   sum+=out[(row+Math.min(size-1,x+radius+1))*4+c]-out[(row+Math.max(0,x-radius))*4+c];
  }
 }
 for(let x=0;x<size;x++)for(let c=0;c<3;c++){
  let sum=0;
  for(let k=-radius;k<=radius;k++)sum+=tmp[(clamp(k,0,size-1)*size+x)*3+c];
  for(let y=0;y<size;y++){
   blur[(y*size+x)*3+c]=sum/span;
   sum+=tmp[(Math.min(size-1,y+radius+1)*size+x)*3+c]-tmp[(Math.max(0,y-radius)*size+x)*3+c];
  }
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x;
  // Preserve the approved interior. Blend continuously over six pixels
  // inside the clean seed boundary; fully smooth the extrapolated region.
  let mix=1;
  if(core[i]){
   let depth=radius;
   for(let d=1;d<=radius;d++){
    if(x<d||y<d||x+d>=size||y+d>=size||!core[i-d]||!core[i+d]||!core[i-d*size]||!core[i+d*size]){depth=d-1;break}
   }
   const t=depth/radius;mix=1-t*t*(3-2*t);
  }
  if(mix<=0)continue;
  for(let c=0;c<3;c++){const p=i*4+c;out[p]+=(blur[i*3+c]-out[p])*mix;}
 }
}
// Optical finish only: operate on the already extended silver RGB texture,
// after the original alpha and part geometry have been resolved. No alpha,
// masks, paths, animation, glass, or jade colors are modified here.
function signaturePlatinumFinish(out,size){
 // V304: neutral satin-platinum studio lighting. Only RGB on silver faces;
 // no alpha, jade, glass, rim, vector contours or motion changes.
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4;
  if(!out[i+3])continue;
  const px=x+200,py=y+215;
  const lum=.2126*out[i]+.7152*out[i+1]+.0722*out[i+2];
  const upper=Math.exp(-(((px-748)/139)**2+((py-365)/175)**2));
  const lower=Math.exp(-(((px-400)/110)**2+((py-875)/120)**2));
  const shoulder=Math.exp(-(((px-550)/115)**2+((py-505)/230)**2));
  const highlight=15*Math.max(upper,lower)+3.5*Math.exp(-(((px-815)/145)**2+((py-435)/170)**2));
  const contrast=clamp((lum-177)*.22,-16,13);
  const lowShade=Math.exp(-(((px-440)/140)**2+((py-1010)/85)**2));
  const delta=(contrast+highlight-5*shoulder-5*lowShade)*clamp((254-lum)/32,0,1);
  // Neutral luminance adjustment with soft rolloff, retaining the original hue.
  for(let c=0;c<3;c++)out[i+c]=clamp(out[i+c]+delta,0,255);
 }
}
function signatureExtendParts(input,size,mesh){
 const count=size*size,diag=Math.SQRT2;
 const textures=[];
 for(let part=0;part<3;part++){
  const distance=new Float32Array(count),nearest=new Int32Array(count);
  const wing=part?mesh.wings[part-1].id:0;
  let seeds=0;
  const own=new Uint8Array(count),core=new Uint8Array(count);
  for(let i=0;i<count;i++){
   const p=i*4;own[i]=input[p+3]===255&&(part?mesh.labels[i]===wing:input[p+1]-input[p]>20)?1:0;
  }
  // Reject partially reconstructed edge colors and narrow fringe samples.
  // The extrapolation begins from the solid metal, not its antialias fringe.
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const i=y*size+x,d=4;
   const solid=own[i]&&x>=d&&y>=d&&x+d<size&&y+d<size&&own[i-d]&&own[i+d]&&own[i-d*size]&&own[i+d*size]&&own[i-d*size-d]&&own[i-d*size+d]&&own[i+d*size-d]&&own[i+d*size+d];
   core[i]=solid?1:0;distance[i]=solid?0:1e6;nearest[i]=solid?i:-1;if(solid)seeds++;
  }
  if(!seeds)return null;
  const relax=(i,j,c)=>{const d=distance[j]+c;if(d<distance[i]){distance[i]=d;nearest[i]=nearest[j]}};
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const i=y*size+x;
   if(x)relax(i,i-1,1);
   if(y){relax(i,i-size,1);if(x)relax(i,i-size-1,diag);if(x<size-1)relax(i,i-size+1,diag)}
  }
  for(let y=size-1;y>=0;y--)for(let x=size-1;x>=0;x--){
   const i=y*size+x;
   if(x<size-1)relax(i,i+1,1);
   if(y<size-1){relax(i,i+size,1);if(x)relax(i,i+size-1,diag);if(x<size-1)relax(i,i+size+1,diag)}
  }
  const c=document.createElement('canvas');c.width=c.height=size;
  const g=c.getContext('2d'),img=g.createImageData(size,size),out=img.data;
  for(let i=0;i<count;i++){
   if(nearest[i]<0)continue;
   const p=i*4,q=nearest[i]*4;
   out[p]=input[q];out[p+1]=input[q+1];out[p+2]=input[q+2];out[p+3]=255;
  }
  signatureSmoothExtension(out,size,core);
  if(part>0)signaturePlatinumFinish(out,size);
  g.putImageData(img,0,0);textures.push(c);
 }
 return textures;
}
// V276: restore the inward-growing seams with the original outer rim and jade S locked.
// V281: separate complete platinum wings from the stationary jade core.
function signatureBuildPressMesh(input,size){
 const labels=new Int32Array(size*size),queue=new Int32Array(size*size),parts=[];
 for(let i=0;i<labels.length;i++){
  const p=i*4;
  if(input[p+3]<100||input[p+1]-input[p]>20)labels[i]=-1;
 }
 for(let i=0;i<labels.length;i++){
  if(labels[i]!==0)continue;
  const id=parts.length+1;let head=0,tail=1,sx=0,sy=0;
  queue[0]=i;labels[i]=id;
  while(head<tail){
   const q=queue[head++],x=q%size,y=Math.floor(q/size);sx+=x;sy+=y;
   for(const k of [x>0?q-1:-1,x<size-1?q+1:-1,y>0?q-size:-1,y<size-1?q+size:-1]){
    if(k>=0&&labels[k]===0){labels[k]=id;queue[tail++]=k}
   }
  }
  parts.push({id,count:tail,x:sx/tail,y:sy/tail});
 }
 const wings=parts.sort((a,b)=>b.count-a.count).slice(0,2);
 if(wings.length!==2||wings[1].count<500)return null;
 return {size,labels,wings};
}
// Pin both ends and the outer arc. The wing expands into its recessed
// glass opening without translating the wing, its lighting, or the jade S.
// No displaced copy, independent sprite, or previous-frame edge is drawn.
function signatureMorphPoint(p,w,level){
 const dx=411-w.x,dy=415-w.y,len=Math.hypot(dx,dy)||1;
 const inward=(1-Math.hypot((p[0]-611)/394,(p[1]-630)/402))*398;
 const t=clamp((inward-12)/108,0,1),anchor=t*t*(3-2*t);
 const travel=18*clamp(level,0,1)*anchor;
 return [p[0]+dx/len*travel,p[1]+dy/len*travel];
}
// Build a real filled sidewall from the same cubic contour as the top face.
// A bounded outward normal makes the rim a surface, not a second line.
// At the outer circumference it tapers to zero, retaining the pinned tips.
function signatureBevelKnots(pts,fraction=1,maxWidth=9.2){
 let area=0;const n=pts.length;
 for(let i=0;i<n;i++){const p=pts[i],q=pts[(i+1)%n];area+=p[0]*q[1]-q[0]*p[1]}
 const sign=area>=0?1:-1;
 return pts.map((p,i)=>{
  const a=pts[(i+n-2)%n],b=pts[(i+2)%n];
  const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1;
  const nx=sign*dy/len,ny=-sign*dx/len;
  const inward=(1-Math.hypot((p[0]-611)/394,(p[1]-630)/402))*398;
  const t=clamp((inward-7)/40,0,1),fade=t*t*(3-2*t);
  const local=Math.min(Math.hypot(p[0]-a[0],p[1]-a[1]),Math.hypot(p[0]-b[0],p[1]-b[1]));
  // The stationary jade wall has a uniform physical width along the seam.
  // Use a wider, smooth taper at the two tips rather than varying with knot spacing.
  let width=Math.min(maxWidth,local*.72)*fade*fraction;
  if(maxWidth>10){
   const tip=clamp((inward-10)/60,0,1),tipFade=tip*tip*(3-2*tip);
   const cap=local*.90;
   const even=maxWidth*cap/Math.pow(Math.pow(maxWidth,6)+Math.pow(cap,6),1/6);
   const bottom=clamp((p[1]-970)/63,0,1),lowerFade=1-.55*bottom*bottom*(3-2*bottom);
   width=even*tipFade*lowerFade*fraction;
  }
  return [p[0]+nx*width,p[1]+ny*width];
 });
}
let signatureIdleFaces=null;
function signatureMorphFaces(level){
 if(!signatureMaterialMasks)return null;
 const split=signatureMaterialMasks.split&&signaturePressMesh;
 const moving=split&&level>.001;
 if(!moving&&signatureIdleFaces)return signatureIdleFaces;
 const face=new Path2D(),bevel=new Path2D(),parts=[];
 for(let k=0;k<3;k++){
  const top=new Path2D(),side=new Path2D(),rounds=Array.from({length:8},()=>new Path2D());
  const bevelWidth=k===0?17.0:9.2;
  for(const pts of signatureVectorKnots[k]){
   const knots=moving&&k>0?pts.map(p=>signatureMorphPoint(p,signaturePressMesh.wings[k-1],level)):pts;
   top.addPath(signatureCurve(knots));
   side.addPath(signatureCurve(signatureBevelKnots(knots,1,bevelWidth)));
   for(let j=0;j<rounds.length;j++)rounds[j].addPath(signatureCurve(signatureBevelKnots(knots,(rounds.length-j)/(rounds.length+1),bevelWidth)));
  }
  face.addPath(top);bevel.addPath(side);parts.push({top,side,rounds,k});
 }
 const result={face,bevel,parts};
 if(!moving)signatureIdleFaces=result;
 return result;
}
// Preserve the perimeter lip except where the lower vector tips already
// close the shell. Taper the old rim locally so it cannot produce a
// second dark wedge underneath the stationary jade tip.
const signatureRimMask=new Path2D();
signatureRimMask.ellipse(611,630,394,402,0,0,Math.PI*2);
const signatureRimInner=[];
for(let i=0;i<256;i++){
 const a=i/256*Math.PI*2;
 const delta=Math.atan2(Math.sin(a-Math.PI/2),Math.cos(a-Math.PI/2));
 const t=clamp(1-Math.abs(delta)/.29,0,1);
 const width=9-7.5*t*t*(3-2*t);
 signatureRimInner.push([611+(394-width)*Math.cos(a),630+(402-width)*Math.sin(a)]);
}
signatureRimMask.addPath(signatureCurve(signatureRimInner));
// Reconstruct the color field at 2x resolution with a monotonic cubic
// interpolant. This adds continuous subpixel shading, not new alpha edges
// or invented photographic detail. Clamp cubic overshoot to avoid halos.
function signatureCubic(a,b,c,d,t){
 const v=b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
 return clamp(v,Math.min(b,c),Math.max(b,c));
}
function signatureReconstructRGB(src,n){
 const m=n*2,out=new Uint8ClampedArray(m*m*4);
 // The two fractional positions are constant for an exact 2x reconstruction.
 const index=new Int32Array(m*4),frac=new Float32Array(m);
 for(let j=0;j<m;j++){
  const p=(j+.5)/2-.5,k=Math.floor(p);frac[j]=p-k;
  for(let a=0;a<4;a++)index[j*4+a]=clamp(k+a-1,0,n-1);
 }
 const rows=new Float32Array(n*m*3);
 for(let y=0;y<n;y++)for(let x=0;x<m;x++){
  const j=x*4,p=y*n*4,q=(y*m+x)*3;
  const a=p+index[j]*4,b=p+index[j+1]*4,c=p+index[j+2]*4,d=p+index[j+3]*4,t=frac[x];
  for(let k=0;k<3;k++)rows[q+k]=signatureCubic(src[a+k],src[b+k],src[c+k],src[d+k],t);
 }
 for(let y=0;y<m;y++){
  const j=y*4,a=index[j]*m*3,b=index[j+1]*m*3,c=index[j+2]*m*3,d=index[j+3]*m*3,t=frac[y];
  for(let x=0;x<m;x++){
   const k=x*3,p=(y*m+x)*4;
   for(let h=0;h<3;h++)out[p+h]=signatureCubic(rows[a+k+h],rows[b+k+h],rows[c+k+h],rows[d+k+h],t);
   out[p+3]=255;
  }
 }
 return out;
}
// Shared, lazy material cache: allocate high-resolution color textures only
// when the actual drawing scale benefits from them. The 830px originals
// remain the low-memory fallback; vector clipping always uses original units.
const signatureHiResMaterials=new WeakMap();
function signatureMaterialAtScale(texture,scale){
 if(!texture||scale<1.02||texture.width!==830||texture.height!==830)return texture;
 if(signatureHiResMaterials.has(texture))return signatureHiResMaterials.get(texture);
 try{
  const n=texture.width,m=n*2;
  const source=texture.getContext('2d').getImageData(0,0,n,n);
  const c=document.createElement('canvas');c.width=c.height=m;
  const g=c.getContext('2d');if(!g)throw Error('material context');
  const img=g.createImageData(m,m);img.data.set(signatureReconstructRGB(source.data,n));g.putImageData(img,0,0);
  signatureHiResMaterials.set(texture,c);return c;
 }catch{signatureHiResMaterials.set(texture,texture);return texture}
}
function signatureDrawMaterial(x,texture,scale){
 const source=signatureMaterialAtScale(texture,scale);
 x.drawImage(source,200,215,830,830);
}
// The stationary jade sidewall is shaded once from its actual contour.
// Unlike repeated translucent contour fills, this produces a single
// continuous surface with a rounded shoulder and recessed, darker base.
let signatureJadeWallTexture=null;
function signatureJadeWall(top,side,texture){
 if(signatureJadeWallTexture)return signatureJadeWallTexture;
 const n=830,count=n*n,mask=document.createElement('canvas');
 mask.width=mask.height=n;
 const mg=mask.getContext('2d',{willReadFrequently:true});
 if(!mg)return null;
 mg.translate(-200,-215);mg.fillStyle='#fff';mg.fill(top,'nonzero');
 const front=mg.getImageData(0,0,n,n).data;
 mg.save();mg.setTransform(1,0,0,1,0,0);mg.clearRect(0,0,n,n);mg.restore();
 mg.fill(side,'nonzero');
 const outer=mg.getImageData(0,0,n,n).data;
 function distance(seed){
  const d=new Float32Array(count);
  for(let i=0;i<count;i++)d[i]=seed(i)?0:1e6;
  const relax=(i,j,c)=>{d[i]=Math.min(d[i],d[j]+c)};
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=y*n+x;if(x)relax(i,i-1,1);
   if(y){relax(i,i-n,1);if(x)relax(i,i-n-1,Math.SQRT2);if(x<n-1)relax(i,i-n+1,Math.SQRT2)}
  }
  for(let y=n-1;y>=0;y--)for(let x=n-1;x>=0;x--){
   const i=y*n+x;if(x<n-1)relax(i,i+1,1);
   if(y<n-1){relax(i,i+n,1);if(x)relax(i,i+n-1,Math.SQRT2);if(x<n-1)relax(i,i+n+1,Math.SQRT2)}
  }
  return d;
 }
 const inner=distance(i=>front[i*4+3]>=128);
 const base=distance(i=>outer[i*4+3]<128);
 const c=document.createElement('canvas');c.width=c.height=n;
 const g=c.getContext('2d');if(!g)return null;
 const src=texture.getContext('2d').getImageData(0,0,n,n),out=src.data;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=y*n+x,p=i*4;
  if(inner[i]>25||front[p+3]>=128)continue;
  const dx=inner[y*n+Math.min(n-1,x+3)]-inner[y*n+Math.max(0,x-3)];
  const dy=inner[Math.min(n-1,y+3)*n+x]-inner[Math.max(0,y-3)*n+x];
  const normal=(-.45*dx-.72*dy)/(Math.hypot(dx,dy)||1);
  // Normalize between the actual face and base. Even when the sidewall
  // tapers at its tips, the entire smooth shoulder-to-base profile fits.
  const width=inner[i]+base[i];
  const t=clamp((inner[i]-.5)/Math.max(1,width-1),0,1);
  const a=clamp((width-1)/5,0,1),fade=a*a*(3-2*a);
  // Shade the entire cut face, with a rounded transition at the shoulder.
  // Reflected light follows the seam normal and the actual jade RGB,
  // rather than painting a uniform contrasting band over the whole S.
  const shoulder=clamp(t/.35,0,1),round=shoulder*shoulder*(3-2*shoulder);
  const floor=clamp((t-.58)/.42,0,1),depth=floor*floor*(3-2*floor);
  const light=clamp(.52+.65*normal,.12,.95);
  const ambient=1-round*(.19-.11*normal)-.17*depth;
  const reflected=round*(1-depth)*light;
  const bounce=[18,25,22];
  for(let k=0;k<3;k++){
   const v=out[p+k],lit=v*ambient+bounce[k]*reflected;
   out[p+k]=clamp(v+(lit-v)*fade,0,255);
  }
 }
 g.putImageData(src,0,0);signatureJadeWallTexture=c;return c;
}
function signaturePaintMorph(x,level,wall){
 const faces=signatureMorphFaces(level);
 if(!faces||!signatureMaterialTexture)return false;
 const {bevel,parts}=faces;
 x.save();x.clip(signatureRimMask,'evenodd');x.drawImage(wall,200,215);x.restore();
 // Contact shadow under the raised metal, not a stroke on the glass.
 x.save();
 const m=x.getTransform(),scale=Math.max(Math.hypot(m.a,m.b),Math.hypot(m.c,m.d));
 x.shadowColor='rgba(15,49,43,.38)';
 x.shadowBlur=clamp(5.5*scale,1,14);
 x.fillStyle='rgba(24,56,51,.13)';
 x.fill(bevel,'nonzero');
 x.restore();
 // A separate opaque caster gives the jade wall a true contact shadow.
 // Its fill is covered by the actual wall and front face; only the soft
 // occlusion remains visible on the recessed glass, never a face outline.
 const jade=parts.find(part=>part.k===0);
 if(jade&&signatureVectorKnots[0].length){
  x.save();x.shadowColor='rgba(12,39,34,.24)';
  x.shadowBlur=clamp(6.0*scale,1,15);
  x.fillStyle='#153b35';x.fill(jade.side,'nonzero');x.restore();
 }
 // Paint each sidewall with its own continuous material. Keep the bevel
 // a restrained, shaded surface rather than a bright stripe on the jade S.
 for(const {top,side,rounds,k} of parts){
  const texture=signaturePartTextures?.[k]||signatureMaterialTexture;
  if(k===0){
   const jadeWall=signatureJadeWall(top,side,texture);
   if(jadeWall){
    x.save();x.clip(side,'nonzero');signatureDrawMaterial(x,jadeWall,scale);x.restore();continue;
   }
  }
  x.save();x.clip(side,'nonzero');signatureDrawMaterial(x,texture,scale);
  const shade=x.createLinearGradient(360,270,850,985);
  // Shade the floor of the cut more strongly and recover the original
  // material toward the shoulder. A repeated thin white stroke would read
  // as thread; these nested filled surfaces instead lift the whole bevel.
  const metal=k!==0;
  shade.addColorStop(0,metal?'rgba(26,43,44,.26)':'rgba(23,51,46,.24)');
  shade.addColorStop(.45,metal?'rgba(20,39,40,.38)':'rgba(14,39,35,.36)');
  shade.addColorStop(.80,metal?'rgba(15,33,34,.43)':'rgba(10,31,28,.41)');
  shade.addColorStop(1,metal?'rgba(12,30,31,.46)':'rgba(17,42,38,.27)');
  x.fillStyle=shade;x.fillRect(200,215,830,830);
  for(let j=0;j<rounds.length;j++){
   const t=(j+1)/rounds.length;
   // Reintroduce the unshaded metal gradually, not a contrasting white line.
   const opacity=metal?.12*Math.sin(t*Math.PI*.85)+.055:.075+.11*t;
   x.save();x.clip(rounds[j],'nonzero');x.globalAlpha=opacity;
   signatureDrawMaterial(x,texture,scale);x.restore();
  }
  x.restore();
 }
 // The original front material covers its sidewall shoulder; no inset band.
 for(const {top,k} of parts){
  x.save();x.clip(top,'nonzero');signatureDrawMaterial(x,signaturePartTextures?.[k]||signatureMaterialTexture,scale);x.restore();
 }
 return true;
}
function signatureGlassSurface(){
 if(signatureGlassOptics)return signatureGlassOptics;
 const layer=document.createElement('canvas');layer.width=1660;layer.height=1660;
 const g=layer.getContext('2d');g.setTransform(2,0,0,2,-400,-430);
 g.save();g.clip(signatureInnerSphere);
 // Continuous spherical lighting across both openings, never a raised glass ribbon.
 const glass=g.createRadialGradient(455,382,24,611,630,445);
 glass.addColorStop(0,'#d4eae1');glass.addColorStop(.26,'#c0ddd2');
 glass.addColorStop(.56,'#a1c9bd');glass.addColorStop(.82,'#76a79b');
 glass.addColorStop(1,'#527d73');
 g.fillStyle=glass;g.fillRect(200,215,830,830);
 // One broad studio reflection projected across the inner sphere, not along its seams.
 g.save();g.translate(476,405);g.rotate(-.43);g.scale(172,255);
 const reflection=g.createRadialGradient(0,0,0,0,0,1);
 reflection.addColorStop(0,'rgba(250,255,252,.27)');
 reflection.addColorStop(.48,'rgba(250,255,252,.12)');
 reflection.addColorStop(1,'rgba(250,255,252,0)');
 g.fillStyle=reflection;g.fillRect(-1,-1,2,2);g.restore();
 // Spherical falloff gives the glass curvature beneath both apertures.
 g.save();g.translate(611,630);g.scale(394,402);
 const falloff=g.createRadialGradient(0,0,.62,0,0,1);
 falloff.addColorStop(0,'rgba(25,70,62,0)');falloff.addColorStop(.70,'rgba(25,70,62,.045)');falloff.addColorStop(1,'rgba(25,70,62,.19)');
 g.fillStyle=falloff;g.fillRect(-1,-1,2,2);g.restore();g.restore();
 signatureGlassOptics=layer;return layer;
}
// V250: one pixel read on a dedicated CPU staging canvas; display layers remain draw-optimized.
let signaturePetalPixels=null;
function signatureRecessSurface(){
 if(signatureRecessWall)return signatureRecessWall;
 const size=830,count=size*size,wall=document.createElement('canvas');
 wall.width=size;wall.height=size;
 const w=wall.getContext('2d');signaturePetalSurface();
 // V255: soft directional contact shadows separate the recessed glass from the shell.
 // No stacked displaced copies: each sidewall pixel belongs to the nearest
 // original shell material, so the two ends of the cutout meet cleanly.
 const input=signaturePetalPixels;
 const distance=new Float32Array(count),nearest=new Int32Array(count);
 for(let i=0;i<count;i++){
  const opaque=input[i*4+3]>=128;
  distance[i]=opaque?0:1e6;nearest[i]=opaque?i:-1;
 }
 const relax=(i,j,cost)=>{
  const d=distance[j]+cost;
  if(d<distance[i]){distance[i]=d;nearest[i]=nearest[j]}
 };
 const diag=Math.SQRT2;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x;
  if(x>0)relax(i,i-1,1);
  if(y>0){relax(i,i-size,1);if(x>0)relax(i,i-size-1,diag);if(x<size-1)relax(i,i-size+1,diag)}
 }
 for(let y=size-1;y>=0;y--)for(let x=size-1;x>=0;x--){
  const i=y*size+x;
  if(x<size-1)relax(i,i+1,1);
  if(y<size-1){relax(i,i+size,1);if(x>0)relax(i,i+size-1,diag);if(x<size-1)relax(i,i+size+1,diag)}
 }
 // V280: smooth the contact-normal field before shading the two silver seams.
 // Work on cached distances, not the visible artwork or silhouette.
 const softDistance=new Float32Array(count),tmpDistance=new Float32Array(count);
 const weights=[1,4,6,4,1];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  let sum=0;for(let k=-2;k<=2;k++)sum+=weights[k+2]*Math.min(40,distance[y*size+Math.max(0,Math.min(size-1,x+k))]);
  tmpDistance[y*size+x]=sum/16;
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  let sum=0;for(let k=-2;k<=2;k++)sum+=weights[k+2]*tmpDistance[Math.max(0,Math.min(size-1,y+k))*size+x];
  softDistance[y*size+x]=sum/16;
 }
 const img=w.createImageData(size,size),out=img.data;

 const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t)};
 for(let i=0;i<count;i++){
  const p=nearest[i];let d=Math.max(0,distance[i]-.5);
  if(p<0||input[i*4+3]===255)continue;
  const x=i%size,y=Math.floor(i/size);
  // The glass is behind a continuous, material-matched circular shell edge.
  const radial=Math.hypot((x+200-611)/394,(y+215-630)/402);
  const inward=(1-radial)*398;
  if(inward<-.75)continue;
  const lip=1-smooth(2.2,8.0,inward);
  if(d>26&&lip<=0)continue;
  const edgeFade=smooth(3,27,inward);
  const silver=input[p*4+1]-input[p*4]<=20;
  const polishMix=silver?smooth(12,40,inward)*smooth(.6,3,d):0;
  d+=(Math.max(0,softDistance[i]-.5)-d)*polishMix;
  // Estimate the normal across a wider footprint to avoid stair-step lighting
  // on the curved material edges. Fade wall thickness at the tapered tips.
  const span=silver?6:5,normalField=softDistance;
  const x0=Math.max(0,x-span),x1=Math.min(size-1,x+span);
  const y0=Math.max(0,y-span),y1=Math.min(size-1,y+span);
  const dx=normalField[y*size+x1]-normalField[y*size+x0];
  const dy=normalField[y1*size+x]-normalField[y0*size+x];
  const facing=(-.45*dx-.72*dy)/(Math.hypot(dx,dy)||1);
  const width=4.0+5.5*edgeFade;
  const bevel=smooth(0,width,d);
  const wallAlpha=(1-smooth(width*.70,width+1.6,d))*edgeFade;
  // The cut face retains the shell material; light rolls off into the cavity.
  const shade=1-bevel*(.25-(silver?.055:.09)*facing);
  // Soft ambient occlusion on the glass floor, not a painted outline.
  const depth=Math.max(0,d-width*.56);
  const spread=5.0+1.8*(1-facing);
  const shadow=(.34-(silver?.045:.085)*facing)*Math.exp(-depth/spread)*(1-smooth(16,23,d))*edgeFade;
  const sideAlpha=wallAlpha+(1-wallAlpha)*shadow;
  // At the circumference the shell itself, not the glass, owns the silhouette.
  const a=lip+(1-lip)*sideAlpha;
  const k=i*4,q=p*4;
  // Blend neighboring nearest-source samples at the tapered junctions only.
  // This removes hard color switches where two material edges converge.
  let rr=input[q],gg=input[q+1],bb=input[q+2];
  if(inward<29&&d>0){
   let sr=0,sg=0,sb=0,sw=0;
   for(let oy=-4;oy<=4;oy+=2)for(let ox=-4;ox<=4;ox+=2){
    const xx=x+ox,yy=y+oy;
    if(xx<0||xx>=size||yy<0||yy>=size)continue;
    const j=yy*size+xx,n=nearest[j];
    if(n<0)continue;
    const weight=Math.exp(-(ox*ox+oy*oy)/18)*Math.exp(-Math.abs(distance[j]-distance[i])/6);
    sr+=input[n*4]*weight;sg+=input[n*4+1]*weight;sb+=input[n*4+2]*weight;sw+=weight;
   }
   const mix=(1-smooth(11,29,inward))*smooth(0,3,d);
   if(sw){rr+=(sr/sw-rr)*mix;gg+=(sg/sw-gg)*mix;bb+=(sb/sw-bb)*mix}
  }
  const colors=[rr,gg,bb];
  for(let c=0;c<3;c++){
   const material=Math.min(255,Math.max(0,colors[c]*shade));
   const shell=colors[c];
   const side=material*wallAlpha+(1-wallAlpha)*shadow*[40,74,67][c];
   out[k+c]=Math.round((shell*lip+side*(1-lip))/Math.max(.0001,a));
  }
  out[k+3]=Math.round(a*255);

 }
 w.putImageData(img,0,0);
 signaturePressMesh=signatureBuildPressMesh(input,size);
 signatureVectorEdges=signatureTraceEdges(input,size,signaturePressMesh);
 signatureVectorMaterial(input,size,nearest);
 signaturePetalPixels=null;
 signatureRecessWall=wall;return wall;
}
// Cache gentle, localized studio reflections on the original platinum petals.
function signaturePetalSurface(){
 if(signaturePolishedPetals)return signaturePolishedPetals;
 const staging=document.createElement('canvas');staging.width=830;staging.height=830;
 const g=staging.getContext('2d',{willReadFrequently:true});g.translate(-200,-215);
 g.drawImage(signatureOriginal,0,0,1254,1254);
 g.globalCompositeOperation='source-atop';
 for(const [px,py,rx,ry,alpha] of [[748,369,147,122,.105],[422,937,95,58,.075]]){
  g.save();g.translate(px,py);g.scale(rx,ry);
  const light=g.createRadialGradient(0,0,0,0,0,1);
  light.addColorStop(0,'rgba(255,255,255,'+alpha+')');
  light.addColorStop(.48,'rgba(255,255,255,'+(alpha*.45)+')');
  light.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=light;g.fillRect(-1,-1,2,2);g.restore();
 }
 // V251: remove source-mask stair steps without blurring the actual material.
 // A separable Gaussian coverage reconstruction rounds small contour defects;
 // the contrast remap restores a crisp, antialiased boundary.
 g.globalCompositeOperation='source-over';g.setTransform(1,0,0,1,0,0);
 const edgeImage=g.getImageData(0,0,830,830),pixels=edgeImage.data,original=new Uint8ClampedArray(pixels);
 const n=830,kernel=[1,6,15,20,15,6,1],sum=64;
 const horizontal=new Float32Array(n*n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const p=y*n+x;let v=0;
  for(let k=-3;k<=3;k++)v+=original[(y*n+Math.max(0,Math.min(n-1,x+k)))*4+3]*kernel[k+3];
  horizontal[p]=v/sum;
 }
 for(let y=3;y<n-3;y++)for(let x=3;x<n-3;x++){
  const p=y*n+x,i=p*4;let v=0;
  for(let k=-3;k<=3;k++)v+=horizontal[p+k*n]*kernel[k+3];
  const t=Math.max(0,Math.min(1,(v/(sum*255)-.27)/.46));
  const alpha=Math.round(255*t*t*(3-2*t));
  if(alpha===original[i+3]&&(alpha===0||alpha===255))continue;
  pixels[i+3]=alpha;
  if(!alpha||original[i+3]===255)continue;
  // Recover the neighboring original material color, not a dark fringe.
  let coverage=0,r=0,green=0,blue=0;
  for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){
   const j=i+(dy*n+dx)*4,w=original[j+3]*kernel[dx+3]*kernel[dy+3];
   coverage+=w;r+=original[j]*w;green+=original[j+1]*w;blue+=original[j+2]*w;
  }
  if(coverage){pixels[i]=r/coverage;pixels[i+1]=green/coverage;pixels[i+2]=blue/coverage}
 }
 // Restore fine local contrast only inside fully opaque material; never sharpen alpha or glass seams.
 // Preserve the approved coverage; recover two spatial scales of material detail only in the opaque interior.
 for(let y=3;y<n-3;y++)for(let x=3;x<n-3;x++){
  const i=(y*n+x)*4;
  if([0,-4,4,-n*4,n*4,-12,12,-n*12,n*12].some(d=>original[i+d+3]!==255))continue;
  const lum=.2126*original[i]+.7152*original[i+1]+.0722*original[i+2];
  for(let c=0;c<3;c++){
   const j=i+c,v=original[j],fine=(original[j-4]+original[j+4]+original[j-n*4]+original[j+n*4])*.25;
   const broad=(original[j-12]+original[j+12]+original[j-n*12]+original[j+n*12])*.25;
   pixels[j]=clamp(v+clamp((v-fine)*1.05+(v-broad)*.62,-17,17)+clamp((lum-145)*.12,-12,12),0,255);
  }
 }
 // Share the already processed bytes with the sidewall builder, no second readback.
 signaturePetalPixels=edgeImage.data;
 const layer=document.createElement('canvas');layer.width=830;layer.height=830;
 layer.getContext('2d').putImageData(edgeImage,0,0);
 signaturePolishedPetals=layer;return layer;
}
// Cache the same optical gradient once; per-frame movement is a scaled sprite.
let signatureGlowSprite=null;
function signatureGlowSurface(){
 if(signatureGlowSprite)return signatureGlowSprite;
 const c=document.createElement('canvas');c.width=c.height=256;
 const g=c.getContext('2d'),glow=g.createRadialGradient(128,128,0,128,128,128);
 glow.addColorStop(0,'rgba(255,255,253,1)');
 glow.addColorStop(.25,'rgba(249,255,252,.94)');
 glow.addColorStop(.52,'rgba(222,255,243,.63)');
 glow.addColorStop(.78,'rgba(170,245,222,.18)');
 glow.addColorStop(1,'rgba(166,238,215,0)');
 g.fillStyle=glow;g.fillRect(0,0,256,256);
 signatureGlowSprite=c;return c;
}
function paintLogoOrb(x,cx,cy,r,phase,energy,reduced){
 // V269: never display the obsolete substitute while the real S loads.
 if(!signatureOriginal.complete||!signatureOriginal.naturalWidth)return;
 // Fixed outer sphere, jade S and rings; the silver wing contours morph inward.
 const breath=reduced?0:signatureBreathLight;
 x.save();x.translate(cx,cy);x.scale(r/403*398/394,r/403*398/402);x.translate(-611,-630);
 x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';
 // The glass, highlights and original petals share the same outer envelope.
 x.clip(signatureSilhouette);
 x.drawImage(signatureGlassSurface(),200,215,830,830);
 x.save();x.clip(signatureInnerSphere);
 const voice=signatureVoiceLevel;
 // The cool light follows bass only, with an independent soft optical sigh.
 const musicGlow=clamp(.09*signatureFlowLevel+.28*signatureBassLight+.16*signatureBreathLight,0,1)*(1-.68*voice);
 if(musicGlow>.003){
  x.fillStyle='rgba(233,255,247,'+(.78*musicGlow)+')';x.fillRect(200,215,830,830);
  const wash=x.createLinearGradient(360,270,850,985);
  wash.addColorStop(0,'rgba(255,255,255,'+(.42*musicGlow)+')');
  wash.addColorStop(.52,'rgba(212,255,241,'+(.30*musicGlow)+')');
  wash.addColorStop(1,'rgba(245,255,252,'+(.47*musicGlow)+')');
  x.fillStyle=wash;x.fillRect(200,215,830,830);
 }
 // Soft white-mint light under the entire shell, including both glass apertures.
 if(voice>.003){
  const v=voice*(reduced ? .72 : (.78+.22*Math.sin(phase*3)));
  x.fillStyle='rgba(232,255,246,'+(.32*v)+')';
  x.fillRect(200,215,830,830);
  const a=x.createRadialGradient(510,410,40,611,630,435);
  a.addColorStop(0,'rgba(255,255,253,'+(.40*v)+')');
  a.addColorStop(.5,'rgba(231,255,246,'+(.22*v)+')');
  a.addColorStop(1,'rgba(181,241,222,'+(.06*v)+')');
  x.fillStyle=a;x.fillRect(200,215,830,830);
 }
 // Liquid light: continuous downward travel, a wide luminous head and a soft trailing ribbon.
 // The bass adds brightness, never gates the flowing light. All samples stay behind the shell.
 const amp=signatureFlowLevel*(.76+.24*signatureBassLight)*(1-.60*voice);
 if(amp>.008){
  const sprite=signatureGlowSurface();
  for(let j=0;j<2;j++){
   const track=signatureLightTracks[j];
   for(const [offset,weight,rr] of [[.14,.28,150],[.07,.58,145],[0,1,125]]){
    const p=reduced?.5:(signatureFlowPhase+j*.36-offset+1)%1;
    const edge=clamp(Math.min(p,1-p)/.13,0,1),fade=edge*edge*(3-2*edge);
    const [px,py]=signatureLightAt(track,p);
    x.globalAlpha=clamp(amp*weight*fade,0,1);
    x.drawImage(sprite,px-rr,py-rr,rr*2,rr*2);
   }
  }
  x.globalAlpha=1;
 }
 // Warm warnings stay behind the shell, so only recessed glass is colored.
 const amber=signatureAmber*(1-signatureRed),red=signatureRed;
 if(amber>.002){
  x.fillStyle='rgba(255,162,55,'+(.80*amber)+')';x.fillRect(200,215,830,830);
 }
 if(red>.002){
  x.fillStyle='rgba(255,52,38,'+(.88*red)+')';x.fillRect(200,215,830,830);
 }
 x.restore();
 // V292: morph the actual wing contours, retaining the stationary jade core.
 const wall=signatureRecessSurface();
 if(!signaturePaintMorph(x,breath,wall)){x.drawImage(wall,200,215);x.drawImage(signaturePetalSurface(),200,215)}
 x.restore();
}

// Render vector coverage above the physical display resolution, then resolve
// once into the actual destination. No CSS blur, no enlargement of the source
// PNG, no full-screen 4K allocation. The same path serves Home, Music and Lab.
const signatureResolveCache=new WeakMap();
function signatureResolvedPaint(x,cx,cy,r,state){
 const m=x.getTransform(),sx=Math.hypot(m.a,m.b),sy=Math.hypot(m.c,m.d);
 const physical=2*r*Math.max(sx,sy);
 if(!Number.isFinite(physical)||physical<90||physical>1200||Math.abs(sx-sy)>.02*Math.max(sx,sy)||Math.abs(m.b)+Math.abs(m.c)>.001){
  paintLogoOrb(x,cx,cy,r,state.phase||0,0,!!state.reduced);return;
 }
 const moving=!!(signatureBassLight||signatureBreathLight||signatureFlowLevel||signatureVoiceLevel||signatureAmber||signatureRed);
 // At typical phone/desktop dimensions 2x; cap work on large Retina displays.
 const factor=physical<=760?2:1.5;
 const size=Math.ceil(physical*factor);
 let v=signatureResolveCache.get(x.canvas);
 if(!v){
  const c=document.createElement('canvas');
  const colorSpace=x.getContextAttributes?.()?.colorSpace||'srgb';
  const g=c.getContext('2d',{alpha:true,colorSpace})||c.getContext('2d');
  if(!g){paintLogoOrb(x,cx,cy,r,state.phase||0,0,!!state.reduced);return}
  v={c,g,idle:false};signatureResolveCache.set(x.canvas,v);
 }
 const {c,g}=v;
 if(c.width!==size||c.height!==size){c.width=c.height=size;v.idle=false}
 if(moving||!v.idle){
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,size,size);
  paintLogoOrb(g,size/2,size/2,size/2,state.phase||0,0,!!state.reduced);
  v.idle=!moving;
 }
 x.save();x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';
 x.drawImage(c,cx-r,cy-r,r*2,r*2);x.restore();
}
function paint(x,cx,cy,r,state={}){
 if(!signatureOriginal.complete||!signatureOriginal.naturalWidth)return false;
 signatureBassLight=clamp(state.bass||0,0,1);signatureBreathLight=clamp(state.breath||0,0,1);
 signatureFlowPhase=state.flowPhase||0;signatureFlowLevel=clamp(state.flow||0,0,1);
 signatureVoiceLevel=clamp(state.voice||0,0,1);signatureAmber=clamp(state.amber||0,0,1);signatureRed=clamp(state.red||0,0,1);
 signatureResolvedPaint(x,cx,cy,r,state);return true;
}
let voicePhase='',voiceUntil=0,breathStart=-1,nextBreath=performance.now()+60000,flow=0,bass=0,voice=0,last=0,phase=0,frame=0,lastPaint=-Infinity,wasPlaying=false,track='',dirty=true;
const reduce=matchMedia('(prefers-reduced-motion: reduce)'),bands=new Float32Array(8);
const wideGamut=matchMedia('(color-gamut: p3)');
const hdrMedia=matchMedia('(dynamic-range: high)');
let hdrDevice=null,hdrPipeline=null,hdrSampler=null,hdrInit=null,hdrFailed=false;
const hdrViews=new Map();
const HDR_SHADER=`
@group(0) @binding(0) var tex: texture_2d<f32>;
@group(0) @binding(1) var smp: sampler;
struct VOut { @builtin(position) pos: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) n:u32)->VOut {
 var p=array<vec2f,3>(vec2f(-1.,-1.),vec2f(3.,-1.),vec2f(-1.,3.));
 var o:VOut; o.pos=vec4f(p[n],0.,1.); o.uv=vec2f((p[n].x+1.)*.5,(1.-p[n].y)*.5); return o;
}
@fragment fn fs(i:VOut)->@location(0) vec4f {
 let c=textureSample(tex,smp,i.uv);
 let l=dot(c.rgb,vec3f(.22897,.69174,.07929));
 let neutral=1.-smoothstep(.10,.34,max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)));
 let mint=smoothstep(.02,.12,c.g-c.r);
 let highlight=smoothstep(.90,.995,l)*max(neutral*.65,mint);
 let a=highlight*.07*smoothstep(.99,1.,c.a);
 let emitted=mix(vec3f(1.48,1.48,1.48),vec3f(1.12,1.55,1.40),mint);
 return vec4f(emitted*a,a);
}`;
function hideHDR(){for(const v of hdrViews.values())v.canvas.style.display='none'}
function failHDR(){hdrFailed=true;hideHDR();for(const v of hdrViews.values()){try{v.texture?.destroy();v.ctx.unconfigure()}catch{}v.canvas.remove()}hdrViews.clear()}
function initHDR(){
 if(hdrFailed||!hdrMedia.matches||!navigator.gpu)return;
 if(hdrInit)return;
 hdrInit=(async()=>{
  const adapter=await navigator.gpu.requestAdapter();if(!adapter)throw Error('No HDR adapter');
  const device=await adapter.requestDevice();
  const module=device.createShaderModule({code:HDR_SHADER});
  const info=await module.getCompilationInfo();if(info.messages.some(m=>m.type==='error'))throw Error('HDR shader');
  const pipeline=await device.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vs'},fragment:{module,entryPoint:'fs',targets:[{format:'rgba16float'}]},primitive:{topology:'triangle-list'}});
  hdrDevice=device;hdrPipeline=pipeline;hdrSampler=device.createSampler({magFilter:'linear',minFilter:'linear'});
  device.lost.then(failHDR);device.addEventListener('uncapturederror',failHDR);wake();
 })().catch(failHDR);
}
function hdrPaint(source){
 // The extended-range layer is never a substitute for native SDR detail.
 if(!hdrMedia.matches||hdrFailed){hideHDR();return}
 if(!hdrDevice){initHDR();return}
 if(!source?.isConnected||!source.width||!source.height||!visible(source))return;
 let v=hdrViews.get(source);
 try{
  const parent=source.offsetParent||source.parentElement;if(!parent)return;
  if(!v){
   const canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');canvas.dataset.signatureHdr='1';
   canvas.style.cssText='position:absolute;pointer-events:none;display:none;background:transparent;margin:0;padding:0;border:0;filter:none;opacity:1;dynamic-range-limit:no-limit';
   const ctx=canvas.getContext('webgpu');if(!ctx)throw Error('HDR context');
   v={canvas,ctx,texture:null,w:0,h:0};hdrViews.set(source,v);parent.append(canvas);
  }
  if(v.canvas.parentElement!==parent)parent.append(v.canvas);
  const css=getComputedStyle(source),w=source.width,h=source.height;
  Object.assign(v.canvas.style,{left:source.offsetLeft+'px',top:source.offsetTop+'px',width:source.offsetWidth+'px',height:source.offsetHeight+'px',transform:css.transform,transformOrigin:css.transformOrigin,zIndex:String((Number.parseInt(css.zIndex,10)||0)+1)});
  if(v.w!==w||v.h!==h){
   v.texture?.destroy();v.canvas.width=w;v.canvas.height=h;
   v.ctx.configure({device:hdrDevice,format:'rgba16float',colorSpace:wideGamut.matches?'display-p3':'srgb',alphaMode:'premultiplied',toneMapping:{mode:'extended'}});
   if(v.ctx.getConfiguration?.()?.toneMapping?.mode!=='extended')throw Error('Extended HDR not available');
   v.texture=hdrDevice.createTexture({size:[w,h],format:'rgba8unorm',usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT});
   v.bind=hdrDevice.createBindGroup({layout:hdrPipeline.getBindGroupLayout(0),entries:[{binding:0,resource:v.texture.createView()},{binding:1,resource:hdrSampler}]});v.w=w;v.h=h;
  }
  hdrDevice.queue.copyExternalImageToTexture({source},{texture:v.texture,colorSpace:wideGamut.matches?'display-p3':'srgb',premultipliedAlpha:false},[w,h]);
  const encoder=hdrDevice.createCommandEncoder(),pass=encoder.beginRenderPass({colorAttachments:[{view:v.ctx.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store',clearValue:{r:0,g:0,b:0,a:0}}]});
  pass.setPipeline(hdrPipeline);pass.setBindGroup(0,v.bind);pass.draw(3);pass.end();hdrDevice.queue.submit([encoder.finish()]);
  v.canvas.style.display='block';
 }catch{failHDR()}
}
function syncHDRVisibility(){for(const [source,v] of hdrViews){if(!source.isConnected||!visible(source)||(document.getElementById('svSoundLabDialog')?.open&&source.getRootNode()===document)){v.canvas.style.display='none';if(!source.isConnected){try{v.texture?.destroy();v.ctx.unconfigure()}catch{}v.canvas.remove();hdrViews.delete(source)}}}}
hdrMedia.addEventListener?.('change',()=>{if(!hdrMedia.matches)hideHDR();else{initHDR();wake()}});

function qualityContext(canvas){
 try{if(wideGamut.matches){const p3=canvas.getContext('2d',{alpha:true,colorSpace:'display-p3'});if(p3)return p3}}catch{}
 return canvas.getContext('2d',{alpha:true});
}
let renderCost=0,frameInterval=1000/60,lastTick=-Infinity;
const pulse=()=>{const t=performance.now();if(breathStart<0||t-breathStart>=5600){breathStart=t;nextBreath=t+60000}dirty=true;scheduleFrame()};
function presence(p){if(p==='listening'||p==='speaking'||p==='thinking'){voicePhase=p;voiceUntil=performance.now()+72000;pulse()}else if(p==='end'||p==='stop'||p==='listening-end'){voicePhase='';voiceUntil=0;dirty=true}else if(p==='ack'||p==='text')pulse();scheduleFrame();}
document.addEventListener('seyveo:assistant-presence',e=>presence(e.detail?.phase));
 // R145: opt-in, same-origin live test link. Only normalized levels and
 // existing presence states leave this tab; never audio, transcripts or text.
 // No extra analyser or AudioContext, and no timer until a lab subscribes.
 (()=>{if(typeof BroadcastChannel!=='function')return;
  let channel;try{channel=new BroadcastChannel('seyveo-signature-live-v1')}catch{return}
  const subscribers=new Map(),sampleBands=new Float32Array(8);
  let timer=0,serial=0;
  const sourceId=globalThis.crypto?.randomUUID?.()||String(Math.random());
  function send(){
   const now=performance.now();
   for(const [id,until] of subscribers)if(now>until)subscribers.delete(id);
   if(!subscribers.size){clearInterval(timer);timer=0;return;}
   const audio=document.getElementById('sayviMusicAudio');
   let musicState;try{musicState=window.SEYVEO_MUSIC?.state?.()}catch{}
   const playing=!!(musicState?.playing||(audio&&!audio.paused&&!audio.ended&&!audio.error));
   const phase=voiceUntil>now&&['listening','thinking','speaking'].includes(voicePhase)?voicePhase:'';
   let spectrum=false,energy=0,peak=0;
   if(playing){try{
    sampleBands.fill(0);
    spectrum=!!window.SEYVEO_MOBILE_AUDIO?.readOutputSpectrum?.(sampleBands);
    if(spectrum){
     const values=Array.from(sampleBands,v=>Number.isFinite(v)?clamp(v,0,1):0);
     energy=clamp(Math.sqrt(values.reduce((sum,v)=>sum+v*v,0)/values.length),0,1);
     peak=values[0];
    }
   }catch{}}
   const state=phase||(playing?'music':'idle');
   const voice=phase==='speaking'?.82:phase==='listening'?.72:phase==='thinking'?.56:0;
   const packet={type:'sample',sourceId,serial:++serial,state,voice,music:state==='music'?energy:0,peak:state==='music'?peak:0,playing,spectrum};
   for(const id of subscribers.keys())channel.postMessage({...packet,to:id});
  }
  channel.onmessage=e=>{
   const m=e.data;if(!m||typeof m.id!=='string'||m.id.length>120)return;
   if(m.type==='hello'){subscribers.set(m.id,performance.now()+12000);if(!timer)timer=setInterval(send,100);send();}
   else if(m.type==='bye'){subscribers.delete(m.id);if(!subscribers.size&&timer){clearInterval(timer);timer=0;}}
  };
  document.addEventListener('seyveo:assistant-presence',()=>{if(subscribers.size)send()});
  document.addEventListener('seyveo:music-state',()=>{if(subscribers.size)send()});
  window.addEventListener('pagehide',()=>{if(timer)clearInterval(timer);timer=0;subscribers.clear()});
 })();

function visible(el){if(!el.isConnected||!el.getClientRects().length)return false;const b=el.getBoundingClientRect(),w=el.ownerDocument.defaultView||window;return b.width>0&&b.height>0&&b.bottom>0&&b.right>0&&b.top<w.innerHeight&&b.left<w.innerWidth&&w.getComputedStyle(el).visibility!=='hidden'}
function mount(parent,kind){
 if(!parent)return;
 const existing=[...parent.children].filter(n=>n.matches?.('canvas[data-seyveo-signature]'));
 if(existing.length){for(const duplicate of existing.slice(1))duplicate.remove();return;}
 const c=document.createElement('canvas');c.dataset.seyveoSignature=kind;c.setAttribute('aria-hidden','true');c.width=c.height=kind==='dock'||kind==='chat'||kind==='lab-mini'?128:512;
 if(kind==='lab-mini'){c.style.cssText='display:block;width:100%;height:100%;position:absolute;inset:0;pointer-events:none';parent.style.setProperty('background','transparent','important');parent.style.setProperty('border','0','important');parent.style.setProperty('box-shadow','none','important');parent.dataset.signatureMounted='1';const root=parent.getRootNode();if(!root.querySelector('style[data-signature-mini]')){const style=document.createElement('style');style.dataset.signatureMini='1';style.textContent='.sv-live-orb[data-signature-mounted]::before,.sv-live-orb[data-signature-mounted]::after{content:none!important;display:none!important}';root.append(style)}}
 parent.append(c);dirty=true;
}
function mountAll(){
 mount(document.getElementById('orb'),'home');
 mount(document.querySelector('#sayviMusicStage .sv-now-fallback'),'player');
 mount(document.querySelector('#svMusicHome .sv-music-scene'),'music-home');
 mount(document.getElementById('assistantButton'),'dock');
 mount(document.getElementById('sayviTopActions'),'chat');
 const dialog=document.getElementById('svSoundLabDialog');
 const lab=dialog?.querySelector('#svSoundLabFrame')?.shadowRoot;
 if(lab)for(const el of lab.querySelectorAll('.sv-live-orb'))mount(el,'lab-mini');
}
// Pilot mode is explicit. One renderer in this document, one cached frame,
// zero new WebGL contexts on the individual visual surfaces.
const sharedEnabled=new URLSearchParams(location.search).get('signature')!=='legacy';
let sharedFrame=null,sharedFailed=false,sharedReady=false,sharedFirst=false,sharedTimer=0,sharedSize=0,sharedTargets=[],sharedSizes=[],sharedFPS=0,sharedInfo=null,sharedSnapshot=null,sharedLastSample=-Infinity;
let chatCanvas=null,chatPhase='',chatUntil=0;
function attachChat(c){if(!c||c.ownerDocument.defaultView?.parent!==window)return;chatCanvas=c;chatPhase='';chatUntil=0;wake();}
function detachChat(c){if(c!==chatCanvas)return;chatCanvas=null;chatPhase='';chatUntil=0;wake();}
function chatPresence(c,p){if(c!==chatCanvas)return;if(['listening','thinking','speaking'].includes(p)){chatPhase=p;chatUntil=performance.now()+72000;}else if(['end','stop','listening-end'].includes(p)){chatPhase='';chatUntil=0;}else if(p==='ack'||p==='text')pulse();scheduleFrame();}
function sharedState(value){document.documentElement.dataset.signatureEngine=value;}
function sharedAPI(){try{return sharedFrame?.contentWindow?.SEYVEO_SIGNATURE_ENGINE||null}catch{return null}}
function sharedFail(reason){clearTimeout(sharedTimer);sharedTimer=0;sharedFailed=true;sharedReady=false;sharedFirst=false;sharedFrame?.remove();sharedFrame=null;sharedSnapshot=null;sharedState('fallback');console.warn('SEYVEO shared renderer:',reason);wake();}
function sharedDraw(){
 if(!sharedSnapshot)return;
 for(let i=0;i<sharedTargets.length;i++){
  const c=sharedTargets[i],size=sharedSizes[i];
  if(!c.isConnected||!size)continue;
  if(c.width!==size||c.height!==size)c.width=c.height=size;
  const g=qualityContext(c);if(!g)continue;
  g.save();g.globalCompositeOperation='copy';g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  g.drawImage(sharedSnapshot,0,0,size,size);g.restore();
  c.dataset.signaturePainted='1';c.dataset.signaturePixelSize=String(size);c.dataset.signatureBuild='150-shared';
 }
}
if(sharedEnabled){
 sharedState('loading');
 window.SEYVEO_SIGNATURE_FRAME=Object.freeze({
  ready(w){if(w!==sharedFrame?.contentWindow)return;sharedReady=true;sharedState('ready');scheduleFrame();},
  present(w,source,info){if(w!==sharedFrame?.contentWindow||sharedFailed||!source?.width||document.hidden)return;
   try{
    if(!sharedSnapshot)sharedSnapshot=document.createElement('canvas');
    if(sharedSnapshot.width!==source.width||sharedSnapshot.height!==source.height){sharedSnapshot.width=source.width;sharedSnapshot.height=source.height;}
    const g=sharedSnapshot.getContext('2d',{alpha:true});if(!g)throw Error('Canvas 2D');
    g.globalCompositeOperation='copy';g.drawImage(source,0,0);
    sharedInfo=info;sharedFPS=Number(info?.fps)||0;
    if(!sharedFirst){sharedFirst=true;clearTimeout(sharedTimer);sharedTimer=0;hideHDR();sharedState('r150');}
    sharedDraw();
   }catch(error){sharedFail(error.message);}
  },
  error(w,reason){if(w===sharedFrame?.contentWindow)sharedFail(reason);},
  lost(w){if(w!==sharedFrame?.contentWindow)return;sharedState('recovering');clearTimeout(sharedTimer);sharedTimer=setTimeout(()=>sharedFail('WebGL restoration timeout'),12000);},
  restored(w){if(w!==sharedFrame?.contentWindow)return;clearTimeout(sharedTimer);sharedTimer=0;sharedState('r150');scheduleFrame();}
 });
}
function sharedTick(targets,sizes,playing,spectrum,labCanvas){
 if(!sharedEnabled||sharedFailed)return false;
 sharedTargets=targets;sharedSizes=sizes;
 const labBox=labCanvas?.getBoundingClientRect();
 const labSide=labBox?2*Math.min(labBox.width*.44,labBox.height*.43)*.95*.80:0;
 const size=Math.max(128,Math.min(1024,Math.ceil(Math.max(labSide,...targets.map(c=>{const b=c.getBoundingClientRect();return Math.max(b.width,b.height)}))/16)*16));
 if(!sharedFrame){
  const f=document.createElement('iframe');f.title='SEYVEO shared graphics engine';f.tabIndex=-1;f.setAttribute('aria-hidden','true');
  f.style.cssText='position:fixed;left:0;top:0;opacity:0;pointer-events:none;border:0;margin:0;padding:0;z-index:-1;';
  f.style.width=f.style.height=size+'px';sharedSize=size;sharedFrame=f;
  f.src=new URL('seyveo-3d-test.html?embed=signature&v=150',location.href).href;
  document.body.append(f);sharedTimer=setTimeout(()=>sharedFail('Initial frame timeout'),25000);
 }
 if(size!==sharedSize){sharedFrame.style.width=sharedFrame.style.height=size+'px';sharedSize=size;}
 const api=sharedAPI();
 if(api){
  api.suspend(false);
  const now=performance.now();
  if(now-sharedLastSample>=85||dirty){
   sharedLastSample=now;
   const state=(chatCanvas&&chatPhase)||voicePhase||((playing&&spectrum)?'music':'idle');
   const energy=playing&&spectrum?Math.sqrt(Array.from(bands,x=>Number.isFinite(x)?clamp(x,0,1)**2:0).reduce((a,b)=>a+b,0)/bands.length):0;
   const voiceLevel=state==='listening'?.72:state==='thinking'?.56:state==='speaking'?.82:0;
   if(state==='idle')api.idle();else api.setActivity({state,voice:voiceLevel,music:state==='music'?energy:0,peak:state==='music'?clamp(bands[0]||0,0,1):0});
  }
 }
 if(!sharedFirst){clearTimeout(idleTimer);idleTimer=setTimeout(()=>{idleTimer=0;scheduleFrame()},150);return true;} // Never display the old model during normal loading.
 if(targets.some((c,i)=>c.width!==sizes[i]||c.height!==sizes[i]||c.dataset.signatureBuild!=='150-shared'))sharedDraw();
 dirty=false;
 clearTimeout(idleTimer);idleTimer=setTimeout(()=>{idleTimer=0;scheduleFrame()},playing||voicePhase||chatPhase?100:500);
 return true;
}
function tick(t){
 frame=0;if(document.hidden)return;
 if(hdrViews.size)syncHDRVisibility();
 if(t-lastTick<frameInterval-.5){scheduleFrame();return;}
 lastTick=t;const dt=last?Math.min(100,t-last):33;last=t;
 const audio=document.getElementById('sayviMusicAudio'),state=window.SEYVEO_MUSIC?.state?.();
 const playing=!!(state?.playing||(audio&&!audio.paused&&!audio.ended&&!audio.error)),source=audio?.currentSrc||audio?.getAttribute('src')||'';
 if(playing&&(!wasPlaying||source!==track))pulse();wasPlaying=playing;track=source;
 if(t>=nextBreath)pulse();
 if(voiceUntil&&t>=voiceUntil){voicePhase='';voiceUntil=0}
 const v=voicePhase==='speaking'?1:voicePhase==='listening'?.65:voicePhase==='thinking'?.42:0;
 const mix=(a,b,k)=>a+(b-a)*(1-Math.exp(-dt/k));
 let b=0,spectrum=false;bands.fill(0);try{if(playing&&window.SEYVEO_MOBILE_AUDIO?.readOutputSpectrum?.(bands)){spectrum=true;b=clamp(bands[0]||0,0,1)}}catch{}
 flow=mix(flow,playing?1:0,playing?400:650);bass=mix(bass,b,150);voice=mix(voice,v,v?160:440);
 if(flow>.005&&!reduce.matches)phase=(phase+dt/4800)%1;
 const breath=breathStart<0||t-breathStart>=5600?0:Math.pow(Math.sin(Math.PI*clamp((t-breathStart)/5600,0,1)),2);
 if(breathStart>=0&&t-breathStart>=5600){breathStart=-1;dirty=true}
 const dialog=document.getElementById('svSoundLabDialog'),lab=dialog?.querySelector('#svSoundLabFrame')?.shadowRoot;
 if(chatCanvas&&!chatCanvas.isConnected){chatCanvas=null;chatPhase='';chatUntil=0;}
 if(chatUntil&&t>=chatUntil){chatPhase='';chatUntil=0;}
 const chatOpen=!!chatCanvas&&!!document.getElementById('seyveoPersistentChat')?.open;
 const labCanvas=!chatOpen&&dialog?.open?lab?.querySelector('canvas#orb'):null;
 const labVisible=labCanvas&&visible(labCanvas)?labCanvas:null;
 const targets=(chatOpen?[chatCanvas]:[...document.querySelectorAll('canvas[data-seyveo-signature]'),...(lab?.querySelectorAll('canvas[data-seyveo-signature]')||[])]).filter(el=>visible(el)&&(chatOpen||!dialog?.open||el.getRootNode()===lab));
 if(!targets.length&&!labVisible){sharedTargets=[];sharedSizes=[];sharedAPI()?.suspend(true);scheduleIdle();return;}
 const active=!reduce.matches&&(flow>.005||voice>.005||breathStart>=0);
 // Render each visible canvas directly at its measured physical pixel footprint.
 // clientWidth rounds to integer layout pixels and ignores ancestor scale.
 const dpr=Math.max(1,window.devicePixelRatio||1);
 const sizes=targets.map(c=>{const box=c.getBoundingClientRect(),big=['home','player','music-home'].includes(c.dataset.seyveoSignature);return Math.max(48,Math.min(big?4096:256,Math.ceil(Math.max(box.width,box.height)*dpr)))});
 if(sharedTick(targets,sizes,playing,spectrum,labVisible))return;
 if(!targets.length){scheduleIdle();return;}
 const resized=targets.some((c,i)=>c.width!==sizes[i]||c.height!==sizes[i]);
 if(!active&&!dirty&&!resized&&targets.every(c=>c.dataset.signaturePainted)){scheduleIdle();return;}
 if(!signatureOriginal.complete||!signatureOriginal.naturalWidth){scheduleIdle();return;}
 const begin=performance.now();
 const scene={bass,breath,flow,flowPhase:phase,voice,phase:t/1000,reduced:reduce.matches};
 for(let i=0;i<targets.length;i++){
  const c=targets[i],size=sizes[i];if(c.width!==size||c.height!==size)c.width=c.height=size;
  const ctx=qualityContext(c);if(!ctx)continue;
  ctx.clearRect(0,0,size,size);
  if(!paint(ctx,size/2,size/2,size*252/512,scene))continue;
  c.dataset.signaturePainted='1';c.dataset.signaturePixelSize=String(size);c.dataset.signatureBuild='311';
  if(['home','player'].includes(c.dataset.seyveoSignature))hdrPaint(c);
 }
 const cost=performance.now()-begin;renderCost=renderCost?renderCost*.9+cost*.1:cost;
 frameInterval=renderCost>16?1000/30:renderCost<9?1000/60:frameInterval;
 dirty=false;lastPaint=t;
 if(active)scheduleFrame();else scheduleIdle();
}
// Stop the animation loop at rest. A low-frequency safety check covers
// layout changes and external audio state that do not emit an event.
let idleTimer=0;
function scheduleFrame(){clearTimeout(idleTimer);idleTimer=0;if(!document.hidden&&!frame)frame=requestAnimationFrame(tick);}
function scheduleIdle(){if(!document.hidden&&!idleTimer){last=0;idleTimer=setTimeout(()=>{idleTimer=0;scheduleFrame()},1000);}}
function sleep(){clearTimeout(idleTimer);idleTimer=0;cancelAnimationFrame(frame);frame=0;last=0;sharedAPI()?.suspend(true);}
function wake(){dirty=true;mountAll();scheduleFrame();}
document.addEventListener('visibilitychange',()=>{if(document.hidden)sleep();else wake()});
for(const event of ['play','playing','pause','ended','emptied','error'])document.addEventListener(event,e=>{if(e.target?.id==='sayviMusicAudio')wake()},true);
for(const event of ['seyveo:music-state','seyveo:music-view','seyveo:route-changed','seyveo:assistant-presence'])document.addEventListener(event,wake);
window.addEventListener('hashchange',wake);window.addEventListener('pageshow',wake);window.addEventListener('resize',wake,{passive:true});
window.addEventListener('pagehide',()=>{sleep();hideHDR()});
signatureOriginal.addEventListener('load',wake);
let queued=false;new MutationObserver(records=>{if(queued||!records.some(r=>r.type==='childList'&&[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches?.('#assistantButton,#svSoundLabFrame,.sv-live-orb')||n.querySelector?.('#assistantButton,#svSoundLabFrame,.sv-live-orb')))))return;queued=true;requestAnimationFrame(()=>{queued=false;wake()})}).observe(document.documentElement,{childList:true,subtree:true});
function paintLab(x,cx,cy,r){if(!sharedEnabled||sharedFailed)return false;if(sharedSnapshot){const side=2*r*1.105;x.save();x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(sharedSnapshot,cx-side/2,cy-side/2,side,side);x.restore();}return true;}
window.SEYVEO_SIGNATURE=Object.freeze({paint,paintLab,pulse,presence,mount,wake,qualityContext,hdrPaint,attachChat,detachChat,chatPresence,getGraphicsInfo:()=>({pilot:sharedEnabled,shared:sharedFirst&&!sharedFailed,ready:sharedReady,failed:sharedFailed,scenes:sharedFrame?1:0,surfaces:sharedTargets.length,fps:sharedFPS,info:sharedInfo})});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wake,{once:true});else wake();
})();
