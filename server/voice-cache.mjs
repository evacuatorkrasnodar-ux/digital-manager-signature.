/* Local, fixed-phrase library. Never persist arbitrary private chat text. */
import {readFile,mkdir,writeFile,rename,rm} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {gzipSync,gunzipSync} from 'node:zlib';
import {joinVoiceWav} from './voice-cache-join.mjs';

const manifest=JSON.parse(readFileSync(new URL('./seyveo-voice-school/voice-cache-phrases.json',import.meta.url),'utf8'));
export const APPROVED_SHA=manifest.approvedSha256;
const hash=value=>createHash('sha256').update(value).digest('hex');
export const clipCacheKey=phrase=>Object.hasOwn(manifest.clipRevisions||{},phrase)?phrase+'\n@revision:'+manifest.clipRevisions[phrase]:phrase;
const unit=(n,forms)=>forms[n%100>=11&&n%100<=14?2:n%10===1?0:n%10>=2&&n%10<=4?1:2];
export function clockPhrase(h,m){
 if(!Number.isInteger(h)||h<0||h>23||!Number.isInteger(m)||m<0||m>59)throw RangeError('Invalid time');
 if(m===0)return manifest.hybrid.wholeHours[h];
 return manifest.hybrid.hours[h].slice(0,-1)+' '+manifest.hybrid.minutes[m];
}
export const fixedPhrases=Object.freeze([...Array.from({length:1440},(_,i)=>clockPhrase(Math.floor(i/60),i%60)),...manifest.greetings,...manifest.care,...manifest.reactions,...(manifest.commands||[])]);
const known=new Set(fixedPhrases);
// Compatibility with the existing dial: translate only its exact legacy numeric clock requests.
const numericClock=new Map(Array.from({length:1440},(_,i)=>{
 const h=Math.floor(i/60),m=i%60;
 return ['Сейчас '+h+' '+unit(h,['час','часа','часов'])+' '+m+' '+unit(m,['минута','минуты','минут'])+'.',clockPhrase(h,m)];
}));
export function normalizeClockPhrase(phrase){
 const known=numericClock.get(phrase);if(known)return known;
 // The command engine uses HH:MM; reuse the already recorded clock voice.
 const m=typeof phrase==='string'&&phrase.match(/^Сейчас (\d{1,2}):(\d{2})\.$/u);
 if(m&&Number(m[1])<24&&Number(m[2])<60)return clockPhrase(Number(m[1]),Number(m[2]));
 return phrase;
}
const clockTimes=new Map(Array.from({length:1440},(_,i)=>[clockPhrase(Math.floor(i/60),i%60),[Math.floor(i/60),i%60]]));
export const commandPhrases=Object.freeze([...(manifest.commands||[])]);
export const hybridPhrases=Object.freeze([...new Set([...manifest.hybrid.hours,...manifest.hybrid.minutes.filter(Boolean),...manifest.hybrid.wholeHours,...manifest.hybrid.special,...manifest.greetings,...manifest.care,...manifest.reactions,...commandPhrases])]);
const prepared=new Set(hybridPhrases);
export const demoTimes=Object.freeze([...manifest.hybrid.demoTimes,...manifest.hybrid.demoWhole]);
export const demoPhrases=Object.freeze([...new Set([...manifest.hybrid.demoTimes.flatMap(([h,m])=>[manifest.hybrid.hours[h],manifest.hybrid.minutes[m]]),...manifest.hybrid.demoWhole.map(([h,m])=>clockPhrase(h,m))])]);
export const isFixedVoicePhrase=phrase=>known.has(phrase);
const max=15000000;
function validWav(bytes){return Buffer.isBuffer(bytes)&&bytes.length>=44&&bytes.length<=max&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WAVE'&&bytes.readUInt32LE(4)+8===bytes.length}
export function createFixedVoiceCache({root=join(process.env.LOCALAPPDATA||join(homedir(),'AppData','Local'),'SEYVEO','voice-school')}={}){
 const folder=join(root,'voice-cache',manifest.version+'-'+APPROVED_SHA);
 const reference=join(root,'seyveo-approved-reference.wav');
 const file=phrase=>join(folder,hash(clipCacheKey(phrase))+'.wav.gz');
 async function approved(){
  try{const b=await readFile(reference);return b.length<=3000000&&hash(b)===APPROVED_SHA}catch{return false}
 }
 async function readClip(phrase){
  try{
   const packed=await readFile(file(phrase));
   if(packed.length>max)return null;
   const wav=gunzipSync(packed,{maxOutputLength:max});
   return validWav(wav)?wav:null;
  }catch{return null}
 }
 async function read(phrase){
  if(!known.has(phrase)||!await approved())return null;
  const exact=await readClip(phrase);
  if(exact)return exact;
  const time=clockTimes.get(phrase);
  if(!time)return null;
  const [h,m]=time;
  // An exact hour must never fall back to a zero-minute fragment.
  if(m===0||manifest.hybrid.exactOnly?.includes(phrase))return null;
  const [a,b]=await Promise.all([readClip(manifest.hybrid.hours[h]),readClip(manifest.hybrid.minutes[m])]);
  return a&&b?joinVoiceWav(a,b):null;
 }
 async function store(phrase,wav){
  if(!(known.has(phrase)||prepared.has(phrase))||!validWav(wav)||!await approved())return false;
  const target=file(phrase),tmp=target+'.'+randomUUID()+'.tmp';
  try{
   await mkdir(folder,{recursive:true});
   await writeFile(tmp,gzipSync(wav,{level:6}),{flag:'wx'});
   await rename(tmp,target);
   return true;
  }catch{return false}finally{await rm(tmp,{force:true}).catch(()=>{})}
 }
 // Explicit allowlisted batch preparation; exact clips only, never arbitrary chat.
 async function readPreparedClip(phrase){return prepared.has(phrase)&&await approved()?readClip(phrase):null;}
 return {read,store,approved,readPreparedClip};
}
