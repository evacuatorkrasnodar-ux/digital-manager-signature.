/* Local, conservative document correction. No network or OCR required. */
(function(root){
'use strict';
const lum=(r,g,b)=>(r*77+g*150+b*29)/256;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const cross=(a,b,c)=>(b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x);
function detectAt(data,w,h,threshold=153,chroma=48,edgeContrast=22){
 if(w<40||h<40)return null;
 const N=w*h,mask=new Uint8Array(N),visited=new Uint8Array(N),q=new Int32Array(N);
 for(let k=0;k<N;k++){const p=k*4,r=data[p],g=data[p+1],b=data[p+2];mask[k]=lum(r,g,b)>threshold&&Math.max(r,g,b)-Math.min(r,g,b)<chroma?1:0;}
 let best=[];
 for(let k=0;k<N;k++){
  if(!mask[k]||visited[k])continue;
  let head=0,tail=1;q[0]=k;visited[k]=1;
  while(head<tail){
   const j=q[head++],x=j%w,y=(j/w)|0;
   for(const a of [x>0?j-1:-1,x<w-1?j+1:-1,y>0?j-w:-1,y<h-1?j+w:-1]){
    if(a>=0&&mask[a]&&!visited[a]){visited[a]=1;q[tail++]=a;}
   }
  }
  if(tail>best.length)best=Array.from(q.subarray(0,tail));
 }
 if(best.length<N*.20||best.length>N*.90)return null;
 const corners=[null,null,null,null],scores=[Infinity,-Infinity,-Infinity,Infinity];
 for(const k of best){
  const x=k%w,y=(k/w)|0,plus=x+y,minus=x-y;
  if(plus<scores[0]){scores[0]=plus;corners[0]={x,y};}
  if(minus>scores[1]){scores[1]=minus;corners[1]={x,y};}
  if(plus>scores[2]){scores[2]=plus;corners[2]={x,y};}
  if(minus<scores[3]){scores[3]=minus;corners[3]={x,y};}
 }
 const area=Math.abs(corners.reduce((v,p,j)=>{const a=corners[(j+1)%4];return v+p.x*a.y-a.x*p.y;},0))/2;
 if(area<N*.30||area>N*.93||best.length/area<.68||best.length/area>1.10)return null;
 const margin=Math.max(2,Math.round(Math.min(w,h)*.015));
 if(corners.some(p=>p.x<margin||p.y<margin||p.x>w-1-margin||p.y>h-1-margin))return null;
 if(corners.some((p,j)=>cross(p,corners[(j+1)%4],corners[(j+2)%4])<area*.10||dist(p,corners[(j+1)%4])<Math.min(w,h)*.30))return null;
 const at=(x,y)=>{const p=(Math.round(y)*w+Math.round(x))*4;return lum(data[p],data[p+1],data[p+2]);};
 // Each edge must show a real light-paper/darker-background transition.
 for(let j=0;j<4;j++){
  const a=corners[j],b=corners[(j+1)%4],len=dist(a,b),nx=-(b.y-a.y)/len,ny=(b.x-a.x)/len;
  let good=0;
  for(let k=1;k<=9;k++){
   const t=k/10,x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t,d=margin+1;
   const inside={x:x+nx*d,y:y+ny*d},outside={x:x-nx*d,y:y-ny*d};
   if([inside,outside].some(p=>p.x<0||p.y<0||p.x>=w-1||p.y>=h-1))continue;
   if(at(inside.x,inside.y)-at(outside.x,outside.y)>edgeContrast)good++;
  }
  if(good<6)return null;
 }
 return corners;
}
// A book can include a coloured header or the adjacent facing page. The
// connected white-paper mask then misses the actual sheet. Fit four real
// light-to-dark edge transitions independently, with an explicit confidence
// gate. No "crop to the centre" guess is accepted.
function detectEdges(data,w,h){
 if(w<80||h<80)return null;
 const gray=new Float32Array(w*h);for(let i=0;i<gray.length;i++){const p=i*4;gray[i]=lum(data[p],data[p+1],data[p+2]);}
 const d=Math.max(2,Math.round(Math.min(w,h)*.012)),at=(x,y)=>gray[y*w+x];
 function side(vertical,near){
  const along=vertical?h:w,across=vertical?w:h;
  const start=Math.max(d+2,Math.round(across*(near ? .018 : .65))),end=Math.min(across-d-3,Math.round(across*(near ? .35 : .982)));
  const samples=[];
  for(let t=Math.round(along*.16);t<=along*.84;t+=Math.max(3,Math.round(along/56))){
   const values=[];
   for(let p=start;p<=end;p++){
    let left=0,right=0;
    for(let i=1;i<=d;i++)for(let j=-1;j<=1;j++){
     left+=vertical?at(p-i,t+j):at(t+j,p-i);
     right+=vertical?at(p+i,t+j):at(t+j,p+i);
    }
    left/=d*3;right/=d*3;
    const gain=near?right-left:left-right;
    if(gain<12)continue;
    let farLeft=0,farRight=0;
    for(let i=d+1;i<=d*3;i++)for(let j=-1;j<=1;j++){
     const a=Math.max(0,p-i),b=Math.min(across-1,p+i);
     farLeft+=vertical?at(a,t+j):at(t+j,a);
     farRight+=vertical?at(b,t+j):at(t+j,b);
    }
    farLeft/=d*6;farRight/=d*6;
    const broad=near?farRight-farLeft:farLeft-farRight;
    // A printed rule or row of letters gives a strong narrow edge, but
    // returns to the same paper brightness a few pixels farther away.
    if(broad>=9)values.push({p,gain:Math.min(gain,broad*1.65),outer:near?farLeft:farRight});
   }
   values.sort((a,b)=>b.gain-a.gain);
   const candidates=[];
   for(const v of values){if(candidates.every(c=>Math.abs(c.p-v.p)>d*1.6))candidates.push(v);if(candidates.length>=5)break;}
   samples.push({t,candidates});
  }
  if(samples.length<10)return null;
  let best=null;
  const tol=Math.max(3,Math.min(w,h)*.015),mid=along/2;
  for(let slope=-.29;slope<=.291;slope+=.018)for(let pos=start;pos<=end;pos+=2){
   let count=0,strength=0,dark=0;
   for(const {t,candidates} of samples){
    const predicted=pos+slope*(t-mid);
    let match=null,gap=tol+1;for(const v of candidates){const delta=Math.abs(v.p-predicted);if(delta<=tol&&delta<gap){match=v;gap=delta}}
    if(match){count++;strength+=Math.min(50,match.gain)/50;dark+=(255-match.outer)/255;}
   }
   if(count<samples.length*.61)continue;
   const margin=near?1-pos/across:pos/across;
   const score=100*count/samples.length+14*strength/count+12*dark/count+19*margin;
   if(!best||score>best.score)best={slope,pos,mid,count,score};
  }
  if(!best)return null;
  // Robust least squares over the inliers, avoiding the tolerance-biased
  // Hough position. Pad slightly outward to preserve text near the edge.
  const points=[];
  for(const {t,candidates} of samples){
   const pred=best.pos+best.slope*(t-best.mid),hit=candidates.filter(v=>Math.abs(v.p-pred)<=tol).sort((a,b)=>Math.abs(a.p-pred)-Math.abs(b.p-pred))[0];
   if(hit)points.push([t,hit.p]);
  }
  const mt=points.reduce((a,p)=>a+p[0],0)/points.length,mp=points.reduce((a,p)=>a+p[1],0)/points.length;
  const denom=points.reduce((v,p)=>v+(p[0]-mt)**2,0);
  const a=denom?points.reduce((v,p)=>v+(p[0]-mt)*(p[1]-mp),0)/denom:best.slope;
  const b=mp-a*mt+(near?-d*.85:d*.85);
  return {a,b,support:points.length/samples.length};
 }
 const l=side(true,true),r=side(true,false),t=side(false,true),b=side(false,false);
 if(!l||!r||!t||!b)return null;
 const meet=(v,u)=>{const x=(v.a*u.b+v.b)/(1-v.a*u.a);return {x,y:u.a*x+u.b}};
 const q=[meet(l,t),meet(r,t),meet(r,b),meet(l,b)];
 const area=q.reduce((v,p,i)=>v+p.x*q[(i+1)%4].y-q[(i+1)%4].x*p.y,0)/2;
 if(area<w*h*.36||area>w*h*.95||q.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.y<0||p.x>w-1||p.y>h-1))return null;
 if(!validCorners(q.map(p=>({x:p.x/(w-1),y:p.y/(h-1)}))))return null;
 Object.defineProperty(q,'edgeFit',{value:true});return q;
}
// If the white component ends at an internal coloured band (for example
// a textbook's red title strip), ask the independent outer-edge detector
// before accepting the smaller white-only rectangle.
function extendColourBand(data,w,h,normal){
 let coloured=false;const d=Math.max(3,Math.round(Math.min(w,h)*.02));
 for(let j=0;j<4&&!coloured;j++){
  const p=normal[j],q=normal[(j+1)%4],len=dist(p,q),nx=(q.y-p.y)/len,ny=-(q.x-p.x)/len;
  let hit=0,total=0;
  for(let k=1;k<=9;k++)for(const offset of [d,d*2]){
   const x=Math.round(p.x+(q.x-p.x)*k/10+nx*offset),y=Math.round(p.y+(q.y-p.y)*k/10+ny*offset);
   if(x<0||x>=w||y<0||y>=h)continue;total++;
   const i=(y*w+x)*4,r=data[i],g=data[i+1],b=data[i+2];
   if(Math.max(r,g,b)-Math.min(r,g,b)>43&&lum(r,g,b)>48)hit++;
  }
  if(total>=10&&hit/total>.62)coloured=true;
 }
 if(!coloured)return normal;
 const outer=detectEdges(data,w,h);if(!outer)return normal;
 const area=q=>q.reduce((v,p,i)=>v+p.x*q[(i+1)%4].y-q[(i+1)%4].x*p.y,0)/2;
 const ratio=area(outer)/area(normal);
 // Demand agreement on the other edges and only recover a plausible band.
 if(ratio>1.015&&ratio<1.38&&outer.every((p,i)=>dist(p,normal[i])<Math.min(w,h)*.19))return outer;
 return normal;
}
// Try the original strict detector first; lower the brightness threshold
// only if the image has real contrast, keeping the same quadrilateral checks.
function detect(data,w,h){
 const normal=detectAt(data,w,h);if(normal)return extendColourBand(data,w,h,normal);
 const hist=new Uint32Array(256),N=w*h;
 for(let i=0;i<N;i++){const p=i*4;hist[Math.round(lum(data[p],data[p+1],data[p+2]))]++}
 function percentile(f){let n=0;for(let i=0;i<256;i++){n+=hist[i];if(n>=N*f)return i}return 255}
 const light=percentile(.80),dark=percentile(.12);
 if(light-dark<26||light<72)return null;
 const candidates=[Math.min(153,Math.max(58,light-12)),Math.min(153,Math.max(52,light-25))];
 for(const threshold of new Set(candidates)){
  const found=detectAt(data,w,h,threshold,65,Math.max(14,Math.min(22,(light-dark)*.35)));
  if(found)return extendColourBand(data,w,h,found);
 }
 return detectEdges(data,w,h);
}
function validCorners(q){
 if(!Array.isArray(q)||q.length!==4||q.some(p=>!Number.isFinite(p?.x)||!Number.isFinite(p?.y)||p.x<0||p.x>1||p.y<0||p.y>1))return false;
 const area=q.reduce((v,p,i)=>v+p.x*q[(i+1)%4].y-q[(i+1)%4].x*p.y,0)/2;
 return area>.055&&q.every((p,i)=>cross(p,q[(i+1)%4],q[(i+2)%4])>.008&&dist(p,q[(i+1)%4])>.08);
}
function estimate(source,maxSize=360){
 const W=source.videoWidth||source.naturalWidth||source.width,H=source.videoHeight||source.naturalHeight||source.height;
 if(!W||!H)return null;
 const factor=Math.min(1,maxSize/Math.max(W,H)),w=Math.max(2,Math.round(W*factor)),h=Math.max(2,Math.round(H*factor));
 const small=canvas(w,h),c=small.getContext('2d',{willReadFrequently:true});c.drawImage(source,0,0,w,h);
 const q=detect(c.getImageData(0,0,w,h).data,w,h);
 if(!q)return null;const normalized=q.map(p=>({x:p.x/(w-1),y:p.y/(h-1)}));if(q.edgeFit)Object.defineProperty(normalized,'edgeFit',{value:true});return normalized;
}
/* Refit each corner on the captured still, not just the low-resolution
   viewfinder. Look for a consistent light-paper transition along each edge;
   reject a fit which runs into printed matter or moves the quadrilateral far. */
function refineCorners(data,w,h,normalized){
 if(!validCorners(normalized))return null;
 const q=normalized.map(p=>({x:p.x*(w-1),y:p.y*(h-1)})),unit=Math.min(w,h);
 const gray=new Float32Array(w*h);for(let i=0;i<gray.length;i++)gray[i]=lum(data[i*4],data[i*4+1],data[i*4+2]);
 const at=(x,y)=>{x=Math.round(x);y=Math.round(y);return x>=0&&x<w&&y>=0&&y<h?gray[y*w+x]:NaN};
 const radius=Math.max(5,Math.round(unit*.035)),d=Math.max(2,Math.round(unit*.006)),tol=Math.max(2,unit*.008);
 const lines=[];
 for(let i=0;i<4;i++){
  const p=q[i],next=q[(i+1)%4],len=dist(p,next),ux=(next.x-p.x)/len,uy=(next.y-p.y)/len,nx=-uy,ny=ux,samples=[];
  for(let k=2;k<=38;k++){
   const t=k/40,x=p.x+(next.x-p.x)*t,y=p.y+(next.y-p.y)*t,candidates=[];
   for(let v=-radius;v<=radius;v++){
    let near=0,far=0,valid=true;
    for(let j=1;j<=d;j++){
     const a=at(x+nx*(v+j),y+ny*(v+j)),b=at(x+nx*(v-j),y+ny*(v-j));
     const c=at(x+nx*(v+j+d*2),y+ny*(v+j+d*2)),e=at(x+nx*(v-j-d*2),y+ny*(v-j-d*2));
     if(![a,b,c,e].every(Number.isFinite)){valid=false;break}
     near+=a-b;far+=c-e;
    }
    const gain=near/d,broad=far/d;
    if(valid&&gain>12&&broad>9)candidates.push({v,score:Math.min(gain,broad*1.6)});
   }
   candidates.sort((a,b)=>b.score-a.score);const best=[];
   for(const v of candidates){if(best.every(a=>Math.abs(a.v-v.v)>d))best.push(v);if(best.length===4)break;}
   samples.push({t,best});
  }
  let winner=null;
  for(let shift=-radius;shift<=radius;shift+=1)for(let slope=-radius;slope<=radius;slope+=Math.max(1,Math.round(radius/8))){
   const hits=[];
   for(const {t,best} of samples){const target=shift+slope*(t-.5),hit=best.filter(v=>Math.abs(v.v-target)<=tol).sort((a,b)=>Math.abs(a.v-target)-Math.abs(b.v-target))[0];if(hit)hits.push({t,...hit});}
   if(hits.length<samples.length*.68)continue;
   const score=hits.length*3+hits.reduce((s,v)=>s+Math.min(v.score,70)/70,0)-Math.abs(shift)*.38-Math.abs(slope)*.12;
   if(!winner||score>winner.score)winner={hits,score};
  }
  // An individual uncertain edge stays at its original estimate.
  let start=0,end=0;
  if(winner){
   const pts=winner.hits,mt=pts.reduce((s,v)=>s+v.t,0)/pts.length,mv=pts.reduce((s,v)=>s+v.v,0)/pts.length;
   const denom=pts.reduce((s,v)=>s+(v.t-mt)**2,0),m=denom?pts.reduce((s,v)=>s+(v.t-mt)*(v.v-mv),0)/denom:0;
   // A tiny outward safety margin preserves marks printed right at the edge.
   start=mv-m*mt-.5;end=mv+m*(1-mt)-.5;
   if(Math.max(Math.abs(start),Math.abs(end))>radius*1.25)start=end=0;
  }
  lines.push([{x:p.x+nx*start,y:p.y+ny*start},{x:next.x+nx*end,y:next.y+ny*end}]);
 }
 function meet(a,b){const [p,q]=a,[r,s]=b,dx=q.x-p.x,dy=q.y-p.y,ex=s.x-r.x,ey=s.y-r.y,den=dx*ey-dy*ex;if(Math.abs(den)<1e-8)return null;const t=((r.x-p.x)*ey-(r.y-p.y)*ex)/den;return {x:(p.x+t*dx)/(w-1),y:(p.y+t*dy)/(h-1)};}
 const result=lines.map((l,i)=>meet(lines[(i+3)%4],l));
 if(!validCorners(result)||result.some((p,i)=>dist(p,normalized[i])>.068))return normalized;
 if(normalized.edgeFit)Object.defineProperty(result,'edgeFit',{value:true});
 return result;
}
function stillCorners(source,captured){
 const fresh=estimate(source,480);
 // The shutter can lag the viewfinder; prefer a fresh independent detection
 // when the page moved. Refit the chosen estimate on the actual higher-res image.
 const initial=fresh||captured;if(!validCorners(initial))return null;
 const W=source.width,H=source.height,k=Math.min(1,760/Math.max(W,H)),w=Math.round(W*k),h=Math.round(H*k),c=canvas(w,h),cx=c.getContext('2d',{willReadFrequently:true});cx.drawImage(source,0,0,w,h);
 return refineCorners(cx.getImageData(0,0,w,h).data,w,h,initial)||initial;
}
function mapping(q){
 const [a,b,c,d]=q,dx1=b.x-c.x,dx2=d.x-c.x,dx3=a.x-b.x+c.x-d.x,dy1=b.y-c.y,dy2=d.y-c.y,dy3=a.y-b.y+c.y-d.y;
 const den=dx1*dy2-dx2*dy1;
 if(Math.abs(den)<1e-8)throw Error('Invalid document corners');
 const g=(dx3*dy2-dx2*dy3)/den,h=(dx1*dy3-dx3*dy1)/den;
 const A=b.x-a.x+g*b.x,B=d.x-a.x+h*d.x,C=b.y-a.y+g*b.y,D=d.y-a.y+h*d.y;
 return (u,v)=>{const z=g*u+h*v+1;return {x:(A*u+B*v+a.x)/z,y:(C*u+D*v+a.y)/z};};
}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function correct(source,manual=null){
 const W=source.width,H=source.height;
 const found=manual||estimate(source);
 if(!validCorners(found))return null;
 const q=found.map(p=>({x:p.x*(W-1),y:p.y*(H-1)}));
 const width=Math.max(dist(q[0],q[1]),dist(q[3],q[2])),height=Math.max(dist(q[0],q[3]),dist(q[1],q[2]));
 const factor=Math.min(1,2800/Math.max(width,height),Math.sqrt(5_600_000/(width*height)));
 const ow=Math.max(2,Math.round(width*factor)),oh=Math.max(2,Math.round(height*factor));
 const src=source.getContext('2d',{willReadFrequently:true}).getImageData(0,0,W,H).data;
 const out=canvas(ow,oh),oc=out.getContext('2d'),pixels=oc.createImageData(ow,oh),p=pixels.data,project=mapping(q);
 for(let y=0;y<oh;y++)for(let x=0;x<ow;x++){
  const s=project(x/(ow-1),y/(oh-1)),sx=Math.max(0,Math.min(W-1,s.x)),sy=Math.max(0,Math.min(H-1,s.y));
  const ix=Math.floor(sx),iy=Math.floor(sy),jx=Math.min(W-1,ix+1),jy=Math.min(H-1,iy+1),fx=sx-ix,fy=sy-iy,k=(y*ow+x)*4;
  for(let z=0;z<3;z++){
   const top=src[(iy*W+ix)*4+z]*(1-fx)+src[(iy*W+jx)*4+z]*fx,bot=src[(jy*W+ix)*4+z]*(1-fx)+src[(jy*W+jx)*4+z]*fx;
   p[k+z]=top*(1-fy)+bot*fy;
  }
  p[k+3]=255;
  // Gentle highlight lift; retain colored stamps, signatures and photographs.
  const l=lum(p[k],p[k+1],p[k+2]),ch=Math.max(p[k],p[k+1],p[k+2])-Math.min(p[k],p[k+1],p[k+2]);
  if(l>155&&ch<40){const delta=Math.min(24,(l-155)*.20);for(let z=0;z<3;z++)p[k+z]=Math.min(255,p[k+z]+delta);}
 }
 oc.putImageData(pixels,0,0);out.svEdgeFit=found.edgeFit===true;return out;
}
/* The edge-fit detector intentionally pads outward to protect the sheet.
   Once perspective has been corrected, trim only a small, evidenced band
   of background touching that padded edge. Printed colour and all
   uncertain edges remain unchanged. */
function darkMargins(rgba,w,h){
 if(w<80||h<80)return {left:0,right:0,top:0,bottom:0};
 const gray=new Float32Array(w*h),chroma=new Float32Array(w*h);
 for(let i=0;i<gray.length;i++){const p=i*4,r=rgba[p],g=rgba[p+1],b=rgba[p+2];gray[i]=lum(r,g,b);chroma[i]=Math.max(r,g,b)-Math.min(r,g,b);}
 function fit(vertical,near){
  const along=vertical?h:w,across=vertical?w:h;
  // The original fit adds only a few pixels. Never consume a normal margin.
  const limit=Math.max(2,Math.min(17,Math.round(across*.037)));
  const coordinate=(t,d)=>{const a=near?d:across-1-d;return vertical?t*w+a:a*w+t;};
  let best=null;
  for(let d=1;d<=limit;d++){
   let supported=0,total=0,strength=0;
   for(let t=Math.round(along*.13);t<along*.87;t+=Math.max(3,Math.floor(along/65))){
    const edge=coordinate(t,0),edgeLum=gray[edge],edgeColor=chroma[edge];
    const outside=(gray[coordinate(t,Math.max(0,d-2))]+gray[coordinate(t,d-1)])/2;
    const inside=(gray[coordinate(t,d+1)]+gray[coordinate(t,d+2)]+gray[coordinate(t,d+3)])/3;
    total++;
    // A red printed header is not a dark background; a dark stamp in a
    // few isolated positions cannot pass the across-edge support test.
    if(edgeLum>120||edgeColor>50&&edgeLum>62||inside-edgeLum<24||Math.abs(outside-edgeLum)>42)continue;
    const delta=inside-outside;if(delta<19)continue;
    supported++;strength+=Math.min(220,delta)+Math.min(120,Math.max(0,gray[coordinate(t,d)]-gray[coordinate(t,d-1)]))*.65;
   }
   if(supported<total*.72)continue;
   const score=100*supported/total+strength/supported*.20-d*.11;
   if(!best||score>best.score)best={d,score};
  }
  return best?best.d:0;
 }
 return {left:fit(true,true),right:fit(true,false),top:fit(false,true),bottom:fit(false,false)};
}
 // A perspective fit can leave a narrow, slanted sliver of exterior even
 // when it is not dark along the entire edge. Only trim a few pixels when
 // neutral-dark edge coverage falls sharply into a brighter interior.
 function thinRim(rgba,w,h){
  if(w<80||h<80)return {left:0,right:0,top:0,bottom:0};
  const limit=Math.max(2,Math.min(6,Math.round(Math.min(w,h)*.009)));
  function side(vertical,near){
   const along=vertical?h:w,across=vertical?w:h;
   const samples=[];
   for(let d=0;d<=limit+2;d++){
    let dark=0,sum=0,n=0,firstDark=0,lastDark=0,firstN=0,lastN=0;
    for(let t=Math.round(along*.03);t<along*.97;t+=Math.max(1,Math.floor(along/250))){
     const k=(vertical?t*w+(near?d:w-1-d):(near?d:h-1-d)*w+t)*4,r=rgba[k],g=rgba[k+1],b=rgba[k+2],l=lum(r,g,b);n++;sum+=l;
     const neutralDark=l<80&&Math.max(r,g,b)-Math.min(r,g,b)<46;if(neutralDark)dark++;
     if(t<along/3){firstN++;if(neutralDark)firstDark++;}else if(t>along*2/3){lastN++;if(neutralDark)lastDark++;}
    }
    samples.push({dark:dark/n,mean:sum/n,first:firstDark/Math.max(1,firstN),last:lastDark/Math.max(1,lastN)});
   }
   const edge=samples[0],twoCorners=edge.dark>=.10&&edge.first>=.06&&edge.last>=.06;
   if(edge.dark<.15&&!twoCorners)return 0;
   for(let d=1;d<=limit;d++){
    const s=samples[d],next=samples[d+1];
    if(s.dark<=.035&&next.dark<=.035&&edge.dark-s.dark>=(twoCorners ? .095 : .13)&&((s.mean+next.mean)/2-edge.mean)>=(twoCorners?24:14))return d;
   }
   return 0;
  }
  return {left:side(true,true),right:side(true,false),top:side(false,true),bottom:side(false,false)};
 }
function trimDarkMargins(source){
 const scale=Math.min(1,720/Math.max(source.width,source.height)),w=Math.max(2,Math.round(source.width*scale)),h=Math.max(2,Math.round(source.height*scale));
 const small=canvas(w,h),ctx=small.getContext('2d',{willReadFrequently:true});ctx.drawImage(source,0,0,w,h);
 const rgba=ctx.getImageData(0,0,w,h).data,edges=darkMargins(rgba,w,h),rim=thinRim(rgba,w,h);for(const k of Object.keys(edges))edges[k]=Math.max(edges[k],rim[k]);
 const l=Math.round(edges.left*source.width/w),r=Math.round(edges.right*source.width/w),t=Math.round(edges.top*source.height/h),b=Math.round(edges.bottom*source.height/h);
 if(l+r+t+b===0)return {canvas:source,trimmed:false};
 const ow=source.width-l-r,oh=source.height-t-b;if(ow<2||oh<2)return {canvas:source,trimmed:false};
 const result=canvas(ow,oh);result.getContext('2d').drawImage(source,l,t,ow,oh,0,0,ow,oh);
 return {canvas:result,trimmed:true,edges:{left:l,right:r,top:t,bottom:b}};
}
async function process(file,options={}){
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url;});
  const scale=Math.min(1,3000/Math.max(img.naturalWidth,img.naturalHeight),Math.sqrt(6_000_000/(img.naturalWidth*img.naturalHeight))),c=canvas(Math.max(1,Math.round(img.naturalWidth*scale)),Math.max(1,Math.round(img.naturalHeight*scale)));
  const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
  const captured=validCorners(options.liveCorners)?options.liveCorners:null;
  const finalCorners=options.corners||stillCorners(c,captured);const cropped=finalCorners?correct(c,finalCorners):null;let result=cropped,geometry=null,trimmed=false;
  if(cropped?.svEdgeFit&&!options.corners){const clean=trimDarkMargins(cropped);result=clean.canvas;trimmed=clean.trimmed;}
  // Manual corners are deliberate: do not introduce an additional rotation.
  if(!options.corners&&root.SEYVEO_SCAN_RECTIFY){
   geometry=root.SEYVEO_SCAN_RECTIFY.straighten(result||c,{rotatePage:!cropped,residual:!!cropped});
   if(geometry.angle||geometry.bend||geometry.refined)result=geometry.canvas;
  }
  if(!result)return {file,corrected:false};
  const light=(!options.corners&&cropped)?!!(root.SEYVEO_SCAN_QUALITY?.finishDocument?.(result)||root.SEYVEO_SCAN_QUALITY?.normalizeLight?.(result,{force:true})):false;
  const blob=await new Promise(resolve=>result.toBlob(resolve,'image/jpeg',.96));
  return blob?{file:new File([blob],file.name.replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg'}),corrected:true,boundsFound:!!cropped,angle:geometry?.angle||0,bend:!!geometry?.bend,refined:!!geometry?.refined,light,trimmed}:{file,corrected:false};
 }catch{return {file,corrected:false};}finally{URL.revokeObjectURL(url);}
}
function capture(onAttach){
 const dialog=document.createElement('dialog');dialog.className='sv-local-scan';dialog.setAttribute('aria-label','Сканировать документ');
 const make=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
 const head=make('header'),back=make('button','‹'),title=make('strong','Сканер'),done=make('button','✓');
 back.type=done.type='button';back.setAttribute('aria-label','Назад');done.setAttribute('aria-label','Прикрепить скан');done.disabled=true;
 head.append(back,title,done);
 const stage=make('div'),img=make('img'),status=make('p','Сделайте фото документа или выберите из галереи.');stage.className='sv-local-scan-stage';img.alt='Предпросмотр документа';img.hidden=true;stage.append(img,status);
 const rail=make('div');rail.className='sv-local-scan-rail';
 const camera=make('input'),gallery=make('input');for(const x of [camera,gallery]){x.type='file';x.accept='image/jpeg,image/png,image/webp';x.hidden=true;}camera.setAttribute('capture','environment');
 const cam=make('button','Камера'),pick=make('button','Галерея'),toggle=make('button','Оригинал');toggle.hidden=true;
 for(const x of [cam,pick,toggle])x.type='button';rail.append(cam,pick,toggle);
 dialog.append(head,stage,rail,camera,gallery);document.body.append(dialog);
 let original=null,processed=null,chosen=null,url='',epoch=0;
 function show(file){chosen=file;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(file);img.src=url;img.hidden=false;done.disabled=false;}
 async function load(file){if(!file)return;if(!/^image\/(jpeg|png|webp)$/i.test(file.type)||!file.size||file.size>12*1024*1024){status.textContent='Выберите JPEG, PNG или WebP до 12 МБ.';return;}const t=++epoch;done.disabled=true;toggle.hidden=true;original=file;processed=null;status.textContent='Проверяем границы документа…';const result=await process(file);if(!dialog.open||t!==epoch)return;processed=result.corrected?result.file:null;show(result.file);toggle.hidden=!processed;toggle.textContent='Оригинал';status.textContent=result.corrected?'Документ выровнен':'Границы не подтверждены — снимок без обрезки';}
 cam.onclick=()=>camera.click();pick.onclick=()=>gallery.click();
 for(const x of [camera,gallery])x.onchange=()=>{void load(x.files[0]);x.value='';};
 toggle.onclick=()=>{show(chosen===original?processed:original);toggle.textContent=chosen===original?'Авто':'Оригинал';};
 back.onclick=()=>dialog.close();
 done.onclick=()=>{if(!chosen)return;try{if(onAttach(chosen)===false){status.textContent='Не удалось прикрепить документ.';return;}dialog.close();}catch{status.textContent='Не удалось прикрепить документ.';}};
 dialog.addEventListener('close',()=>{epoch++;if(url)URL.revokeObjectURL(url);dialog.remove();},{once:true});
 dialog.showModal();
}
root.SEYVEO_SCAN_AUTO=Object.freeze({detect,detectEdges,mapping,validCorners,estimate,refineCorners,stillCorners,correct,darkMargins,thinRim,trimDarkMargins,process,capture});
})(typeof window==='object'?window:globalThis);
