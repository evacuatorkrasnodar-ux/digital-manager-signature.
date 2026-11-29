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
  const hop=Math.max(1,Math.round(rate*.01)),dt=hop/rate,step=Math.max(1,Math.floor(rate/12000)),env=[];
  let low=0,mid=0,prior=[0,0,0];
  const alpha=1-Math.exp(-2*Math.PI*180*step/rate),beta=1-Math.exp(-2*Math.PI*1800*step/rate);
  for(let i=from;i+hop<=to;i+=hop){
   let a=0,b=0,c=0,n=0;
   for(let j=i;j<i+hop;j+=step){const x=data[j];low+=alpha*(x-low);mid+=beta*(x-mid);a+=low*low;b+=(mid-low)**2;c+=(x-mid)**2;n++}
   const levels=[a,b,c].map(v=>Math.log1p(1000*v/Math.max(1,n)));
   env.push(levels.reduce((sum,v,k)=>sum+Math.max(0,v-prior[k])*(k===0?1.5:1),0));prior=levels;
  }
  if(env.length<800)return null;
  env[0]=0;
  const mean=env.reduce((a,b)=>a+b,0)/env.length;
  if(mean<.00001)return null;
  const x=env.map(v=>Math.max(0,v-mean*.7)),scores=[];
  const min=Math.round(60/190/dt),max=Math.round(60/55/dt);
  for(let l=min-1;l<=max+1;l++){
   let xy=0,xx=0,yy=0;for(let i=l;i<x.length;i++){xy+=x[i]*x[i-l];xx+=x[i]**2;yy+=x[i-l]**2}
   scores[l]=xy/Math.sqrt(xx*yy||1);
  }
  const candidates=[];for(let l=min;l<=max;l++)if(scores[l]>=scores[l-1]&&scores[l]>=scores[l+1])candidates.push(l);
  candidates.sort((a,b)=>scores[b]-scores[a]);
  const lag=candidates[0];if(!lag)return null;
  const y=scores[lag],den=scores[lag-1]-2*y+scores[lag+1],refine=den<0?clamp(.5*(scores[lag-1]-scores[lag+1])/den,-.5,.5):0;
  const period=(lag+refine)*dt;
  let sx=0,sy=0,sum=0,peaks=0;
  for(let i=1;i<x.length-1;i++)if(x[i]>mean&&x[i]>=x[i-1]&&x[i]>x[i+1]){
   const angle=2*Math.PI*(from/rate+(i+.5)*dt)/period,weight=x[i];sx+=weight*Math.cos(angle);sy+=weight*Math.sin(angle);sum+=weight;peaks++;
  }
  const coherence=Math.hypot(sx,sy)/Math.max(sum,1e-12);
  const phase=((Math.atan2(sy,sx)*period/(2*Math.PI))%period+period)%period;
  const confidence=clamp(Math.min(y,coherence),0,1);
  return {bpm:confidence>=.22?60/period:null,confidence,period,phase,peaks,coherence};
 }
 function profile(buffer){
  if(!buffer||!buffer.length||!buffer.sampleRate)return null;
  const rate=buffer.sampleRate,data=buffer.getChannelData(0),start=Math.min(Math.floor(rate*8),Math.floor(data.length*.15)),end=Math.min(data.length,start+rate*30);
  const head=beatGrid(data,rate,0,Math.min(data.length,rate*24));
  const tail=beatGrid(data,rate,Math.max(0,data.length-rate*24),data.length);
  const best=[head,tail].filter(Boolean).sort((a,b)=>b.confidence-a.confidence)[0];
  const bpm=best?.bpm??null;
  // Sparse chroma scan; only a pitch-class hint, not a certified musical key.
  const chroma=new Float64Array(12),step=Math.max(1,Math.round(rate/12000)),sr=rate/step,n=2048;
  for(let k=0;k<12;k++){const offset=start+Math.floor((end-start-n*step)*k/11);if(offset<0||offset+n*step>=data.length)continue;
   for(let midi=48;midi<84;midi++){const coeff=2*Math.cos(2*Math.PI*440*2**((midi-69)/12)/sr);let a=0,b=0;for(let i=0;i<n;i++){const x=data[offset+i*step]*(.5-.5*Math.cos(2*Math.PI*i/(n-1)));const c=x+coeff*a-b;b=a;a=c}chroma[midi%12]+=Math.sqrt(Math.max(0,a*a+b*b-coeff*a*b))}
  }
  const ranked=Array.from(chroma).map((v,i)=>({v,i})).sort((a,b)=>b.v-a.v);
  const pitch=ranked[0].v>ranked[1].v*1.25?ranked[0].i:null;
  return {bpm,confidence:best?.confidence??0,pitch,head,tail};
 }
 // Only align an unmodified start when both measured beat grids are strong
 // and drift over the fade is small. Never seek past the intro or stretch time.
 function beatPlan(a,b,normalStart,duration){
  const out=a?.tail,incoming=b?.head;
  if(!out?.bpm||!incoming?.bpm||out.confidence<.60||incoming.confidence<.60||out.peaks<12||incoming.peaks<12)return null;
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
