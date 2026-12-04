/* SEYVEO studio meter. ITU-R BS.1770-5 Annexes 1/2.
 * Read-only stereo input/output taps; no audible output.
 * M = 400 ms, S = 3 s. TP is an oversampled estimate, not a limiter.
 */
function kCoefficients(fs){
 const K=Math.tan(Math.PI*1681.974450955533/fs),Q=.7071752369554196,Vh=10**(3.999843853973347/20),Vb=Vh**.4996667741545416,D=1+K/Q+K*K;
 const H=Math.tan(Math.PI*38.13547087602444/fs),R=.5003270373238773,E=1+H/R+H*H;
 return [[(Vh+Vb*K/Q+K*K)/D,2*(K*K-Vh)/D,(Vh-Vb*K/Q+K*K)/D,2*(K*K-1)/D,(1-K/Q+K*K)/D],[1,-2,1,2*(H*H-1)/E,(1-H/R+H*H)/E]];
}
class Biquad{
 constructor(c){this.c=c;this.z1=0;this.z2=0}
 run(x){const c=this.c,y=c[0]*x+this.z1;this.z1=c[1]*x-c[3]*y+this.z2;this.z2=c[2]*x-c[4]*y;return y}
}
function truePeakPhases(fs){
 if(fs>=48000){
  const first=[[.001708984375,.010986328125,-.0196533203125,.033203125,-.0594482421875,.1373291015625],[-.0291748046875,.029296875,-.0517578125,.089111328125,-.16650390625,.465087890625],[-.0189208984375,.0330810546875,-.0582275390625,.1015625,-.2003173828125,.77978515625],[-.00830078125,.014892578125,-.026611328125,.047607421875,-.102294921875,.97216796875]];
  return first.map((a,i)=>Float64Array.from(a.concat(first[3-i].slice().reverse())));
 }
 // >=192 kHz intermediate sampling at 44.1 kHz and other lower rates.
 const n=24,factor=Math.max(4,Math.ceil(192000/fs));
 return Array.from({length:factor},(_,p)=>{const a=new Float64Array(n);let sum=0;for(let j=0;j<n;j++){const x=j-(n-1)/2-p/factor;const sinc=Math.abs(x)<1e-10?1:Math.sin(Math.PI*x)/(Math.PI*x);const win=.42-.5*Math.cos(2*Math.PI*j/(n-1))+.08*Math.cos(4*Math.PI*j/(n-1));a[j]=sinc*win;sum+=a[j]}for(let j=0;j<n;j++)a[j]/=sum;return a});
}
const loud=e=>e>0?-0.691+10*Math.log10(e):null;
class StudioMeter extends AudioWorkletProcessor{
 constructor(){super();this.active=false;this.coeffs=kCoefficients(sampleRate);this.phases=truePeakPhases(sampleRate);this.step=Math.max(1,Math.round(sampleRate*.1));this.reset();this.port.onmessage=e=>{const m=e.data;if(m?.type==='state'){this.active=!!m.active;this.reset();this.generation=m.generation}}}
 reset(){this.filters=Array.from({length:4},()=>this.coeffs.map(c=>new Biquad(c)));this.hist=Array.from({length:2},()=>new Float64Array(this.phases[0].length*2));this.pos=0;this.ringIn=new Float64Array(30);this.ringOut=new Float64Array(30);this.ringPeak=new Float64Array(10);this.blocks=0;this.count=0;this.sumIn=0;this.sumOut=0;this.peak=0}
 process(inputs,outputs){
  if(!this.active)return true;
  const a=inputs[0],b=inputs[1];if(!a?.length||!b?.length)return true;
  const n=b[0].length,N=this.phases[0].length;
  for(let i=0;i<n;i++){
   for(let c=0;c<2;c++){
    const u=(a[c]||a[0])[i]||0,v=(b[c]||b[0])[i]||0,fi=this.filters[c],fo=this.filters[c+2],x=fi[1].run(fi[0].run(u)),y=fo[1].run(fo[0].run(v));
    this.sumIn+=x*x;this.sumOut+=y*y;
    const h=this.hist[c];h[this.pos]=h[this.pos+N]=v;this.peak=Math.max(this.peak,Math.abs(v));
    for(let p=0;p<this.phases.length;p++){const k=this.phases[p];let y=0;for(let j=0;j<N;j++)y+=k[j]*h[this.pos+j];this.peak=Math.max(this.peak,Math.abs(y))}
   }
   this.pos=(this.pos+N-1)%N;this.count++;
   if(this.count>=this.step){
    const j=this.blocks%30;this.ringIn[j]=this.sumIn/this.count;this.ringOut[j]=this.sumOut/this.count;this.ringPeak[this.blocks%10]=this.peak;this.blocks++;
    let m=null,si=null,so=null;if(this.blocks>=4){let e=0;for(let k=1;k<=4;k++)e+=this.ringOut[(this.blocks-k)%30];m=loud(e/4)}
    if(this.blocks>=30){let a=0,b=0;for(let k=0;k<30;k++){a+=this.ringIn[k];b+=this.ringOut[k]}si=loud(a/30);so=loud(b/30)}
    const peak=Math.max(...this.ringPeak);
    this.port.postMessage({generation:this.generation,m,si,so,tp:peak>0?20*Math.log10(peak):null});
    this.count=this.sumIn=this.sumOut=this.peak=0;
   }
  }
  return true;
 }
}
registerProcessor('seyveo-studio-meter-v1',StudioMeter);
