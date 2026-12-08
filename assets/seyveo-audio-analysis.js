/* SEYVEO audio analysis: bounded local PCM, no upload.
 * BS.1770 K weighting / block gates at 48 kHz, stereo or mono.
 * Sample peak and 4x estimated intersample peak guard (not certified).
 * Beat/key estimates are advisory; no time stretching or pitch shifting.
 */
(function(w,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(w)w.SEYVEO_AUDIO_ANALYSIS=Object.freeze(api)})(typeof window==='undefined'?null:window,function(){
 'use strict';
 const db=x=>10*Math.log10(x);
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const shelf=[1.53512485958697,-2.69169618940638,1.19839281085285,-1.69065929318241,.73248077421585];
 const high=[1,-2,1,-1.99004745483398,.99007225036621];
 // 4x band-limited interpolation with 24-tap Blackman-windowed sinc.
 // An engineering estimate at decoded 48 kHz, not a certified BS.1770 meter.
 const TP_TAPS=24,TP_LEFT=11;
 const sinc=x=>Math.abs(x)<1e-12?1:Math.sin(Math.PI*x)/(Math.PI*x);
 const tpFilters=[.25,.5,.75].map(f=>{
  const h=Array.from({length:TP_TAPS},(_,k)=>{
   const x=k-TP_LEFT-f,w=.42+.5*Math.cos(Math.PI*x/12)+.08*Math.cos(2*Math.PI*x/12);
   return sinc(x)*w;
  });
  const sum=h.reduce((a,b)=>a+b,0);return h.map(v=>v/sum);
 });
 const tpBound=Math.max(...tpFilters.map(h=>h.reduce((a,b)=>a+Math.abs(b),0)));
 async function truePeak(buffer,samplePeakDb,yieldTask=()=>Promise.resolve()){
  if(!buffer||buffer.sampleRate!==48000||![1,2].includes(buffer.numberOfChannels)||buffer.duration>300||buffer.duration<.4||!Number.isFinite(samplePeakDb))return null;
  let peak=10**(samplePeakDb/20);
  // No extra PCM buffer: only inspect small blocks; skip when the FIR's
  // absolute-sum bound proves a block cannot exceed the current peak.
  for(let c=0;c<buffer.numberOfChannels;c++){
   const data=buffer.getChannelData(c);
   for(let block=0;block<data.length;block+=256){
    const end=Math.min(data.length,block+256);let max=0;
    for(let i=Math.max(0,block-TP_LEFT);i<Math.min(data.length,end+TP_TAPS-TP_LEFT);i++){
     const v=Math.abs(data[i]);if(!Number.isFinite(v))return null;max=Math.max(max,v);
    }
    if(max*tpBound>peak){
     for(let i=block;i<end;i++){
      const start=i-TP_LEFT;
      for(const h of tpFilters){
       let v=0;
       if(start>=0&&start+TP_TAPS<=data.length){for(let k=0;k<TP_TAPS;k++)v+=data[start+k]*h[k]}
       else{for(let k=0;k<TP_TAPS;k++){const j=start+k;if(j>=0&&j<data.length)v+=data[j]*h[k]}}
       peak=Math.max(peak,Math.abs(v));
      }
     }
    }
    if(block%2048===1792)await yieldTask();
   }
  }
  return peak>0?20*Math.log10(peak):null;
 }
 function protect(data,truePeakDb){
  if(!data||!Number.isFinite(truePeakDb))return data;
  // Static attenuation only. Keep the existing loudness target and at least
  // 1 dB of estimated intersample headroom, with no compression or boosting.
  const ceiling=-1,peakGain=10**(Math.min(0,ceiling-truePeakDb)/20);
  const gain=Math.min(data.gain,peakGain);
  return {...data,gain,truePeakDb,truePeakCeiling:ceiling,truePeakRate:192000,truePeakExtraDb:20*Math.log10(gain/data.gain)};
 }
 function* measureSteps(buffer){
  if(!buffer||buffer.sampleRate!==48000||![1,2].includes(buffer.numberOfChannels)||buffer.duration>300||buffer.duration<.4)return null;
  const frame=4800,steps=Math.floor(buffer.length/frame),powers=new Float64Array(steps);
  let peak=0;
  for(let c=0;c<buffer.numberOfChannels;c++){
   const data=buffer.getChannelData(c);let x1=0,x2=0,y1=0,y2=0,u1=0,u2=0,z1=0,z2=0,energy=0,k=0;
   for(let i=0;i<data.length;i++){
    const x=data[i];if(!Number.isFinite(x))return null;peak=Math.max(peak,Math.abs(x));
    const y=shelf[0]*x+shelf[1]*x1+shelf[2]*x2-shelf[3]*y1-shelf[4]*y2;x2=x1;x1=x;y2=y1;y1=y;
    const z=high[0]*y+high[1]*u1+high[2]*u2-high[3]*z1-high[4]*z2;u2=u1;u1=y;z2=z1;z1=z;
    energy+=z*z;if((i+1)%frame===0){powers[k++]+=energy/frame;energy=0}
    if((i&4095)===4095)yield;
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
 // Track individual onsets near the proposed beat, fit a local grid, then
 // validate its extrapolation on a separate group of beats. Bounded work.
 function* localGrid(raw,dt,origin,period,edge,tempoConfidence){
  if(tempoConfidence<.22||!Number.isFinite(period)||period<=0)return null;
  const n=raw.length,span=Math.min(n,Math.round(12/dt));
  const lo=edge==='tail'?n-span:0,hi=lo+span;
  if((hi-lo)*dt<8)return null;
  const avg=raw.slice(lo,hi).reduce((a,b)=>a+b,0)/span;
  if(avg<.00001)return null;
  const peaks=[];
  for(let i=lo+2;i<hi-2;i++){
   if(raw[i]<avg*1.6||raw[i]<raw[i-1]||raw[i]<=raw[i+1]||raw[i]<raw[i-2]||raw[i]<raw[i+2])continue;
   peaks.push({t:(i+.5)*dt,w:Math.min(5,Math.sqrt(raw[i]/avg))});
  }
  if(peaks.length<12)return null;
  const t0=lo*dt,t1=hi*dt,mid=(t0+t1)/2;
  // Train on the half nearest the join; test the other half independently.
  const train=p=>edge==='tail'?p.t>=mid:p.t<mid;
  const trainPeaks=peaks.filter(train),testPeaks=peaks.filter(p=>!train(p));
  const nearest=(list,t,radius)=>{
   let best=null,score=0;
   // The peaks are sorted. Search only the narrow matching interval.
   let lo=0,hi=list.length;while(lo<hi){const mid=(lo+hi)>>1;if(list[mid].t<t-radius)lo=mid+1;else hi=mid}
   for(let i=lo;i<list.length&&list[i].t<=t+radius;i++){const p=list[i],d=Math.abs(p.t-t);if(d>radius)continue;const q=p.w*(1-d/radius);if(q>score){best=p;score=q}}
   return best;
  };
  function evaluate(list,first,last,p,phase,radius){
   const matched=[];let total=0,allWeight=0,matchedWeight=0;
   for(const peak of list)allWeight+=peak.w;
   for(let k=Math.ceil((first-phase)/p);phase+k*p<last;k++){
    const t=phase+k*p;total++;const peak=nearest(list,t,radius);
    if(peak){matched.push({k,t:peak.t,w:peak.w});matchedWeight+=peak.w}
   }
   const coverage=matched.length/Math.max(1,total);
   const contrast=matchedWeight/Math.max(1e-12,allWeight);
   return {matched,coverage,contrast};
  }
  const first=edge==='tail'?mid:t0,last=edge==='tail'?t1:mid;
  let best=null;
  for(let d=-3;d<=3;d++){
   const p=period*(1+d*.005);
   for(let k=0;k<32;k++){
    const phase=k*p/32,fit=evaluate(trainPeaks,first,last,p,phase,.055);
    const score=fit.coverage*fit.contrast;
    if(!best||score>best.score)best={p,phase,fit,score};
    if((k&7)===7)yield;
   }
  }
  if(!best||best.fit.matched.length<6)return null;
  // Weighted linear fit to measured beats, not a phase chosen from the test set.
  let sw=0,sx=0,sy=0,sxx=0,sxy=0;
  for(const v of best.fit.matched){sw+=v.w;sx+=v.w*v.k;sy+=v.w*v.t;sxx+=v.w*v.k*v.k;sxy+=v.w*v.k*v.t}
  const den=sw*sxx-sx*sx;
  if(den<=0)return null;
  const p=(sw*sxy-sx*sy)/den,phase=(sy-p*sx)/sw;
  if(!Number.isFinite(p)||Math.abs(p/period-1)>.022)return null;
  const a=evaluate(trainPeaks,first,last,p,phase,.065),b=evaluate(testPeaks,edge==='tail'?t0:mid,edge==='tail'?mid:t1,p,phase,.065);
  const hits=[...a.matched,...b.matched];
  if(a.matched.length<6||b.matched.length<6)return null;
  const rms=Math.sqrt(hits.reduce((sum,v)=>sum+(v.t-phase-v.k*p)**2,0)/hits.length);
  const contrast=Math.min(a.contrast,b.contrast);
  // A dense or syncopated signal must not pass purely by chance coverage.
  const confidence=clamp(Math.min(tempoConfidence,a.coverage,b.coverage,contrast,1-rms/.10),0,1);
  return {bpm:60/p,tempoConfidence,confidence,period:p,phase:((origin+phase)%p+p)%p,peaks:hits.length,
   coherence:contrast,gridMode:'tracked',gridRms:rms,coverage:Math.min(a.coverage,b.coverage),gridSpan:(hi-lo)*dt};
 }
 function* beatGrid(data,rate,from,to,edge,lightweight=false){
  const hop=Math.max(1,Math.round(rate*.01)),dt=hop/rate,step=Math.max(1,Math.floor(rate/12000)),bands=[[],[],[],[]];
  let sub=0,sub2=0,low=0,mid=0,prior=[0,0,0,0];
  const alpha=1-Math.exp(-2*Math.PI*180*step/rate),beta=1-Math.exp(-2*Math.PI*1800*step/rate),gamma=1-Math.exp(-2*Math.PI*85*step/rate);
  for(let i=from;i+hop<=to;i+=hop){
   let a=0,b=0,c=0,d=0,n=0;
   for(let j=i;j<i+hop;j+=step){const x=data[j];sub+=gamma*(x-sub);sub2+=gamma*(sub-sub2);low+=alpha*(x-low);mid+=beta*(x-mid);a+=low*low;b+=(mid-low)**2;c+=(x-mid)**2;d+=sub2*sub2;n++}
   const levels=[a,b,c,d].map(v=>Math.log1p(1000*v/Math.max(1,n)));
   for(let k=0;k<4;k++)bands[k].push(Math.max(0,levels[k]-prior[k]));
   prior=levels;
   if(Math.floor((i-from)/hop)%32===31)yield;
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
   let xy=0,xx=0,yy=0;
   const lag=Math.floor(l),fraction=l-lag;
   for(let i=start+Math.ceil(l);i<end;i++){
    const a=x[i],b=fraction?x[i-lag]*(1-fraction)+x[i-lag-1]*fraction:x[i-lag];
    xy+=a*b;xx+=a*a;yy+=b*b;
   }
   return xy/Math.sqrt(xx*yy||1);
  }
  for(let l=min-1;l<=max+1;l++){
   // Preserve the strongest periodic band while requiring repetition over two beats.
   scores[l]=Math.max(...signals.map(({x})=>.7*corr(x,l)+.3*corr(x,2*l)));
   if((l&3)===0)yield;
  }
  const candidates=[];for(let l=min;l<=max;l++)if(scores[l]>=scores[l-1]&&scores[l]>=scores[l+1])candidates.push(l);
  candidates.sort((a,b)=>scores[b]-scores[a]);
  let best=null,estimated=null;
  for(const lag of candidates.slice(0,lightweight?3:6)){
   const y=scores[lag],den=scores[lag-1]-2*y+scores[lag+1],refine=den<0?clamp(.5*(scores[lag-1]-scores[lag+1])/den,-.5,.5):0;
   const period=(lag+refine)*dt;
   for(const {x,raw,avg} of signals){
    const fractionalLag=lag+refine;
    const periodic=.7*corr(x,fractionalLag)+.3*corr(x,2*fractionalLag);
    const half=Math.floor(x.length/2),stability=Math.min(corr(x,fractionalLag,0,half),corr(x,fractionalLag,half,x.length));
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
    const grid={bpm:tempoConfidence>=.22?60/period:null,tempoConfidence,confidence,period,phase,peaks,coherence,gridMode:'global'};
    if(halves.every(h=>h.peaks>=6)&&(!best||confidence>best.confidence))best=grid;
    // Prefer a validated local fit only if it improves the conservative score.
    // A fit cannot beat the existing score if its tempo bound is lower.
    const tracked=(!lightweight||tempoConfidence>=.45)&&(!best||tempoConfidence>best.confidence)?yield* localGrid(raw,dt,from/rate,period,edge,tempoConfidence):null;
    if(tracked&&(!best||tracked.confidence>best.confidence))best=tracked;
   }
  }
  if(best?.confidence>=.22)return best;
  return estimated?{bpm:estimated.tempoConfidence>=.22?estimated.bpm:null,tempoConfidence:estimated.tempoConfidence,confidence:best?.confidence??0,period:null,phase:null,peaks:0,coherence:best?.coherence??0}:null;
 }
 // Tonal profiles (Krumhansl-Kessler), evaluated in all 24 keys.
 const major=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88];
 const minor=[6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17];
 const mod12=n=>(n%12+12)%12;
 function keyScores(chroma){
  const avg=chroma.reduce((a,b)=>a+b,0)/12;
  const x=chroma.map(v=>v-avg),norm=Math.hypot(...x);
  if(norm<1e-8)return [];
  const all=[];
  for(const [mode,template] of [['major',major],['minor',minor]]){
   const mu=template.reduce((a,b)=>a+b,0)/12,y=template.map(v=>v-mu),den=norm*Math.hypot(...y);
   for(let root=0;root<12;root++)all.push({root,mode,score:x.reduce((sum,v,i)=>sum+v*y[mod12(i-root)],0)/den});
  }
  return all.sort((a,b)=>b.score-a.score);
 }
 function* tonalProfile(buffer,from,to,lightweight=false){
  const rate=buffer.sampleRate,step=Math.max(1,Math.floor(rate/11025)),sr=rate/step,n=4096;
  const data=buffer.getChannelData(0),right=buffer.numberOfChannels>1?buffer.getChannelData(1):null;
  if(to-from<n*step*2)return null;
  const window=Float64Array.from({length:n},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(n-1)));
  const notes=Array.from({length:52},(_,i)=>{const midi=36+i,f=440*2**((midi-69)/12);return {midi,coeff:[-.25,0,.25].map(d=>2*Math.cos(2*Math.PI*f*2**(d/12)/sr))}});
  const frames=[],total=new Float64Array(12);
  const frameCount=lightweight?12:16;
  for(let k=0;k<frameCount;k++){
   const offset=from+Math.floor((to-from-n*step)*k/(frameCount-1)),x=new Float64Array(n);
   // Pick the stronger channel for each tonal frame: a mono sum can
   // cancel out-of-phase musical content in stereo masters.
   let channel=data;
   if(right){let leftPower=0,rightPower=0;for(let i=0;i<n;i+=8){const j=offset+i*step;leftPower+=data[j]**2;rightPower+=right[j]**2}if(rightPower>leftPower)channel=right;}
   let energy=0;
   for(let i=0;i<n;i++){let sum=0;const at=offset+i*step;for(let j=0;j<step;j++)sum+=channel[at+j];const v=sum/step;x[i]=v*window[i];energy+=x[i]*x[i]}
   if(energy/n<1e-7)continue;
   const powers=[];for(const {coeff} of notes){
    let best=0;
    for(const c of coeff){let a=0,b=0;for(let i=0;i<n;i++){const v=x[i]+c*a-b;b=a;a=v}best=Math.max(best,Math.max(0,a*a+b*b-c*a*b))}
    powers.push(Math.sqrt(best));
    yield;
   }
   const top=Math.max(...powers);if(!top)continue;
   const chroma=new Float64Array(12);
   // Keep local spectral peaks; suppress broadband leakage and weak bins.
   for(let i=0;i<powers.length;i++){
    const v=powers[i];if(v<top*.10||v<(powers[i-1]||0)||v<(powers[i+1]||0))continue;
    chroma[notes[i].midi%12]+=Math.sqrt(v/top);
   }
   const sum=chroma.reduce((a,b)=>a+b,0);if(!sum)continue;
   for(let i=0;i<12;i++){chroma[i]/=sum;total[i]+=chroma[i]}
   frames.push(chroma);
  }
  if(frames.length<8)return null;
  const chroma=Array.from(total,v=>v/frames.length),ranked=keyScores(chroma),winner=ranked[0];
  if(!winner)return null;
  const half=Math.floor(frames.length/2),parts=[frames.slice(0,half),frames.slice(half)];
  const agrees=parts.every(part=>{const c=Array.from({length:12},(_,i)=>part.reduce((sum,v)=>sum+v[i],0)/part.length);const top=keyScores(c)[0];return top?.root===winner.root&&top?.mode===winner.mode});
  const gap=winner.score-ranked[1].score,sorted=chroma.slice().sort((a,b)=>b-a);
  const diversity=sorted.filter(v=>v>.055).length,concentration=sorted.slice(0,3).reduce((a,b)=>a+b,0);
  // Heuristic score, not a probability. Require distinct tonal evidence,
  // separation from the runner-up and agreement across independent halves.
  const confidence=clamp(Math.min((winner.score-.35)/.50,gap/.16,(concentration-.25)/.35),0,1);
  const accepted=agrees&&diversity>=3&&winner.score>=.65&&gap>=.10&&confidence>=.60;
  const rejection=accepted?null:!agrees?'unstable':diversity<3?'low-diversity':gap<.10?'ambiguous':'weak';
  return {root:accepted?winner.root:null,mode:accepted?winner.mode:null,candidateRoot:winner.root,candidateMode:winner.mode,rejection,confidence,score:winner.score,margin:gap,stable:agrees,frames:frames.length};
 }
 function harmony(a,b){
  const out=a?.keyTail,incoming=b?.keyHead;
  if(!out||!incoming||!Number.isInteger(out.root)||!Number.isInteger(incoming.root)||out.confidence<.60||incoming.confidence<.60)return 'unknown';
  const d=mod12(incoming.root-out.root);
  if(out.mode===incoming.mode){if(d===0)return 'same';if(d===5||d===7)return 'neighbor'}
  else if((out.mode==='major'&&d===9)||(out.mode==='minor'&&d===3))return 'relative';
  return 'distant';
 }
 // Only remove a contiguous, very quiet file tail, never internal pauses.
 // All channels must remain below -60 dBFS peak. Keep a 150 ms safety pad.
 // Bounded to the final 12 seconds and preserve tracks with no such tail.
 function* tailSilenceSteps(buffer){
  if(!buffer||!Number.isFinite(buffer.sampleRate)||buffer.sampleRate<=0||buffer.numberOfChannels<1||buffer.numberOfChannels>2||buffer.duration<20)return null;
  const rate=buffer.sampleRate,n=buffer.length,step=Math.max(1,Math.floor(rate*.05)),floor=Math.max(0,n-Math.floor(rate*12));
  const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));
  let end=n;
  while(end>floor){
   const start=Math.max(floor,end-step);let quiet=true;
   for(const data of channels){for(let i=start;i<end;i++){if(!Number.isFinite(data[i])||Math.abs(data[i])>.001){quiet=false;break}}if(!quiet)break}
   if(!quiet)break;
   end=start;yield;
  }
  const seconds=(n-end)/rate;
  if(seconds<1)return null;
  const trim=Math.max(0,seconds-.15);
  return {duration:n/rate,seconds:trim,end:n/rate-trim};
 }
 function* moodSignalSteps(buffer){
 const rate=buffer.sampleRate,n=buffer.length,span=Math.min(n,Math.round(rate*.35));
 if(!Number.isFinite(rate)||rate<1000||span<rate*.15)return null;
 const channels=Array.from({length:Math.min(2,buffer.numberOfChannels)},(_,i)=>buffer.getChannelData(i));
 if(!channels.length)return null;
 const alpha=1-Math.exp(-2*Math.PI*180/rate);let sum=0,low=0,count=0,used=0;
 for(const f of [.18,.42,.66,.82]){
  const start=Math.max(0,Math.min(n-span,Math.floor(n*f-span/2)));
  let power=0,bass=0,samples=0;
  for(const data of channels){let lp=0;for(let i=start;i<start+span;i++){const v=data[i];if(!Number.isFinite(v))continue;lp+=alpha*(v-lp);if(i-start<rate*.025)continue;power+=v*v;bass+=lp*lp;samples++}}
  if(samples&&power/samples>1e-5){sum+=power;low+=bass;count+=samples;used++}yield;
 }
 return used>=2&&count&&sum>0?{rmsDb:10*Math.log10(sum/count),bassShare:Math.max(0,Math.min(1,low/sum)),windows:used}:null;
}
 function* profileSteps(buffer,options={}){
  const lightweight=!!options.lightweight;
  if(!buffer||!buffer.length||!buffer.sampleRate)return null;
  const rate=buffer.sampleRate,left=buffer.getChannelData(0),right=buffer.numberOfChannels>1?buffer.getChannelData(1):null;
  const moodSignal=yield* moodSignalSteps(buffer);
  const tailSilence=yield* tailSilenceSteps(buffer);
  const tailEnd=tailSilence?Math.min(left.length,Math.round(tailSilence.end*rate)):left.length;
  const headEnd=Math.min(tailEnd,rate*24),tailStart=Math.max(0,tailEnd-rate*24);
  function stronger(from,to){
   if(!right)return left;
   let a=0,b=0;for(let i=from;i<to;i+=256){a+=left[i]**2;b+=right[i]**2}
   return b>a?right:left;
  }
  const head=yield* beatGrid(stronger(0,headEnd),rate,0,headEnd,'head',lightweight);
  const tail=yield* beatGrid(stronger(tailStart,tailEnd),rate,tailStart,tailEnd,'tail',lightweight);
  const best=[head,tail].filter(Boolean).sort((a,b)=>(b.tempoConfidence??0)-(a.tempoConfidence??0))[0];
  const bpm=best?.bpm??null;
  const keyHead=yield* tonalProfile(buffer,0,headEnd,lightweight);
  const keyTail=yield* tonalProfile(buffer,tailStart,tailEnd,lightweight);
  const key=keyHead&&keyTail&&keyHead.root!==null&&keyHead.root===keyTail.root&&keyHead.mode===keyTail.mode
   ?{root:keyHead.root,mode:keyHead.mode,confidence:Math.min(keyHead.confidence,keyTail.confidence)}:null;
  // A dominant pitch is not a musical key. Retain null when no key is established.
  return {bpm,confidence:best?.confidence??0,tempoConfidence:best?.tempoConfidence??0,pitch:null,head,tail,key,keyHead,keyTail,tailSilence,moodSignal};
 }
 // Only align an unmodified start when both measured beat grids are strong
 // and drift over the fade is small. Never seek past the intro or stretch time.
 function beatPlan(a,b,normalStart,duration){
  const out=a?.tail,incoming=b?.head;
  if(!out?.bpm||!incoming?.bpm||!Number.isFinite(out.phase)||!Number.isFinite(incoming.phase)||!out.period||!incoming.period||out.confidence<.60||incoming.confidence<.60||out.peaks<12||incoming.peaks<12)return null;
  if(!Number.isFinite(normalStart)||!Number.isFinite(duration))return null;
  if((out.gridSpan&&duration>out.gridSpan-.55)||(incoming.gridSpan&&duration>incoming.gridSpan-.55))return null;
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
  let duration=5.5;
  if(a?.bpm&&b?.bpm&&a.tempoConfidence>=.45&&b.tempoConfidence>=.45){
   const ratio=a.bpm/b.bpm,delta=Math.min(Math.abs(1-ratio),Math.abs(1-ratio*2),Math.abs(1-ratio/2));
   duration=delta>.12?3.2:clamp(8*60/a.bpm,3.8,6.2);
  }
  // Only shorten a blend when both boundary keys are supported by evidence.
  return harmony(a,b)==='distant'?Math.min(duration,3.2):duration;
 }
 function drain(iterator){let v;do{v=iterator.next()}while(!v.done);return v.value}
 async function cooperative(iterator,checkpoint){let v;do{v=iterator.next();if(!v.done)await checkpoint()}while(!v.done);return v.value}
 const measure=buffer=>drain(measureSteps(buffer));
 const profile=(buffer,options)=>drain(profileSteps(buffer,options));
 const measureAsync=(buffer,checkpoint)=>cooperative(measureSteps(buffer),checkpoint);
 const profileAsync=(buffer,checkpoint,options)=>cooperative(profileSteps(buffer,options),checkpoint);
 return {measure,profile,measureAsync,profileAsync,transition,beatPlan,beatError,harmony,truePeak,protect,tailSilence:buffer=>drain(tailSilenceSteps(buffer))};
});
