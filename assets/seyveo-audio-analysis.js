/* SEYVEO audio analysis: bounded local PCM, no upload.
 * BS.1770 K weighting / block gates at 48 kHz, stereo or mono.
 * Sample peak guard (not certified oversampled true peak).
 * Beat/key estimates are advisory; no time stretching or pitch shifting.
 */
(function(w,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(w)w.SEYVEO_AUDIO_ANALYSIS=Object.freeze(api)})(typeof window==='undefined'?null:window,function(){
 'use strict';
 const db=x=>10*Math.log10(x);
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const shelf=[1.53512485958697,-2.69169618940638,1.19839281085285,-1.69065929318241,.73248077421585];
 const high=[1,-2,1,-1.99004745483398,.99007225036621];
 function measure(buffer){
  if(!buffer||buffer.sampleRate!==48000||![1,2].includes(buffer.numberOfChannels)||buffer.duration>180||buffer.duration<.4)return null;
  const frame=4800,steps=Math.floor(buffer.length/frame),powers=new Float64Array(steps);
  let peak=0;
  for(let c=0;c<buffer.numberOfChannels;c++){
   const data=buffer.getChannelData(c);let x1=0,x2=0,y1=0,y2=0,u1=0,u2=0,z1=0,z2=0,energy=0,k=0;
   for(let i=0;i<data.length;i++){
    const x=data[i];if(!Number.isFinite(x))return null;peak=Math.max(peak,Math.abs(x));
    const y=shelf[0]*x+shelf[1]*x1+shelf[2]*x2-shelf[3]*y1-shelf[4]*y2;x2=x1;x1=x;y2=y1;y1=y;
    const z=high[0]*y+high[1]*u1+high[2]*u2-high[3]*z1-high[4]*z2;u2=u1;u1=y;z2=z1;z1=z;
    energy+=z*z;if((i+1)%frame===0){powers[k++]+=energy/frame;energy=0}
   }
  }
  const blocks=[];for(let i=3;i<steps;i++){const p=(powers[i]+powers[i-1]+powers[i-2]+powers[i-3])/4;if(-.691+db(p)>=-70)blocks.push(p)}
  if(!blocks.length)return null;
  const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
  const relativeGate=mean(blocks)*.1;const gated=blocks.filter(p=>p>=relativeGate);if(!gated.length)return null;
  const lufs=-.691+db(mean(gated)),peakDb=peak>0?20*Math.log10(peak):-Infinity;
  // Attenuate only: target -16 LUFS and leave 1 dB sample-peak margin.
  const gainDb=Math.min(clamp(-16-lufs,-12,0),Math.min(0,-1-peakDb));
  return {lufs,peakDb,gain:10**(gainDb/20),method:'gated-lufs'};
 }
 // Bounded onset analysis of the actual start and end, not just one middle excerpt.
 function beatGrid(data,rate,from,to){
  const hop=Math.max(1,Math.round(rate*.01)),dt=hop/rate,step=Math.max(1,Math.floor(rate/12000)),bands=[[],[],[]];
  let low=0,mid=0,prior=[0,0,0];
  const alpha=1-Math.exp(-2*Math.PI*180*step/rate),beta=1-Math.exp(-2*Math.PI*1800*step/rate);
  for(let i=from;i+hop<=to;i+=hop){
   let a=0,b=0,c=0,n=0;
   for(let j=i;j<i+hop;j+=step){const x=data[j];low+=alpha*(x-low);mid+=beta*(x-mid);a+=low*low;b+=(mid-low)**2;c+=(x-mid)**2;n++}
   const levels=[a,b,c].map(v=>Math.log1p(1000*v/Math.max(1,n)));
   for(let k=0;k<3;k++)bands[k].push(Math.max(0,levels[k]-prior[k]));
   prior=levels;
  }
  if(bands[0].length<800)return null;
  const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
  const signals=[];
  for(const band of bands){
   band[0]=0;
   const avg=mean(band);if(avg<.00001)continue;
   // Compress strong transients and smooth over 50 ms for natural onset jitter.
   const norm=band.map(v=>Math.sqrt(Math.min(12,v/avg)));
   const sm=norm.map((v,i)=>(v*3+2*((norm[i-1]||0)+(norm[i+1]||0))+(norm[i-2]||0)+(norm[i+2]||0))/9);
   const mu=mean(sm),x=sm.map(v=>v-mu);
   if(mean(x.map(v=>v*v))>.00001)signals.push({x,raw:band,avg});
  }
  if(!signals.length)return null;
  const min=Math.round(60/190/dt),max=Math.round(60/55/dt),scores=[];
  function corr(x,l,start=0,end=x.length){
   let xy=0,xx=0,yy=0;for(let i=start+l;i<end;i++){xy+=x[i]*x[i-l];xx+=x[i]**2;yy+=x[i-l]**2}
   return xy/Math.sqrt(xx*yy||1);
  }
  for(let l=min-1;l<=max+1;l++){
   // Preserve the strongest periodic band while requiring repetition over two beats.
   scores[l]=Math.max(...signals.map(({x})=>.7*corr(x,l)+.3*corr(x,2*l)));
  }
  const candidates=[];for(let l=min;l<=max;l++)if(scores[l]>=scores[l-1]&&scores[l]>=scores[l+1])candidates.push(l);
  candidates.sort((a,b)=>scores[b]-scores[a]);
  let best=null,estimated=null;
  for(const lag of candidates.slice(0,6)){
   const y=scores[lag],den=scores[lag-1]-2*y+scores[lag+1],refine=den<0?clamp(.5*(scores[lag-1]-scores[lag+1])/den,-.5,.5):0;
   const period=(lag+refine)*dt;
   for(const {x,raw,avg} of signals){
    const periodic=.7*corr(x,lag)+.3*corr(x,2*lag);
    const half=Math.floor(x.length/2),stability=Math.min(corr(x,lag,0,half),corr(x,lag,half,x.length));
    const tempoConfidence=clamp(Math.min(periodic,Math.max(0,stability)),0,1);
    if(!estimated||tempoConfidence>estimated.tempoConfidence)estimated={bpm:60/period,tempoConfidence};
    // Fit a phase independently in each half; don't let unrelated bands cancel.
    const halves=[{x:0,y:0,sum:0,peaks:0},{x:0,y:0,sum:0,peaks:0}];
    for(let i=2;i<raw.length-2;i++){
     if(raw[i]<avg*1.6||raw[i]<raw[i-1]||raw[i]<=raw[i+1]||raw[i]<raw[i-2]||raw[i]<raw[i+2])continue;
     const h=halves[Number(i>=half)],angle=2*Math.PI*(from/rate+(i+.5)*dt)/period,weight=Math.sqrt(Math.min(raw[i]/avg,20));
     h.x+=weight*Math.cos(angle);h.y+=weight*Math.sin(angle);h.sum+=weight;h.peaks++;
    }
    const coherence=Math.min(...halves.map(h=>Math.hypot(h.x,h.y)/Math.max(h.sum,1e-12)));
    const phases=halves.map(h=>Math.atan2(h.y,h.x));
    const shift=Math.abs(Math.atan2(Math.sin(phases[0]-phases[1]),Math.cos(phases[0]-phases[1])))*period/(2*Math.PI);
    const phase=((Math.atan2(halves[0].y+halves[1].y,halves[0].x+halves[1].x)*period/(2*Math.PI))%period+period)%period;
    const peaks=halves[0].peaks+halves[1].peaks;
    // Keep grid confidence separate from tempo confidence. Stable phase is required for mixing.
    const confidence=clamp(Math.min(tempoConfidence,coherence,1-shift/.15),0,1);
    const grid={bpm:tempoConfidence>=.22?60/period:null,tempoConfidence,confidence,period,phase,peaks,coherence};
    if(halves.every(h=>h.peaks>=6)&&(!best||confidence>best.confidence))best=grid;
   }
  }
  if(best?.confidence>=.22)return best;
  return estimated?{bpm:estimated.tempoConfidence>=.22?estimated.bpm:null,tempoConfidence:estimated.tempoConfidence,confidence:best?.confidence??0,period:null,phase:null,peaks:0,coherence:best?.coherence??0}:null;
 }
 function profile(buffer){
  if(!buffer||!buffer.length||!buffer.sampleRate)return null;
  const rate=buffer.sampleRate,data=buffer.getChannelData(0),start=Math.min(Math.floor(rate*8),Math.floor(data.length*.15)),end=Math.min(data.length,start+rate*30);
  const head=beatGrid(data,rate,0,Math.min(data.length,rate*24));
  const tail=beatGrid(data,rate,Math.max(0,data.length-rate*24),data.length);
  const best=[head,tail].filter(Boolean).sort((a,b)=>(b.tempoConfidence??0)-(a.tempoConfidence??0))[0];
  const bpm=best?.bpm??null;
  // Sparse chroma scan; only a pitch-class hint, not a certified musical key.
  const chroma=new Float64Array(12),step=Math.max(1,Math.round(rate/12000)),sr=rate/step,n=2048;
  for(let k=0;k<12;k++){const offset=start+Math.floor((end-start-n*step)*k/11);if(offset<0||offset+n*step>=data.length)continue;
   for(let midi=48;midi<84;midi++){const coeff=2*Math.cos(2*Math.PI*440*2**((midi-69)/12)/sr);let a=0,b=0;for(let i=0;i<n;i++){const x=data[offset+i*step]*(.5-.5*Math.cos(2*Math.PI*i/(n-1)));const c=x+coeff*a-b;b=a;a=c}chroma[midi%12]+=Math.sqrt(Math.max(0,a*a+b*b-coeff*a*b))}
  }
  const ranked=Array.from(chroma).map((v,i)=>({v,i})).sort((a,b)=>b.v-a.v);
  const pitch=ranked[0].v>ranked[1].v*1.25?ranked[0].i:null;
  return {bpm,confidence:best?.confidence??0,tempoConfidence:best?.tempoConfidence??0,pitch,head,tail};
 }
 // Only align an unmodified start when both measured beat grids are strong
 // and drift over the fade is small. Never seek past the intro or stretch time.
 function beatPlan(a,b,normalStart,duration){
  const out=a?.tail,incoming=b?.head;
  if(!out?.bpm||!incoming?.bpm||!Number.isFinite(out.phase)||!Number.isFinite(incoming.phase)||!out.period||!incoming.period||out.confidence<.60||incoming.confidence<.60||out.peaks<12||incoming.peaks<12)return null;
  if(!Number.isFinite(normalStart)||!Number.isFinite(duration))return null;
  const drift=Math.abs(out.period-incoming.period)*(duration/out.period);
  if(drift>.075)return null;
  const offset=out.phase-incoming.phase;
  const time=offset+Math.round((normalStart-offset)/out.period)*out.period;
  if(Math.abs(time-normalStart)>.55)return null;
  return {time,period:out.period,outPhase:out.phase,inPhase:incoming.phase,drift};
 }
 function beatError(plan,outTime,inTime){
  if(!plan||!Number.isFinite(outTime)||!Number.isFinite(inTime))return null;
  const delta=(outTime-plan.outPhase)-(inTime-plan.inPhase);
  return Math.abs(delta-Math.round(delta/plan.period)*plan.period);
 }
 function transition(a,b){
  if(!a?.bpm||!b?.bpm)return 5.5;
  const ratio=a.bpm/b.bpm,delta=Math.min(Math.abs(1-ratio),Math.abs(1-ratio*2),Math.abs(1-ratio/2));
  if(delta>.12)return 3.2;
  if(a.pitch!==null&&b.pitch!==null){const p=(a.pitch-b.pitch+12)%12;if(![0,5,7].includes(p))return 4}
  return clamp(8*60/a.bpm,3.8,6.2);
 }
 return {measure,profile,transition,beatPlan,beatError};
});
