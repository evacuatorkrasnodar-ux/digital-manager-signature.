/* SEYVEO Liquid Sound V94 · audio-driven living silk, quiet ground reflection · WebGL 1. */
(()=>{'use strict';
window.SEYVEO_LIQUID_GL={create(mobile,resolvedLab=false,stablePoints=false){
 const canvas=document.createElement('canvas');
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:false,stencil:false,premultipliedAlpha:true,preserveDrawingBuffer:true,powerPreference:'low-power'});
 if(!gl)return null;
 const surfaceDots=!stablePoints&&!mobile&&!!gl.getExtension('OES_standard_derivatives')&&(gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision||0)>0;
 let lost=false;canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true});
 const vs=`precision highp float;
attribute vec4 aData;
uniform mediump vec4 uMusic,uSpectrumA,uSpectrumB; uniform mediump float uKind,uMode,uIdle,uInside; uniform float uSize,uLabPointSize; uniform mediump float uLightPlayer;
varying mediump vec2 vUV; varying mediump float vLight,vSheen;
const float PI=3.14159265;
// Eight measured FFT bands; interpolate between adjacent peaks, never use fake bars.
float spectrumAt(float u){
 float q=clamp(u*8.0-.5,0.0,7.0);
 float f=smoothstep(0.0,1.0,fract(q));
 if(q<1.0)return mix(uSpectrumA.x,uSpectrumA.y,f);
 if(q<2.0)return mix(uSpectrumA.y,uSpectrumA.z,f);
 if(q<3.0)return mix(uSpectrumA.z,uSpectrumA.w,f);
 if(q<4.0)return mix(uSpectrumA.w,uSpectrumB.x,f);
 if(q<5.0)return mix(uSpectrumB.x,uSpectrumB.y,f);
 if(q<6.0)return mix(uSpectrumB.y,uSpectrumB.z,f);
 return mix(uSpectrumB.z,uSpectrumB.w,clamp(q-6.0,0.0,1.0));
}

// Shared cubic contours with continuous tangents at each join.
vec2 bez(vec2 a,vec2 b,vec2 c,vec2 d,float t){float q=1.0-t;return q*q*q*a+3.0*q*q*t*b+3.0*q*t*t*c+t*t*t*d;}
vec3 contour(float k,float u){
 vec2 l=vec2(-.864,.207),r=vec2(.961,-.045),m,c1,c2,c3,c4;float z;
 // Shared player endpoints rest on the same level; the right tip follows the final FFT band.
 if(uInside<.5){l.y=.081;r.y=.081-.065*spectrumAt(1.0);}
 // Central ribbon: separate dip, crest and rounded return, traced in sphere-relative coordinates.
 if(k>.5&&k<2.5){
  bool nearEdge=k>1.5;
  // The two lips have distinct endpoints, so the turn has a finite width.
  vec2 leftLip=nearEdge?vec2(-.878,.248):vec2(-.865,.190);
  if(uInside<.5)leftLip.y=l.y+(nearEdge?.028:-.028);
  vec2 dip=nearEdge?vec2(-.245,.263):vec2(-.245,.085);
  vec2 crest=nearEdge?vec2(.790,-.225):vec2(.790,-.242);
  vec2 dDip=nearEdge?vec2(1.70,0.0):vec2(1.65,-.14);
  vec2 dCrest=vec2(.90,0.0);
  vec2 p;
  if(u<.46)p=bez(leftLip,nearEdge?vec2(-.885,.105):vec2(-.854,.025),dip-dDip*(.46/3.0),dip,u/.46);
  else if(u<.86){
   float t=(u-.46)/.40;
   p=bez(dip,dip+dDip*(.40/3.0),crest-dCrest*(.40/3.0),crest,t);
   // Broaden the ribbon through its center-right face, without breaking the shared contours.
   float b=sin(PI*t);p.y+=(nearEdge?.070:-.055)*b*b;
  }
  else p=bez(crest,crest+dCrest*(.14/3.0),vec2(.947,-.185),r,(u-.86)/.14);
  // Player only: remove the fixed right-hand crest, not the measured audio motion.
  if(uInside<.5){
   float levelMix=.74+.20*smoothstep(.70,1.0,u);
   float centerline=mix(l.y,r.y,smoothstep(.80,1.0,u))+.025*sin(2.0*PI*u);
   float width=smoothstep(0.0,.14,u)*(1.0-smoothstep(.86,1.0,u));
   float lip=centerline+(nearEdge?.065:-.065)*width;
   p.y=mix(p.y,lip,levelMix);
  }
  // Both lips share the same displacement, so the adjacent cloth follows the spectrum.
  float energy=spectrumAt(u)*pow(max(0.0,sin(PI*u)),.40);
  p.y-=mix(.23,.18,uInside)*energy;
  return vec3(p,(nearEdge?.38:.23)*sin(PI*u)+.055*energy);
 }
 if(k<.5){m=vec2(.105,-.795);c1=vec2(-.675,.155);c2=vec2(-.425,-.795);c3=vec2(.635,-.795);c4=vec2(.88,-.43);z=-.13;}
 else if(k<3.5){m=vec2(.39,.555);c1=vec2(-.50,.24);c2=vec2(-.005,.555);c3=vec2(.785,.555);c4=vec2(1.025,.26);z=-.09;}
 else {m=vec2(-.025,.785);c1=vec2(-.91,.54);c2=vec2(-.415,.785);c3=vec2(.365,.785);c4=vec2(1.025,.33);z=-.22;}
 vec2 p=u<.5?bez(l,c1,c2,m,u*2.0):bez(m,c3,c4,r,u*2.0-1.0);
 // Player only: the two outer hems share one circular diameter.
 // Keep the original central folds and the Home material untouched.
 if(uInside<.5&&(k<.5||k>3.5)){
  vec2 center=(l+r)*.5,axis=(r-l)*.5,perp=vec2(axis.y,-axis.x);
  vec2 roundHem=center-axis*cos(PI*u)+perp*sin(PI*u)*(k<.5?1.0:-1.0);
  // A small organic asymmetry, not a rigid circle or the old flattened silhouette.
  p=mix(roundHem,p,.28);
  float edgeEnvelope=sin(PI*u);
  float phase=uMusic.x,side=k<.5?0.0:1.0;
  float living=.025*sin(2.0*PI*u-phase*1.35+side*2.1)
              +.032*uMusic.y*sin(3.0*PI*u-phase*3.0+side*1.6)
              +.014*uIdle*sin(PI*u+phase*.85+side);
  p+=(roundHem-center)*living*edgeEnvelope;
 }
 return vec3(p,z*sin(PI*u));
}
// The same travelling displacement is used for every cloth strip and its glow.
vec3 soundWave(vec3 p,float u){
 float envelope=sin(PI*u);
 float t=uMusic.x, bass=uMusic.y, mid=uMusic.z, air=uMusic.w;
 float low=sin(2.0*PI*u-t*5.2);
 float body=sin(4.0*PI*u-t*8.0+p.y*2.0);
 float fine=sin(8.0*PI*u-t*11.0+p.y*3.0);
 p.y+=envelope*(.075*bass*low+.045*mid*body+.009*air*fine);
 p.z+=envelope*(.055*bass*low+.025*mid*body);
 // Idle breathing deforms only cloth and its creases, never the analytic glass.
 float breath=sin(t*.72+PI*u*.55);
 p.y+=envelope*uIdle*.043*breath;
 p.z+=envelope*uIdle*.035*breath;
 return p;
}
vec3 matter(float x,float v){
 float u=(x+1.0)*.5,t=uMusic.x,mid=uMusic.z;
 float k=uKind<2.5?0.0:uKind<3.5?1.0:uKind<4.5?2.0:3.0;
 vec3 p=mix(contour(k,u),contour(k+1.0,u),v);
 // The translucent return of the upper cloth, visible only at the left shoulder.
 if(uKind>6.5&&uKind<7.5){
  float h=u;u*=.50;vec3 q=contour(0.0,u);
  // The return has its own outer contour, joining the same cloth at both ends.
  vec2 join=vec2(-.940,-.075);
  vec2 outer=h<.5?bez(contour(0.0,0.0).xy,vec2(-.950,.18),vec2(-.985,.025),join,h*2.0):bez(join,vec2(-.895,-.175),vec2(-.55,-.675),contour(0.0,.50).xy,h*2.0-1.0);
  float flap=sin(PI*h);
  q.xy=mix(q.xy,outer,v);
  q.xy+=vec2(-.025,-.025)*flap*sin(PI*v);
  q.z-=.24*flap*v;
  q.y+=sin(PI*u)*(.010+.035*mid)*sin(u*5.5+t*.65);
  q.z+=sin(PI*u)*.055*sin(t*.55+u*4.0)*(.30+mid);
  q=soundWave(q,u);
  if(uInside<.5){
   vec2 center=vec2(.0485,.081),d=q.xy-center;
   q.xy=center+d*min(1.0,.925/(length(d)+.000001));
  }
  return q;
 }
 float f=sin(PI*v)*sin(PI*u),w=sin(PI*u);
 // Convex body: a smooth interior bulge, with zero displacement at every shared edge.
 p.z+=f*(k<.5?.52:k<1.5?.20:-.16);
 if(k<.5){
  p.xy+=f*vec2(.085*sin(PI*u-.65),-.085*(.65+.35*sin(PI*u)));
  p.x+=f*.018*sin(t*.32+PI*u);
 }else if(k>2.5){
  // The return rolls underneath the front face; the shared edges remain fixed.
  p.z-=.18*f;
  p.xy+=f*vec2(-.075,.035*sin(PI*u));
 }else p.x+=f*(.035*sin(PI*u*2.0+t*.32)+.115*sin(PI*u*1.6-.35)*(k<1.5?-.50:-.65));
 p.y+=w*(.010+.035*mid)*sin(u*5.5+t*.65)+.016*f*sin(u*8.0-t*.4);
 p.z+=w*.055*sin(t*.55+u*4.0)*( .30+mid);
 vec3 moving=soundWave(p,u);
 if(uInside<.5){
  // Let the interior silk travel freely while the circular rim breathes subtly.
  float rim=k<.5?1.0-smoothstep(0.0,.35,v):k>2.5?smoothstep(.65,1.0,v):0.0;
  moving.y-=.85*rim*(moving.y-p.y+w*(.010+.035*mid)*sin(u*5.5+t*.65));
 }
 return moving;
}
// Soft emissive strips follow the animated crease positions, not the glass.
vec3 crease(float x,float v){
 float u=(x+1.0)*.5,t=uMusic.x,mid=uMusic.z,w=sin(PI*u);
 float k=uKind<8.5?2.0:uKind<9.5?4.0:1.0;
 vec3 p=contour(k,u);
 p.y+=w*(.010+.035*mid)*sin(u*5.5+t*.65);
 p.z+=w*.055*sin(t*.55+u*4.0)*(.30+mid);
 float beforeWaveY=p.y;
 p=soundWave(p,u);
 if(uInside<.5&&k>3.5)p.y-=.85*(p.y-beforeWaveY+w*(.010+.035*mid)*sin(u*5.5+t*.65));
 vec2 tangent=soundWave(contour(k,min(1.0,u+.004)),min(1.0,u+.004)).xy-soundWave(contour(k,max(0.0,u-.004)),max(0.0,u-.004)).xy;
 vec2 normal=normalize(vec2(-tangent.y,tangent.x)+vec2(.000001,0.0));
 float width=uKind<8.5?(.115+.018*sin(PI*u)):uKind<9.5?.085:.065;
 p.xy+=normal*(v*2.0-1.0)*width*(.72+.28*w);
 return p;
}
void main(){
 float x=aData.x,v=aData.y;vec3 p;vSheen=0.0;
 // Reparameterize the particle lattice without changing the continuous silk surface.
 if(uMode>.5&&uMode<2.5&&uKind<6.5){
  float u=(x+1.0)*.5;
  // Spread the broad faces, compress the rows at the turning edges.
  if(uKind<2.5||uKind>3.5){
   float curved=.5-.5*cos(PI*v);
   v=mix(v,curved,uKind<2.5?.37:.32);
   float sweep=uKind<2.5?.12:uKind<4.5?-.20:.12;
   // A monotonic shear fans the rows out without zig-zagging the individual points.
   u+=sweep*sin(PI*u)*sin(PI*v)*(v-.24);
   if(uKind<2.5){
    // Smooth fan: arc the rows across the convex body, with more curvature toward the right turn.
    float fan=.085*sin(PI*u)-.10*sin(2.0*PI*u)*u;
    v+=fan*sin(PI*v);
   }
  }else{
   u-=.07*sin(PI*u)*sin(PI*v)*(v-.36);
  }
  x=clamp(2.0*u-1.0,-.9999,.9999);
 }
 if(uKind>4.5&&uKind<5.5){p=vec3(x*1.10,mix(-1.10,1.22,v),0.0);vLight=1.0;}
 else if(uKind>7.5){p=crease(x,v);vLight=1.0;}
 else {p=matter(x,v);vec3 dx=matter(clamp(x+.006,-.9999,.9999),v)-matter(clamp(x-.006,-.9999,.9999),v);vec3 dy=matter(x,min(1.0,v+.006))-matter(x,max(0.0,v-.006));vec3 n=cross(dx,dy);n/=length(n)+.000001;n*=n.z<0.0?-1.0:1.0;vLight=abs(n.z);vec3 lightDir=normalize(vec3(-.72,-.55,.65));vSheen=pow(max(0.0,dot(n,lightDir)),2.0);}
 float glass=step(4.5,uKind)*(1.0-step(5.5,uKind));
 // Center the circular cloth and every crease within the original glass.
 p.xy-=vec2(.0485,.081)*(1.0-glass)*(1.0-uInside);
 // Give the living silk and every crease/glow 7% more clearance; the glass stays fixed.
 float scale=.82*mix(.91605,1.0,glass)*(1.0+mix(.015,0.0,glass)*uMusic.y)*(1.0+.020*p.z);
 // Player only: give the smaller living matter more clearance from the unchanged glass.
 scale*=1.0-.08*(1.0-glass)*(1.0-uInside);
 // Home only: a gentle six-second breath, synchronized across silk and creases.
 scale*=1.0+uInside*(1.0-glass)*.028*sin(uMusic.x*2.4);
 gl_Position=vec4(scale*vec2(p.x+.012*p.z,-p.y+.012*p.z),p.z*.3,1.0);
 gl_PointSize=uLabPointSize>0.0?uLabPointSize:clamp(uSize*(uKind>3.5?.00205:uKind<2.5?.00215:.00215+.00020*uMusic.w)*(1.0+.08*uLightPlayer),1.25,3.3);
 vUV=vec2(x,v);
}
`;
 const fs=(surfaceDots?'#extension GL_OES_standard_derivatives : enable\n#define SURFACE_DOTS 1\n':'')+(resolvedLab?'#define RESOLVED_LAB_PARTICLES 1\n':'')+(stablePoints?'#define STABLE_MUSIC_POINTS 1\n':'')+`precision mediump float;
uniform mediump float uKind,uMode,uInside,uLightPlayer; uniform mediump vec4 uMusic,uSpectrumA,uSpectrumB; varying mediump vec2 vUV; varying mediump float vLight,vSheen;
float peak(float a,float c,float w){return exp(-(1.0-cos(a-c))/(w*w));}
float gauss(float x,float w){float q=x/w;return exp(-q*q);}
// Eight measured FFT bands; interpolate between adjacent peaks, never use fake bars.
float spectrumAt(float u){
 float q=clamp(u*8.0-.5,0.0,7.0);
 float f=smoothstep(0.0,1.0,fract(q));
 if(q<1.0)return mix(uSpectrumA.x,uSpectrumA.y,f);
 if(q<2.0)return mix(uSpectrumA.y,uSpectrumA.z,f);
 if(q<3.0)return mix(uSpectrumA.z,uSpectrumA.w,f);
 if(q<4.0)return mix(uSpectrumA.w,uSpectrumB.x,f);
 if(q<5.0)return mix(uSpectrumB.x,uSpectrumB.y,f);
 if(q<6.0)return mix(uSpectrumB.y,uSpectrumB.z,f);
 return mix(uSpectrumB.z,uSpectrumB.w,clamp(q-6.0,0.0,1.0));
}

#ifdef SURFACE_DOTS
// Integral of a periodic pulse, so subpixel filaments preserve their average energy.
highp vec2 pulseIntegral(highp vec2 t,highp vec2 r){return floor(t)*(2.0*r)+clamp(fract(t)-(.5-r),vec2(0.0),2.0*r);}
#endif
void main(){
 float x=vUV.x,v=vUV.y,alpha;vec3 col;
 if(uKind>4.5&&uKind<5.5){
  vec2 xy=vec2(1.10*x,mix(-1.10,1.22,v));float r=length(xy),a=atan(xy.y,xy.x+.00001);
  if(r>1.0){
   float glow=gauss(r-1.0,.045)*(.018+.15*peak(a,-2.16,.44)+.28*peak(a,1.30,.58));
    // Separated soft caustic under the floating sphere, with a bright narrow core.
   float floorGlow=gauss(xy.x,.56)*gauss(xy.y-1.155,.043)*.24+gauss(xy.x,.29)*gauss(xy.y-1.158,.027)*.25;
   floorGlow*=1.0-smoothstep(1.195,1.22,xy.y);
   vec3 tint=mix(vec3(.27,.75,.77),vec3(.48,1.0,.96),clamp(floorGlow*1.35,0.0,1.0));
   glow=clamp(glow+floorGlow,0.0,.92);
   gl_FragColor=vec4(tint,glow*.82);return;
  }
  // Original V36 glass (27 Nov 14:08 Moscow), independent of today's silk.
  float n=sqrt(max(0.0,1.0-r*r));
  float top=peak(a,-2.16,.47),bottom=peak(a,1.37,.47),right=peak(a,.60,.55),left=peak(a,2.85,.48);
  float lip=.22+.78*top+.95*bottom+.68*right+.32*left;
  // Keep broad optical reflections, not a drawn circular outline.
  float edgeSoft=gauss(r-.977,.018);
  float reflected=gauss(r-(.925-.065*top),.021+.021*top)*top;
  float base=gauss(r-(.940-.035*bottom),.028)*bottom;
  float inner=gauss(r-.967,.008)*(.24+.45*right+.40*left);
  float fres=pow(max(0.0,1.0-n),3.0);
  float light=clamp(1.30*reflected+.30*edgeSoft*lip+.90*base+.13*inner,0.0,1.0);
  col=mix(vec3(.07,.60,.63),vec3(.91,1.0,.99),clamp(light*1.12,0.0,1.0));
  col=mix(col,vec3(.38,.93,.91),.14*base);
  alpha=clamp(.010+.045*fres+.90*light,0.0,.97);
 }else if(uKind>7.5){
  float w=sin(3.14159265*(x+1.0)*.5);
  float tips=gauss(x+.89,.16)+gauss(x-.73,.19);
  float strength=uKind<8.5?(.19+.91*tips+.16*gauss(x-.05,.65)):uKind<9.5?(.63*gauss(x+.01,.145)+.10*gauss(x-.26,.35)):(.055+.16*tips);
  float g=gauss(v-.5,.055),soft=gauss(v-.5,.29);
  col=mix(vec3(.02,.91,.88),vec3(.88,1.0,.98),g*.78);
  float taper=smoothstep(0.0,.08,w);
  alpha=strength*(.36*g+.64*soft)*taper*(1.0-smoothstep(.46,.50,abs(v-.5)));
  if(uKind<8.5){
   float energy=spectrumAt((x+1.0)*.5);
   alpha*=1.0+.45*energy;col=mix(col,vec3(.82,1.0,.98),.22*energy*g);
   // Player only: a soft local spectral shimmer, with no geometry changes.
   if(uInside<.5){
    float u=(x+1.0)*.5;
    float shimmer=energy*energy*(.65+.35*sin(12.0*u-uMusic.x*5.0));
    alpha*=1.0+.15*shimmer*g;
    col=mix(col,vec3(.90,1.0,.99),.12*shimmer*g);
   }
  }
 }else{
  float tip=pow(abs(x),6.0),turn=pow(v,5.0),fres=1.0-vLight;
  float focus=gauss(x+.20,.78),edge=pow(v,20.0),start=pow(1.0-v,20.0);
  float tipGlow=gauss(x+.89,.16)+gauss(x-.73,.19);
  float leftTurn=gauss(x+.94,.15);
  float facing=clamp(vLight,0.0,1.0);
  float frontLight=.65+.35*gauss(x-.10,.88);
  // Directional silk sheen: light spreads along the cloth, not just its outline.
  float shoulderLight=gauss(x+.43,.64)*gauss(v-.48,.45);
  float highlight=clamp(vSheen,0.0,1.0);
  float silkLight=pow(v,2.4)*(.57+.43*gauss(x+.25,.70));
  float foldApproach=pow(v,2.1)*(.62+.38*gauss(x-.25,.65));
  float middleLight=gauss(v-.60,.44)*(.68+.32*gauss(x-.36,.52));
  // Translucent absorption masks rear particles under the near-facing silk.
  float bodyMask=smoothstep(0.0,.13,v)*smoothstep(0.0,.13,1.0-v)*smoothstep(0.0,.18,1.0-abs(x));
  col=mix(vec3(.08,.88,.88),vec3(.84,1.0,.98),clamp(.24*turn+.22*fres+.30*tip,0.0,1.0));
  if(uKind<2.5){float upperRim=pow(1.0-v,12.0);alpha=(.72+.12*v*v+.14*fres+.20*shoulderLight+.22*highlight+.12*upperRim+.24*foldApproach)*frontLight*(1.0-.25*tip);col=mix(col,vec3(.62,1.0,.98),clamp(.24*shoulderLight+.16*silkLight+.50*highlight+.18*upperRim+.20*foldApproach,0.0,1.0));}
  else if(uKind<3.5){alpha=(.84+.16*turn+.16*fres)*(1.0-.12*tip);col=mix(col,vec3(.83,1.0,.97),clamp(.24+.63*silkLight+.25*turn+.18*middleLight,0.0,1.0));}
  else if(uKind<4.5){alpha=(.36+.14*fres+.24*facing*gauss(x-.27,.71)+.20*highlight)*(1.0-.40*tip);col=mix(col,vec3(.32,1.0,.98),.28*highlight);}
  else alpha=(.30+.18*turn+.36*pow(v,1.8)*gauss(x-.05,.52)+.16*gauss(x-.25,.52)*v*v+.15*fres)*(1.0-.44*tip);
  if(uMode<.5){
   if(uKind<2.5){float rimLight=.20*pow(1.0-v,32.0)*(.55+.45*focus);alpha=.010+.025*fres+rimLight+.10*pow(v,4.0)*tipGlow+.035*shoulderLight+.075*foldApproach;col=mix(col,vec3(.008,.045,.065),.84*bodyMask);alpha+=.16*bodyMask;}
   else if(uKind<3.5){alpha=clamp(.045+.51*edge+.12*start+.40*silkLight+.26*tipGlow+.14*leftTurn+.025*fres,0.0,.98);col=mix(vec3(.035,.87,.85),vec3(.95,1.0,.99),clamp(edge*.92+start*.20+tipGlow*.30+.24*leftTurn,0.0,1.0));}
   else if(uKind<4.5){float rim=.29*edge*gauss(x-.35,.78)+.16*pow(1.0-v,12.0)*(.55+.45*focus);alpha=.009+.019*fres+rim+.29*bodyMask;col=mix(vec3(.006,.045,.065),vec3(.07,.92,.89),clamp(rim*2.7+.12*highlight,0.0,1.0));}
   else {float low=gauss(x+.04,.20),sweep=gauss(x-.27,.42);float seam=pow(1.0-v,38.0)*(.18+.82*gauss(x-.40,.60));float broad=.23*gauss(v-.72,.37)*gauss(x-.10,.70);alpha=clamp(.015+.85*edge*low+.70*pow(v,2.1)*low+.15*start*gauss(x-.25,.76)+.24*pow(v,2.5)*sweep+.47*seam+broad,0.0,.98);col=mix(vec3(.025,.80,.79),vec3(.88,1.0,.98),clamp(edge*(.90*low+.16*sweep)+.35*seam,0.0,1.0));}
  }
  if(uKind>6.5&&uKind<7.5){
   float taper=sin(3.14159265*(x+1.0)*.5);
   // The returning silk catches light across its width, with a bright fine fold.
   float foldLight=gauss(v-.50,.43)*gauss(x+.27,.83);
   float hem=gauss(v-.985,.055)*gauss(x+.25,.78);
   float join=gauss(v-.025,.065)*gauss(x+.52,.66);
   col=mix(vec3(.015,.78,.79),vec3(.73,1.0,.96),clamp(.48*foldLight+.70*hem+.55*join,0.0,1.0));
   alpha=(uMode<.5?(.020+.46*foldLight+.56*hem+.57*join):(.46+.49*foldLight+.40*hem))*taper;
  }
  if(uMode>.5&&uMode<1.5){float d=length(gl_PointCoord-.5);alpha*=exp(-d*d*5.2)*(1.0-smoothstep(.24,.50,d));}
#ifdef RESOLVED_LAB_PARTICLES
  // Preserve the contour and central fold; make the outer volume particle-led.
  if(uMode<.5)alpha*=uKind>2.5&&uKind<3.5?.44:.12;
  if(uMode>.5&&uMode<1.5){
   float d=length(gl_PointCoord-.5),core=1.0-smoothstep(.14,.46,d);
   float light=clamp(.65*alpha+.30,0.0,1.0);
   col=mix(vec3(.045,.65,.69),vec3(.77,1.0,.97),core*.82);
   alpha=core*light;
  }
#endif
#ifdef STABLE_MUSIC_POINTS
  // Real luminous point sprites, with no derivative-based fade to a fabric texture.
  if(uMode<.5)alpha*=uKind>2.5&&uKind<3.5?.62:.20;
  if(uMode>.5&&uMode<1.5){
   float d=length(gl_PointCoord-.5),core=1.0-smoothstep(.15,.49,d);
   float strength=clamp(.24+.78*alpha,0.0,1.0);
   col=mix(col,vec3(.78,1.0,.97),core*.52);
   alpha=core*strength;
  }
#endif
  // Subtle individual silk filaments, confined to the turning central fold.
  if(uMode>1.5&&uMode<2.5){float taper=pow(max(0.0,sin(3.14159265*(x+1.0)*.5)),.55);col=mix(vec3(.015,.74,.77),vec3(.55,1.0,.97),pow(v,2.0));alpha=(.025+.085*middleLight+.07*pow(v,5.0))*taper*(1.0-.65*smoothstep(.70,.90,x));}
#ifdef SURFACE_DOTS
  // Continuous UV microtexture on the broad faces, with screen-space coverage antialiasing.
  if(uMode>2.5){
   highp float u=(x+1.0)*.5;
   highp float w=v;
   highp float bow=sin(3.14159265*u)*sin(3.14159265*w);
   bool ribbon=uKind>2.5&&uKind<3.5;
   highp float flow=uKind<2.5?.22:ribbon?-.07:-.18;
   highp vec2 uv=vec2(u+flow*bow*(w-.42),w-(ribbon?.035:.13)*bow*(.35+.65*u));
   // Dots and central filaments share one lattice; no overlaid line mesh.
   highp vec2 density=vec2(ribbon?114.0:uKind<2.5?116.0:106.0,ribbon?40.0:uKind<2.5?48.0:42.0);
   // At the compact car-player size use a resolved, airy dot lattice, not subpixel mesh.
   density=mix(density,vec2(ribbon?76.0:72.0,ribbon?30.0:34.0),uLightPlayer);
#ifdef RESOLVED_LAB_PARTICLES
   density=vec2(ribbon?70.0:uKind<2.5?72.0:66.0,ribbon?24.0:uKind<2.5?29.0:26.0);
#endif
   highp vec2 cells=uv*density+.5;
   highp vec2 aa=max(fwidth(cells),vec2(.001));
   highp vec2 core=(ribbon?vec2(.12,.22):vec2(.13))*(1.0+.12*uLightPlayer);
#ifdef RESOLVED_LAB_PARTICLES
   core=ribbon?vec2(.15,.21):vec2(.16);
#endif
   highp vec2 coverage=clamp((pulseIntegral(cells+aa*.5,core)-pulseIntegral(cells-aa*.5,core))/aa,0.0,1.0);
   highp float dotMask=coverage.x*coverage.y;
   highp float filament=ribbon?coverage.x*(.08+.17*sin(3.14159265*w))*(1.0-.65*smoothstep(.82,.99,u)):0.0;
   highp float mask=max(dotMask,filament);
   highp float mean=(ribbon?.1056:.0676)*pow(1.0+.12*uLightPlayer,2.0);
   highp float resolved=1.0-smoothstep(.85,1.65,max(aa.x,aa.y));
#ifdef RESOLVED_LAB_PARTICLES
   mean=ribbon?.08:.055;
   resolved=1.0-smoothstep(1.0,1.9,max(aa.x,aa.y));
   alpha*=mix(mean,clamp(mask*1.65,0.0,1.0),resolved);
   col=mix(col,vec3(.86,1.0,.98),clamp(dotMask*1.9,0.0,1.0)*.62);
#else
   alpha*=mix(mean,mask,resolved);
#endif
  }
#endif
 }
 if(uKind<4.5||uKind>5.5&&uKind<7.5){float shimmer=.5+.5*sin(18.0*x+9.0*v-uMusic.x*12.0);alpha*=1.0+(.12*uMusic.w)*shimmer;}
 // Optional Home silk-only material: faint teal particles and luminous folds on white glass.
 if(uInside>.5){
  if(uKind>7.5){float core=gauss(v-.5,.075);float central=1.0-step(8.5,uKind);col=mix(mix(vec3(.12,.72,.72),vec3(.065,.64,.65),central),mix(vec3(.94,1.0,.99),vec3(.48,.97,.94),central),core);alpha*=.36+.55*core+.285*core*central+.112*central*(1.0-core);}
  else if(uMode<.5){col=mix(vec3(.26,.65,.66),vec3(.77,.98,.97),smoothstep(.2,.8,col.r));alpha*=uKind>2.5&&uKind<3.5?.52:.10;}
  else {col=mix(vec3(.20,.53,.55),vec3(.48,.91,.89),smoothstep(.2,.85,col.r));alpha*=.67;}
 }
 // Standalone Sayvi on white/transparent surfaces: same player geometry,
 // but optical teal shading remains readable without a dark backing.
 if(uLightPlayer>.5){
  if(uKind>7.5){
   float core=gauss(v-.5,.050),soft=gauss(v-.5,.15);
   float central=1.0-step(8.5,uKind);
   float e=spectrumAt((x+1.0)*.5);
   // A narrow pearl highlight supported by a distinct deep turquoise edge.
   col=mix(vec3(.015,.39,.45),vec3(.69,.98,.96),core*.86);
   alpha=clamp(alpha*(.72+.35*central)+central*(.24+.12*e)*soft*sin(3.14159265*(x+1.0)*.5),0.0,1.0);
  }else if(uMode<.5){
   // Remove the opaque body coat: the volume comes from actual particle layers.
   col=mix(vec3(.035,.43,.49),vec3(.12,.69,.73),clamp(vSheen+.35*pow(v,3.0),0.0,1.0));
   alpha*=uKind>2.5&&uKind<3.5?.64:.23;
  }else{
   float sheen=clamp(.48*vSheen+.32*pow(v,2.0)+.20*(1.0-vLight),0.0,1.0);
   col=mix(vec3(.015,.28,.35),vec3(.06,.68,.71),smoothstep(.18,.85,sheen));
   alpha*=1.42;
  }
 }
 gl_FragColor=vec4(col,clamp(alpha,0.0,1.0));
}
`;
 function shader(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const log=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(log)}return s}
 let vertex,fragment,program;
 try{vertex=shader(gl.VERTEX_SHADER,vs);fragment=shader(gl.FRAGMENT_SHADER,fs);program=gl.createProgram();gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));}catch(e){if(vertex)gl.deleteShader(vertex);if(fragment)gl.deleteShader(fragment);if(program)gl.deleteProgram(program);gl.getExtension('WEBGL_lose_context')?.loseContext();throw e}
 gl.deleteShader(vertex);gl.deleteShader(fragment);gl.useProgram(program);
 const data=gl.getAttribLocation(program,'aData'),uniform={};for(const k of ['uMusic','uKind','uMode','uSize','uLabPointSize','uIdle','uInside','uLightPlayer','uSpectrumA','uSpectrumB'])uniform[k]=gl.getUniformLocation(program,k);
 // Separate parametric matter meshes and an analytic spherical glass layer.
 function mesh(kind,n,m,mode){
  const values=[],indices=[];
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   // Shared contour particles belong to the preceding strip; avoid duplicate seams.
   if(mode===1&&j===0&&(kind===3||kind===4||kind===6))continue;
   if(mode===1&&j>0&&(i===0||i===n))continue;
   let x=kind===5?-1+2*i/n:Math.max(-.9999,Math.min(.9999,-1+2*i/n));
   values.push(x,j/m,0,0);
  }
  if(mode===0||mode===3)for(let j=0;j<m;j++)for(let i=0;i<n;i++){const k=j*(n+1)+i;indices.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1)}
  if(mode===2)for(let i=1;i<n;i++)for(let j=0;j<m;j++){const k=j*(n+1)+i;indices.push(k,k+n+1)}
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),gl.STATIC_DRAW);
  let index=null;
  if(indices.length){index=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW)}
  return {kind,mode,buffer,index,count:index?indices.length:values.length/4};
 }
 const glass=mesh(5,2,2,0),glowMid=mesh(8,96,12,0),glowBottom=mesh(9,96,12,0),glowSeam=mesh(10,96,8,0);
 // Four distinct cloth intervals: 2=0..1, 3=1..2, 4=2..3, 6=3..4; 7 is the shoulder.
 // Back-to-front compositing keeps the lower returning silk behind the broad face.
 const parts=[6,4,7,2,3].map(kind=>{
  const dims=kind===7?[58,24,88,36]:kind===2?[102,43,142,56]:kind===3?[82,40,114,48]:kind===4?[94,34,132,46]:[94,35,132,48];
  const labDims=kind===7?[48,20]:kind===2?[74,30]:kind===3?[70,24]:kind===4?[68,28]:[68,28];
   const fineDims=kind===7?[60,24]:kind===2?[100,37]:kind===3?[94,31]:kind===4?[90,34]:[90,35];
   const n=stablePoints?fineDims[0]:resolvedLab?labDims[0]:mobile?dims[0]:dims[2],m=stablePoints?fineDims[1]:resolvedLab?labDims[1]:mobile?dims[1]:dims[3];
  const layers=[mesh(kind,mobile?64:96,mobile?20:32,0)];
  // One texture pass per surface: no separate line overlay in the lightweight renderer.
  if(!resolvedLab&&surfaceDots&&(kind===2||kind===3||kind===4))layers.push(mesh(kind,96,44,3));
  else layers.push(mesh(kind,n,m,1));return layers;
 });
 function draw(obj){
  gl.uniform1f(uniform.uKind,obj.kind);gl.uniform1f(uniform.uMode,obj.mode);
  gl.bindBuffer(gl.ARRAY_BUFFER,obj.buffer);gl.enableVertexAttribArray(data);gl.vertexAttribPointer(data,4,gl.FLOAT,false,0,0);
  if(obj.index){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,obj.index);gl.drawElements(obj.mode===2?gl.LINES:gl.TRIANGLES,obj.count,gl.UNSIGNED_SHORT,0)}
  else gl.drawArrays(gl.POINTS,0,obj.count);
 }
 gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 const resources=[glass,glowMid,glowBottom,glowSeam,...parts.flat()];
 return {dispose(){if(lost)return;lost=true;for(const obj of resources){gl.deleteBuffer(obj.buffer);if(obj.index)gl.deleteBuffer(obj.index)}gl.deleteProgram(program);gl.getExtension('WEBGL_lose_context')?.loseContext();canvas.width=canvas.height=1;},render(size,phase,bass,mid,air,idle=0,inside=false,spectrum=null,lightPlayer=false,matterOnly=false,labPointSize=0){if(lost||gl.isContextLost())return null;if(canvas.width!==size||canvas.height!==size){canvas.width=canvas.height=size}gl.viewport(0,0,size,size);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.useProgram(program);gl.uniform4f(uniform.uMusic,phase*.4,bass,mid,air);gl.uniform1f(uniform.uIdle,idle);gl.uniform1f(uniform.uInside,inside?1:0);gl.uniform1f(uniform.uLightPlayer,lightPlayer?1:0);gl.uniform4f(uniform.uSpectrumA,spectrum?.[0]||0,spectrum?.[1]||0,spectrum?.[2]||0,spectrum?.[3]||0);gl.uniform4f(uniform.uSpectrumB,spectrum?.[4]||0,spectrum?.[5]||0,spectrum?.[6]||0,spectrum?.[7]||0);gl.uniform1f(uniform.uSize,size);gl.uniform1f(uniform.uLabPointSize,stablePoints?Math.max(2.5,Math.min(3.6,size*.0035)):resolvedLab?Math.max(2.6,Math.min(5.5,labPointSize||3.6)):0);for(const layers of parts)for(const layer of layers)draw(layer);gl.blendFuncSeparate(gl.SRC_ALPHA,(inside||lightPlayer)?gl.ONE_MINUS_SRC_ALPHA:gl.ONE,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);draw(glowBottom);draw(glowMid);draw(glowSeam);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);if(!inside&&!lightPlayer&&!matterOnly)draw(glass);return gl.isContextLost()?null:canvas}};
}};
})();
