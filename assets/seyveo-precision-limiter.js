/* SEYVEO Precision Limiter V499 — stereo-linked sample-peak limiter.
 * Lookahead: 5 ms, ceiling: -1 dBFS, release: 120 ms by default.
 * No true-peak claim. No automatic make-up gain. Fixed latency.
 * AudioWorklet processor; no allocations in the per-sample loop.
 */
class SeyveoPrecisionLimiter extends AudioWorkletProcessor {
 static get parameterDescriptors(){return [{name:'enabled',defaultValue:1,minValue:0,maxValue:1,automationRate:'k-rate'}]}
 constructor(options={}) {
  super();
  const o=options.processorOptions||{};
  const bounded=(x,lo,hi,fallback)=>Number.isFinite(x)?Math.max(lo,Math.min(hi,x)):fallback;
  this.delay=Math.max(1,Math.round(sampleRate*bounded(o.lookaheadMs,2,20,5)/1000));
  this.ceiling=10**(bounded(o.ceilingDb,-12,-.1,-1)/20);
  this.release=Math.exp(-1/(sampleRate*bounded(o.releaseMs,30,1000,120)/1000));
  const size=this.delay+1;
  this.left=new Float64Array(size);this.right=new Float64Array(size);
  this.gains=new Float64Array(size);this.gains.fill(1);
  this.sum=size;this.envelope=1;this.pos=0;this.frame=0;
  this.indices=new Float64Array(size+1);this.peaks=new Float64Array(size+1);
  this.head=0;this.tail=0;this.capacity=size+1;
 }
 process(inputs,outputs,parameters={}) {
  const enabled=(parameters.enabled?.[0]??1)>=.5;
  const input=inputs[0]||[],output=outputs[0]||[];
  if(!output.length)return true;
  const l=input[0],r=input[1]||l,ol=output[0],or=output[1];
  const size=this.left.length,cap=this.capacity;
  let pos=this.pos,frame=this.frame,head=this.head,tail=this.tail,sum=this.sum,env=this.envelope;
  for(let i=0;i<ol.length;i++,frame++){
   const a=Number.isFinite(l?.[i])?l[i]:0,b=Number.isFinite(r?.[i])?r[i]:0;
   const peak=Math.max(Math.abs(a),Math.abs(b));
   while(head!==tail&&this.indices[head]<frame-this.delay)head=(head+1)%cap;
   while(head!==tail){const prev=(tail+cap-1)%cap;if(this.peaks[prev]>peak)break;tail=prev;}
   this.indices[tail]=frame;this.peaks[tail]=peak;tail=(tail+1)%cap;
   const target=enabled?Math.min(1,this.ceiling/Math.max(this.peaks[head],1e-30)):1;
   env=target<env?target:target+(env-target)*this.release;
   sum+=env-this.gains[pos];this.gains[pos]=env;
   this.left[pos]=a;this.right[pos]=b;
   const read=(pos+1)%size,dl=this.left[read],dr=this.right[read];
   // Common safety gain protects stereo image and the exact delayed sample.
   const g=enabled?Math.max(0,Math.min(1,sum/size,this.ceiling/Math.max(Math.abs(dl),Math.abs(dr),1e-30))):1;
   ol[i]=dl*g;if(or)or[i]=dr*g;
   pos=read;
  }
  for(let ch=2;ch<output.length;ch++)output[ch].fill(0);
  this.pos=pos;this.frame=frame;this.head=head;this.tail=tail;this.sum=sum;this.envelope=env;
  return true;
 }
}
registerProcessor('seyveo-precision-limiter',SeyveoPrecisionLimiter);
