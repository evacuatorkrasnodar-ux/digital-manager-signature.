/* SEYVEO Artist Studio — isolated, private server prototype.
 * The caller supplies principals from trusted authentication middleware.
 * Artists cannot grant themselves rights, publish or access another tenant.
 */
import { randomUUID,createHash } from 'node:crypto';
import { mkdirSync,writeFileSync,readFileSync,renameSync,unlinkSync } from 'node:fs';
import { join,resolve,dirname } from 'node:path';

const copy=x=>structuredClone(x);
const err=(code,message)=>{const e=new Error(message);e.code=code;throw e;};
const string=(v,n,max=160)=>{if(typeof v!=='string'||!v.trim()||v.trim().length>max)err('INVALID',n);return v.trim()};
const id=(v,n)=>{const s=string(v,n,120);if(!/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(s))err('INVALID',n);return s};
const unique=x=>[...new Set(x)];
const empty=()=>({version:1,artists:[],releases:[]});
const MAX_AUDIO=128*1024*1024,MAX_PDF=10*1024*1024;
const sha=b=>createHash('sha256').update(b).digest('hex');
const nowMs=clock=>{const n=clock();if(!Number.isSafeInteger(n)||n<0)err('INVALID','Invalid server time');return n};
const requireRole=(p,role)=>{if(!p||p.verified!==true||p.role!==role)err('DENIED','Authenticated '+role+' required');return id(p.accountId,'account id')};
const publicRelease=r=>({id:r.id,title:r.title,displayArtist:r.displayArtist,status:r.status,updatedMs:r.updatedMs,notes:r.notes,
 evidenceAttached:!!r.evidence,rightsDeclared:!!r.declaredMs,tracks:r.tracks.map(t=>({id:t.id,title:t.title,isrc:t.isrc,uploaded:!!t.audio,durationMs:t.audio?.durationMs??null,bytes:t.audio?.bytes??null}))});

/** PCM WAV validation for the first upload path; no trust in filename/MIME. */
export function inspectWav(buffer){
 if(!Buffer.isBuffer(buffer)||buffer.length<44||buffer.length>MAX_AUDIO||buffer.subarray(0,4).toString()!=='RIFF'||buffer.subarray(8,12).toString()!=='WAVE'||buffer.readUInt32LE(4)!==buffer.length-8)err('INVALID_AUDIO','Expected valid PCM WAV (max 128 MiB)');
 let fmt=null,data=null,offset=12;
 while(offset+8<=buffer.length){
  const type=buffer.subarray(offset,offset+4).toString(),length=buffer.readUInt32LE(offset+4),start=offset+8,end=start+length;
  if(end>buffer.length||end+(length&1)>buffer.length)err('INVALID_AUDIO','Truncated WAV chunk');
  if(type==='fmt '){
   if(fmt||length<16)err('INVALID_AUDIO','Invalid format chunk');
   fmt={format:buffer.readUInt16LE(start),channels:buffer.readUInt16LE(start+2),rate:buffer.readUInt32LE(start+4),bytesPerSecond:buffer.readUInt32LE(start+8),align:buffer.readUInt16LE(start+12),bits:buffer.readUInt16LE(start+14)};
  }
  if(type==='data'){if(data!==null)err('INVALID_AUDIO','Multiple audio data chunks');data=length}
  offset=end+(length&1);
 }
 if(offset!==buffer.length||!fmt||data===null||fmt.format!==1||![1,2].includes(fmt.channels)||![16,24,32].includes(fmt.bits)||fmt.rate<8000||fmt.rate>192000||fmt.align!==fmt.channels*fmt.bits/8||fmt.bytesPerSecond!==fmt.rate*fmt.align||!data||data%fmt.align)err('INVALID_AUDIO','Unsupported or malformed PCM format');
 const durationMs=Math.round(data/fmt.bytesPerSecond*1000);
 if(!durationMs||durationMs>24*60*60*1000)err('INVALID_AUDIO','Invalid duration');
 return {durationMs,sampleRate:fmt.rate,bitDepth:fmt.bits,channels:fmt.channels};
}

