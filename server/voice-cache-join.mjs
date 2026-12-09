/* PCM16 speech joins; no voice generation or external dependencies. */
const MAX=15000000;
function decode(wav){
 if(!Buffer.isBuffer(wav)||wav.length<44||wav.length>MAX||wav.toString('ascii',0,4)!=='RIFF'||wav.toString('ascii',8,12)!=='WAVE'||wav.readUInt32LE(4)+8!==wav.length)throw Error('Invalid WAV');
 let format=null,pcm=null;
 for(let pos=12;pos+8<=wav.length;){
  const tag=wav.toString('ascii',pos,pos+4),size=wav.readUInt32LE(pos+4),start=pos+8;
  if(start+size>wav.length)throw Error('Invalid chunk');
  if(tag==='fmt '&&size>=16)format={type:wav.readUInt16LE(start),channels:wav.readUInt16LE(start+2),rate:wav.readUInt32LE(start+4),bits:wav.readUInt16LE(start+14)};
  if(tag==='data')pcm=wav.subarray(start,start+size);
  pos=start+size+(size%2);
 }
 if(!format||format.type!==1||format.channels!==1||format.bits!==16||format.rate<8000||format.rate>96000||!pcm||!pcm.length||pcm.length%2)throw Error('Unsupported voice WAV');
 const samples=new Float32Array(pcm.length/2);
 for(let i=0;i<samples.length;i++)samples[i]=pcm.readInt16LE(i*2)/32768;
 return {samples,rate:format.rate};
}
function prepare(samples,rate){
 const win=Math.max(1,Math.round(rate*.01));
 let peak=0;for(const x of samples)peak=Math.max(peak,Math.abs(x));
 if(peak<.0005)throw Error('Silent audio');
 // Detect edges by short-window RMS; keep breathing/consonants with a conservative threshold and padding.
 const threshold=Math.max(.001,peak*.012);let first=-1,last=-1;
 for(let i=0;i<samples.length;i+=win){
  let sum=0,end=Math.min(samples.length,i+win);
  for(let j=i;j<end;j++)sum+=samples[j]*samples[j];
  if(Math.sqrt(sum/(end-i))>=threshold){if(first<0)first=i;last=end}
 }
 if(first<0)throw Error('Silent audio');
 const pad=Math.round(rate*.045),a=Math.max(0,first-pad),b=Math.min(samples.length,last+pad),out=samples.slice(a,b);
 let energy=0,active=0,p=0;for(const v of out){p=Math.max(p,Math.abs(v));if(Math.abs(v)>threshold){energy+=v*v;active++}}
 const rms=Math.sqrt(energy/Math.max(1,active)),gain=Math.min(1.6,.89/Math.max(p,.001),.13/Math.max(rms,.001));
 const fade=Math.min(Math.round(rate*.012),Math.floor(out.length/2));
 for(let i=0;i<out.length;i++){const envelope=fade?Math.min(1,i/fade,(out.length-1-i)/fade):1;out[i]*=gain*envelope}
 return out;
}
export function joinVoiceWav(left,right){
 try{
  const a=decode(left),b=decode(right);
  if(a.rate!==b.rate)return null;
  const x=prepare(a.samples,a.rate),y=prepare(b.samples,b.rate),gap=Math.round(a.rate*.045);
  const count=x.length+gap+y.length;
  if(count*2+44>MAX)return null;
  const out=Buffer.alloc(44+count*2);
  out.write('RIFF',0);out.writeUInt32LE(out.length-8,4);out.write('WAVEfmt ',8);out.writeUInt32LE(16,16);out.writeUInt16LE(1,20);out.writeUInt16LE(1,22);out.writeUInt32LE(a.rate,24);out.writeUInt32LE(a.rate*2,28);out.writeUInt16LE(2,32);out.writeUInt16LE(16,34);out.write('data',36);out.writeUInt32LE(count*2,40);
  for(let i=0;i<x.length;i++)out.writeInt16LE(Math.round(Math.max(-1,Math.min(.999969,x[i]))*32768),44+i*2);
  for(let i=0;i<y.length;i++)out.writeInt16LE(Math.round(Math.max(-1,Math.min(.999969,y[i]))*32768),44+(x.length+gap+i)*2);
  return out;
 }catch{return null}
}
