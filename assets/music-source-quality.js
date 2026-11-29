/* SEYVA MUSIC · factual source parameters (not a certificate / output-chain test).
 * Inspect at most 128 KiB of the user-picked FILE, never sample output, upload
 * or reconstruct sound. A false negative is preferable to a false Hi-Res claim.
 * Recognizes FLAC STREAMINFO, uncompressed integer PCM WAV, and MP3 frame
 * sample rate / bitrate (first frame; may vary with VBR).
 */
(function(host,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(host)host.SEYVA_MUSIC_SOURCE_QUALITY=Object.freeze(api);
})(typeof window!=='undefined'?window:null,function(){
 'use strict';
 const LIMIT=128*1024;
 const text=(b,pos,length)=>String.fromCharCode(...b.subarray(pos,pos+length));
 const u16=(b,p)=>b[p]|b[p+1]<<8;
 const u32=(b,p)=>(b[p]|b[p+1]<<8|b[p+2]<<16|(b[p+3]<<24))>>>0;
 const result=(format,bits,sampleRate,channels,containerBits=bits)=>{
  if(!Number.isInteger(bits)||!Number.isInteger(sampleRate)||!Number.isInteger(channels)
   ||bits<8||bits>32||sampleRate<8000||sampleRate>384000||channels<1||channels>8)return null;
  const hiRes=bits>=24&&sampleRate>=96000;
  return Object.freeze({format,bits,containerBits,sampleRate,channels,hiRes,lossless:true,
   detail:bits+'-bit / '+(sampleRate/1000).toLocaleString('en-US',{maximumFractionDigits:2})+' kHz'});
 };
 function flac(b,size){
  if(b.length<42||text(b,0,4)!=='fLaC'||(b[4]&127)!==0)return null;
  const length=(b[5]<<16)|(b[6]<<8)|b[7];
  if(length!==34||size<=42||b.length<42)return null;
  const offset=8;
  const sampleRate=b[offset+10]<<12|b[offset+11]<<4|b[offset+12]>>4;
  const channels=((b[offset+12]&14)>>1)+1;
  const bits=(((b[offset+12]&1)<<4)|(b[offset+13]>>4))+1;
  // STREAMINFO total samples must be nonzero for a conservative claim.
  const sampleCount=((b[offset+13]&15)*0x100000000)+u32be(b,offset+14);
  if(sampleCount<=0)return null;
  return result('FLAC',bits,sampleRate,channels);
 }
 function u32be(b,p){return (b[p]*16777216)+(b[p+1]<<16)+(b[p+2]<<8)+b[p+3]}
 function wav(b,size){
  if(b.length<44||text(b,0,4)!=='RIFF'||text(b,8,4)!=='WAVE')return null;
  if(u32(b,4)+8>size||u32(b,4)<36)return null;
  let pos=12,fmt=null,hasData=false;
  // WAV may contain non-audio chunks before fmt/data. No unbounded reads.
  while(pos+8<=b.length){
   const id=text(b,pos,4),length=u32(b,pos+4),start=pos+8;
   if(length>size-start)break;
   if(id==='fmt '&&length>=16&&start+length<=b.length){
    const kind=u16(b,start),channels=u16(b,start+2),sampleRate=u32(b,start+4);
    const byteRate=u32(b,start+8),blockAlign=u16(b,start+12),bits=u16(b,start+14);
    // Extensible WAV: validate the entire PCM GUID, not just its first word.
    let validBits=bits;
    if(kind===65534){
     const pcm=[1,0,0,0,0,0,16,0,128,0,0,170,0,56,155,113];
     if(length<40||u16(b,start+16)<22||!pcm.every((v,i)=>b[start+24+i]===v))return null;
     validBits=u16(b,start+18);
    }else if(kind!==1)return null;
    if(!validBits||validBits>bits||bits%8||!blockAlign||byteRate!==sampleRate*blockAlign
     ||blockAlign!==channels*(bits/8))return null;
    fmt=result('WAV',validBits,sampleRate,channels,bits);
   }
   if(id==='data'&&length>0){
    hasData=true;
    // Reject declared data outside physical file, even on a truncated upload.
    if(start+length>size)return null;
   }
   const step=8+length+(length&1);
   if(step<=8&&length===0){pos+=8;continue;}
   if(pos+step<=pos)break;
   pos+=step;
   if(fmt&&hasData)break;
  }
  return fmt&&hasData?fmt:null;
 }

 function mp3(b,size){
  if(b.length<200)return null;
  let offset=0;
  // Skip a genuine ID3v2 tag only if all four length bytes are sync-safe.
  if(text(b,0,3)==='ID3'){
   if(b.length<10||b[6]>127||b[7]>127||b[8]>127||b[9]>127)return null;
   const tagSize=(b[6]<<21)|(b[7]<<14)|(b[8]<<7)|b[9];
   offset=10+tagSize+((b[5]&16)?10:0);
   if(offset+8>=b.length||offset>=size)return null;
  }
  const versionRates={3:[44100,48000,32000],2:[22050,24000,16000],0:[11025,12000,8000]};
  const mpeg1Rates=[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320,0];
  const mpeg2Rates=[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160,0];
  function frame(p){
   if(p+4>b.length||b[p]!==255||(b[p+1]&0xe0)!==0xe0)return null;
   const version=(b[p+1]>>3)&3,layer=(b[p+1]>>1)&3;
   if(version===1||layer!==1)return null; // MPEG Layer III only.
   const ix=(b[p+2]>>4)&15,rateIndex=(b[p+2]>>2)&3;
   if(!ix||ix===15||rateIndex===3)return null;
   const rate=versionRates[version][rateIndex];
   const bitrate=(version===3?mpeg1Rates:mpeg2Rates)[ix];
   const frameSize=Math.floor((version===3?144000:72000)*bitrate/rate)+((b[p+2]>>1)&1);
   if(!rate||frameSize<24||p+frameSize>size)return null;
   return {version,rate,bitrate,frameSize,channels:((b[p+3]>>6)&3)===3?1:2};
  }
  // Require consecutive plausible frames to avoid claiming random bytes are MP3.
  for(let p=offset;p+8<b.length&&p<offset+32768;p++){
   const first=frame(p);
   if(!first||p+first.frameSize+4>b.length)continue;
   const second=frame(p+first.frameSize);
   if(!second||first.rate!==second.rate||first.version!==second.version)continue;
   const kHz=(first.rate/1000).toLocaleString('en-US',{maximumFractionDigits:2});
   return Object.freeze({
    format:'MP3',bits:null,sampleRate:first.rate,channels:first.channels,
    bitrateKbps:first.bitrate,bitrateScope:'first-frame',hiRes:false,lossless:false,
    detail:first.bitrate+' kbps (first frame) / '+kHz+' kHz'
   });
  }
  return null;
 }
 function aiff(b,size){
  if(b.length<54||text(b,0,4)!=='FORM'||text(b,8,4)!=='AIFF')return null;
  const limit=u32be(b,4)+8;if(limit>size||limit<54)return null;
  let pos=12,fmt=null,hasData=false;
  while(pos+8<=b.length&&pos+8<=limit){
   const id=text(b,pos,4),length=u32be(b,pos+4),start=pos+8;
   if(start+length>limit)return null;
   if(id==='COMM'&&length>=18&&start+18<=b.length){
    const channels=b[start]*256+b[start+1],frames=u32be(b,start+2),bits=b[start+6]*256+b[start+7];
    const exp=b[start+8]*256+b[start+9],hi=u32be(b,start+10),lo=u32be(b,start+14);
    if(!frames||exp&32768||!(hi&0x80000000)||exp===32767)return null;
    const rate=(hi/2147483648+lo/9223372036854775808)*2**(exp-16383);
    if(!Number.isFinite(rate)||Math.abs(rate-Math.round(rate))>.0001)return null;
    fmt=result('AIFF',bits,Math.round(rate),channels);
   }
   if(id==='SSND'&&length>8&&start+8<=b.length){
    const skip=u32be(b,start);hasData=skip<length-8;
   }
   if(fmt&&hasData)return fmt;
   pos=start+length+(length&1);
  }
  return null;
 }
 async function detect(file){
  if(!file||typeof file.slice!=='function'||!Number.isSafeInteger(file.size)||file.size<44)return null;
  try{
   const read=async(start,end)=>{
    const part=file.slice(start,end);
    const bytes=typeof part.arrayBuffer==='function'?await part.arrayBuffer():await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=no;reader.readAsArrayBuffer(part)});
    return new Uint8Array(bytes);
   };
   // Large embedded album art can make ID3 tags exceed the initial window.
   // Seek directly to the audio, without reading the whole tag or file.
   const head=await read(0,Math.min(10,file.size));
   let start=0;
   if(text(head,0,3)==='ID3'){
    if(head.length<10||head[3]<2||head[3]>4||head.slice(6,10).some(v=>v>127))return null;
    start=10+((head[6]<<21)|(head[7]<<14)|(head[8]<<7)|head[9])+((head[3]===4&&(head[5]&16))?10:0);
    if(start+44>file.size)return null;
   }
   const b=await read(start,Math.min(start+LIMIT-10,file.size)),size=file.size-start;
   if(text(b,0,4)==='fLaC')return flac(b,size);
   if(text(b,0,4)==='RIFF')return wav(b,size);
   if(text(b,0,4)==='FORM')return aiff(b,size);
   return mp3(b,size);
  }catch{}
  return null;
 }
 return {detect};
});