export class ArtistStudio{
 #state;#catalog;#vault;#clock;#makeId;#persist;
 constructor({catalog,vault,clock=Date.now,makeId=randomUUID,persist=null,snapshot=null}={}){
  if(!catalog?.importBatch||!catalog?.report||!vault)err('INVALID','Private catalog and file vault required');
  this.#catalog=catalog;this.#vault=resolve(vault);this.#clock=clock;this.#makeId=makeId;this.#persist=persist;
  this.#state=copy(snapshot??empty());if(this.#state.version!==1||!Array.isArray(this.#state.artists)||!Array.isArray(this.#state.releases))err('INVALID','Invalid studio snapshot');
  mkdirSync(this.#vault,{recursive:true,mode:0o700});
 }
 #change(fn){const next=copy(this.#state),result=fn(next);if(this.#persist)this.#persist(copy(next));this.#state=next;return copy(result)}
 #artist(p){const accountId=requireRole(p,'artist'),a=this.#state.artists.find(x=>x.accountId===accountId);if(!a)err('DENIED','Artist account not registered');return a}
 #own(p,releaseId){const a=this.#artist(p),r=this.#state.releases.find(x=>x.id===releaseId&&x.artistId===a.id);if(!r)err('NOT_FOUND','Release not found');return r}
 #review(p,releaseId){requireRole(p,'reviewer');const r=this.#state.releases.find(x=>x.id===releaseId);if(!r)err('NOT_FOUND','Release not found');return r}
 #editable(r){if(!['draft','changes_requested'].includes(r.status))err('CONFLICT','Submitted releases are locked')}
 #newId(prefix){return id(prefix+':'+this.#makeId(),prefix+' id')}
 #file(bytes,extension,meta){
  const ref=this.#newId('asset'),name=ref.replace(/:/g,'-')+'.'+extension,path=join(this.#vault,name);
  writeFileSync(path,bytes,{mode:0o600,flag:'wx'});
  return {ref,name,bytes:bytes.length,sha256:sha(bytes),...meta};
 }
 #remove(file){if(!file)return;try{unlinkSync(join(this.#vault,file.name))}catch(e){if(e.code!=='ENOENT')throw e}}
 registerArtist(reviewer,{accountId,displayName,payeeRefs=[]}){
  requireRole(reviewer,'reviewer');if(!Array.isArray(payeeRefs)||payeeRefs.length>32)err('INVALID','Invalid payee scope');
  const a={id:this.#newId('artist'),accountId:id(accountId,'account id'),displayName:string(displayName,'artist name'),payeeRefs:unique(payeeRefs.map(p=>id(p,'payee reference')))};
  return this.#change(s=>{if(s.artists.some(x=>x.accountId===a.accountId||x.id===a.id))err('CONFLICT','Artist account already registered');
   if(a.payeeRefs.some(p=>s.artists.some(x=>x.payeeRefs.includes(p))))err('CONFLICT','Payee already assigned to another account');
   s.artists.push(a);return {id:a.id,displayName:a.displayName}});
 }
 createRelease(p,{title,displayArtist}){
  const a=this.#artist(p),r={id:this.#newId('release'),artistId:a.id,title:string(title,'release title'),displayArtist:string(displayArtist||a.displayName,'display artist'),status:'draft',updatedMs:nowMs(this.#clock),tracks:[],evidence:null,declaredMs:null,notes:null,reviewer:null};
  return this.#change(s=>{if(s.releases.some(x=>x.id===r.id))err('CONFLICT','Duplicate release id');s.releases.push(r);return publicRelease(r)});
 }
 addTrack(p,releaseId,{title,isrc=null}){
  const r=this.#own(p,releaseId);this.#editable(r);
  const code=isrc==null||isrc===''?null:String(isrc).toUpperCase().replace(/-/g,'');
  if(code&&!/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(code))err('INVALID','Invalid ISRC');
  if(r.tracks.length>=30)err('INVALID','Release track limit');
  const t={id:this.#newId('track'),title:string(title,'track title'),isrc:code,audio:null};
  return this.#change(s=>{const next=s.releases.find(x=>x.id===r.id);if(next.tracks.some(x=>x.id===t.id||(code&&x.isrc===code)))err('CONFLICT','Duplicate track');next.tracks.push(t);next.updatedMs=nowMs(this.#clock);return publicRelease(next)});
 }
 uploadAudio(p,releaseId,trackId,buffer){
  const r=this.#own(p,releaseId);this.#editable(r);const track=r.tracks.find(t=>t.id===trackId);if(!track)err('NOT_FOUND','Track not found');
  const media=inspectWav(buffer),file=this.#file(buffer,'wav',media),prior=track.audio;
  let result;
  try{result=this.#change(s=>{const next=s.releases.find(x=>x.id===r.id);next.tracks.find(t=>t.id===trackId).audio=file;next.updatedMs=nowMs(this.#clock);return publicRelease(next)})}
  catch(e){this.#remove(file);throw e}
  // Old assets are private; a rare cleanup failure leaves them quarantined.
  if(prior)try{this.#remove(prior)}catch{}
  return result;
 }
 uploadEvidence(p,releaseId,buffer){
  const r=this.#own(p,releaseId);this.#editable(r);
  if(!Buffer.isBuffer(buffer)||buffer.length<8||buffer.length>MAX_PDF||buffer.subarray(0,5).toString()!=='%PDF-')err('INVALID_DOCUMENT','PDF evidence required (max 10 MiB)');
  // Quarantine only: never render, execute or publish an uploaded PDF.
  const file=this.#file(buffer,'pdf',{quarantined:true}),prior=r.evidence;
  let result;
  try{result=this.#change(s=>{const next=s.releases.find(x=>x.id===r.id);next.evidence=file;next.updatedMs=nowMs(this.#clock);return publicRelease(next)})}
  catch(e){this.#remove(file);throw e}
  if(prior)try{this.#remove(prior)}catch{}
  return result;
 }
 submit(p,releaseId,{rightsDeclared}={}){
  const r=this.#own(p,releaseId);this.#editable(r);
  if(rightsDeclared!==true||!r.evidence||!r.tracks.length||r.tracks.some(t=>!t.audio))err('INVALID','Complete audio, rights declaration and evidence required');
  return this.#change(s=>{const x=s.releases.find(v=>v.id===r.id);x.status='submitted';x.declaredMs=nowMs(this.#clock);x.updatedMs=x.declaredMs;x.notes=null;return publicRelease(x)});
 }
 requestChanges(reviewer,releaseId,notes){
  const r=this.#review(reviewer,releaseId);if(r.status!=='submitted')err('CONFLICT','Release is not in review');
  return this.#change(s=>{const x=s.releases.find(v=>v.id===r.id);x.status='changes_requested';x.notes=string(notes,'review notes',1000);x.declaredMs=null;x.updatedMs=nowMs(this.#clock);return publicRelease(x)});
 }
 // Admin review and grant verification are deliberately distinct operations.
 approve(reviewer,releaseId,{evidenceReviewed,agreementRefs}={}){
  const r=this.#review(reviewer,releaseId);if(r.status!=='submitted')err('CONFLICT','Release is not in review');
  if(evidenceReviewed!==true||!Array.isArray(agreementRefs)||!agreementRefs.length||agreementRefs.length>100)err('INVALID','Verified agreements required');
  const refs=unique(agreementRefs.map(a=>id(a,'agreement reference')));
  return this.#change(s=>{const x=s.releases.find(v=>v.id===r.id);x.status='approved';x.reviewer=reviewer.accountId;x.agreementRefs=refs;x.updatedMs=nowMs(this.#clock);return publicRelease(x)});
 }
 exportToCatalogue(reviewer,releaseId,verifiedGrants){
  const r=this.#review(reviewer,releaseId);
  if(!['approved','catalogued'].includes(r.status))err('CONFLICT','Review required before catalogue import');
  if(!Array.isArray(verifiedGrants)||verifiedGrants.length>2000)err('INVALID','Verified grants required');
  const validIds=new Set(r.tracks.map(t=>t.id));
  const grants=verifiedGrants.map(g=>{
   if(!validIds.has(g.trackId)||!r.agreementRefs.includes(g.agreementRef)||g.fullScopeVerified!==true)err('INVALID','Grant does not match the reviewed release');
   return {...g,reviewedBy:id(reviewer.accountId,'reviewer account')};
  });
  for(const t of r.tracks)if(!['master','composition'].every(right=>grants.some(g=>g.trackId===t.id&&g.right===right)))err('INVALID','Both rights required for every track');
  if(r.status==='catalogued')return publicRelease(r); // do not edit issued rights through an artist release
  const tracks=r.tracks.map(t=>({id:t.id,title:t.title,artists:[r.displayArtist],album:r.title,durationMs:t.audio.durationMs,isrc:t.isrc,asset:{provider:'artist-upload',ref:t.audio.ref}}));
  // Existing catalogue import is atomic and identical retries are safe; catalog
  // is never published here, even if a separate studio persistence write fails.
  this.#catalog.importBatch({tracks,grants});
  return this.#change(s=>{const x=s.releases.find(v=>v.id===r.id);x.status='catalogued';x.updatedMs=nowMs(this.#clock);return publicRelease(x)});
 }
 dashboard(p,period){
  const a=this.#artist(p),releases=this.#state.releases.filter(r=>r.artistId===a.id),ids=new Set(releases.filter(r=>r.status==='catalogued').flatMap(r=>r.tracks.map(t=>t.id))),report=this.#catalog.report(period);
  const usage=report.usage.filter(row=>ids.has(row.trackId)),royalties=report.royalties.filter(row=>ids.has(row.trackId)&&a.payeeRefs.includes(row.payeeRef)),byCurrency=new Map();
  for(const row of royalties)if(row.currency&&row.estimatedOwedMicros!==null)byCurrency.set(row.currency,(byCurrency.get(row.currency)??0n)+BigInt(row.estimatedOwedMicros));
  const catalogById=new Map((this.#catalog.operatorCatalogue?.()||[]).map(t=>[t.id,t]));
  const visible=releases.map(r=>{
   const out=publicRelease(r);if(r.status!=='catalogued')return out;
   const states=r.tracks.map(t=>catalogById.get(t.id));
   if(states.every(t=>t?.status==='withdrawn'))out.status='withdrawn';
   else if(states.every(t=>t?.status==='published'&&t.markets.length))out.status='published';
   else if(states.some(t=>t?.status==='published'&&t.markets.length))out.status='partially_published';
   else if(states.some(t=>t?.status==='published'))out.status='rights_blocked';
   out.tracks=out.tracks.map(t=>({...t,catalogStatus:catalogById.get(t.id)?.status??'draft',available:catalogById.get(t.id)?.status==='published'&&catalogById.get(t.id).markets.length>0}));
   return out;
  });
  return {artist:{id:a.id,displayName:a.displayName},period:report.period,releases:visible,usage,
   royalties:royalties.map(({agreementRef,payeeRef,...row})=>row),estimatedTotals:[...byCurrency].map(([currency,value])=>({currency,amountMicros:value.toString()}))};
 }
 // A reviewer can see the progress of a submitted release, not drafts.
 // Evidence bytes are never rendered by the service; a production operator
 // must scan quarantined documents before opening them.
 adminReleases(reviewer){
  requireRole(reviewer,'reviewer');
  return this.#state.releases.filter(r=>r.status!=='draft').map(r=>({...publicRelease(r),evidenceBytes:r.evidence?.bytes??null,evidenceSha256:r.evidence?.sha256??null,agreementRefs:copy(r.agreementRefs??[])}));
 }
 reviewEvidence(reviewer,releaseId){
  const r=this.#review(reviewer,releaseId);
  if(r.status==='draft'||!r.evidence)err('NOT_FOUND','No submitted evidence');
  const bytes=readFileSync(join(this.#vault,r.evidence.name));
  if(sha(bytes)!==r.evidence.sha256)err('CONFLICT','Quarantined file failed integrity check');
  return bytes;
 }
 // Closed demo media path: the catalogue authorizes this account and
 // session before resolving the private uploaded audio by verified hash.
 // This returns a buffer only to the loopback test gateway, not to the app
 // as a filesystem path. A production stream must use a revocable media
 // transport, not a fully fetched test file.
 readDemoAudio(principal,sessionId){
  const auth=this.#catalog.authorizeDelivery(principal,sessionId);
  if(auth.asset.provider!=='artist-upload')err('DENIED','Not a test upload');
  const track=this.#state.releases.filter(r=>r.status==='catalogued').flatMap(r=>r.tracks).find(t=>t.audio?.ref===auth.asset.ref);
  if(!track)err('NOT_FOUND','Private audio missing');
  const bytes=readFileSync(join(this.#vault,track.audio.name));
  if(bytes.length!==track.audio.bytes||sha(bytes)!==track.audio.sha256)err('CONFLICT','Audio integrity check failed');
  return bytes;
 }
 // Private reviewer metadata only (no public link, no PDF rendering).
 reviewQueue(reviewer){
  requireRole(reviewer,'reviewer');
  return this.#state.releases.filter(r=>['submitted','approved'].includes(r.status)).map(r=>({...publicRelease(r),evidenceRef:r.evidence?.ref??null,agreementRefs:copy(r.agreementRefs??[])}));
 }
}
export function openPrivateArtistStudio(file,{vault,catalog,...options}={}){
 const path=resolve(file);let snapshot=null;
 try{snapshot=JSON.parse(readFileSync(path,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e;}
 mkdirSync(dirname(path),{recursive:true,mode:0o700});
 return new ArtistStudio({...options,vault,catalog,snapshot,persist:data=>{
  const tmp=path+'.'+randomUUID()+'.tmp';
  try{writeFileSync(tmp,JSON.stringify(data),{encoding:'utf8',mode:0o600,flag:'wx'});renameSync(tmp,path)}
  catch(e){try{unlinkSync(tmp)}catch{}throw e;}
 }});
}
