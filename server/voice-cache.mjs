/* Local, fixed-phrase library. Never persist arbitrary private chat text. */
import {readFile,mkdir,writeFile,rename,rm} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';

const manifest=JSON.parse(readFileSync(new URL('./seyveo-voice-school/voice-cache-phrases.json',import.meta.url),'utf8'));
export const APPROVED_SHA=manifest.approvedSha256;
const hash=value=>createHash('sha256').update(value).digest('hex');
const unit=(n,forms)=>forms[n%100>=11&&n%100<=14?2:n%10===1?0:n%10>=2&&n%10<=4?1:2];
export function clockPhrase(h,m){
 if(!Number.isInteger(h)||h<0||h>23||!Number.isInteger(m)||m<0||m>59)throw RangeError('Invalid time');
 return 'Сейчас '+h+' '+unit(h,['час','часа','часов'])+' '+m+' '+unit(m,['минута','минуты','минут'])+'.';
}
export const fixedPhrases=Object.freeze([...Array.from({length:1440},(_,i)=>clockPhrase(Math.floor(i/60),i%60)),...manifest.greetings,...manifest.care,...manifest.reactions]);
const known=new Set(fixedPhrases);
export const isFixedVoicePhrase=phrase=>known.has(phrase);
const max=15000000;
function validWav(bytes){return Buffer.isBuffer(bytes)&&bytes.length>=44&&bytes.length<=max&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WAVE'&&bytes.readUInt32LE(4)+8===bytes.length}
export function createFixedVoiceCache({root=join(process.env.LOCALAPPDATA||join(homedir(),'AppData','Local'),'SEYVEO','voice-school')}={}){
 const folder=join(root,'voice-cache',manifest.version+'-'+APPROVED_SHA);
 const reference=join(root,'seyveo-approved-reference.wav');
 const file=phrase=>join(folder,hash(phrase)+'.wav.gz');
 async function approved(){
  try{const b=await readFile(reference);return b.length<=3000000&&hash(b)===APPROVED_SHA}catch{return false}
 }
 async function read(phrase){
  if(!known.has(phrase)||!await approved())return null;
  try{
   const packed=await readFile(file(phrase));
   if(packed.length>max)return null;
   const wav=gunzipSync(packed,{maxOutputLength:max});
   return validWav(wav)?wav:null;
  }catch{return null}
 }
 async function store(phrase,wav){
  if(!known.has(phrase)||!validWav(wav)||!await approved())return false;
  const target=file(phrase),tmp=target+'.'+randomUUID()+'.tmp';
  try{
   await mkdir(folder,{recursive:true});
   await writeFile(tmp,gzipSync(wav,{level:6}),{flag:'wx'});
   await rename(tmp,target);
   return true;
  }catch{return false}finally{await rm(tmp,{force:true}).catch(()=>{})}
 }
 return {read,store,approved};
}
