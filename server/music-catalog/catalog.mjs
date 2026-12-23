/* SEYVEO Music — private, server-side catalogue and usage accounting.
 * Not a network endpoint. Users never supply a trusted principal, rights,
 * asset locator or verified playback progress directly.
 */
import { createHmac, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, renameSync, unlinkSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const RIGHTS=['master','composition'];
const USES=['stream','offline','lyrics','artwork'];
const GRANT_RIGHTS=[...RIGHTS,'artwork'];
const MAX_DURATION_MS=24*60*60*1000;
const copy=value=>structuredClone(value);
const fail=(code,message)=>{const e=new Error(message);e.code=code;throw e;};
const text=(value,name,max=200)=>{
 if(typeof value!=='string'||!value.trim()||value.trim().length>max)fail('INVALID',name+' must be a non-empty string');
 return value.trim();
};
const key=(value,name)=>{
 const v=text(value,name,120);if(!/^[A-Za-z0-9][A-Za-z0-9_.:-]*$/.test(v))fail('INVALID',name+' must be an internal identifier');return v;
};
const integer=(value,name,min=0,max=Number.MAX_SAFE_INTEGER)=>{
 if(!Number.isSafeInteger(value)||value<min||value>max)fail('INVALID',name+' must be an integer in range');return value;
};
const only=(value,name,allowed)=>{if(!allowed.includes(value))fail('INVALID','Invalid '+name);return value;};
const array=(value,name,max=300)=>{
 if(!Array.isArray(value)||!value.length||value.length>max)fail('INVALID',name+' must be a non-empty array');return value;
};
const unique=(values,name)=>{if(new Set(values).size!==values.length)fail('INVALID','Duplicate '+name);return values;};
const territory=v=>{if(typeof v!=='string'||!/^[A-Z]{2}$/.test(v))fail('INVALID','Explicit ISO country code required');return v;};
const isoCurrency=v=>{if(typeof v!=='string'||!/^[A-Z]{3}$/.test(v))fail('INVALID','ISO currency required');return v;};
const month=v=>{if(typeof v!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(v))fail('INVALID','UTC month must be YYYY-MM');return v;};
const monthOf=ms=>new Date(ms).toISOString().slice(0,7);
const normalize=v=>String(v||'').normalize('NFKC').toLocaleLowerCase('ru').replace(/ё/g,'е').trim();
const empty=()=>({version:1,tracks:[],grants:[],sessions:[],progress:[],qualifications:[]});
const publicTrack=(t,artworkAllowed=false)=>({id:t.id,title:t.title,artists:copy(t.artists),album:t.album,durationMs:t.durationMs,isrc:t.isrc,artworkRef:artworkAllowed?t.artworkRef:null});

function trackRecord(input){
 const isrc=input.isrc==null?null:String(input.isrc).toUpperCase().replace(/-/g,'');
 if(isrc!==null&&!/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(isrc))fail('INVALID','Invalid ISRC');
 return {id:key(input.id,'track id'),title:text(input.title,'title'),
  artists:unique(array(input.artists,'artists',32).map(a=>text(a,'artist')),'artists'),
  album:input.album==null?'':text(input.album,'album'),durationMs:integer(input.durationMs,'durationMs',1,MAX_DURATION_MS),
  isrc,artworkRef:input.artworkRef==null?null:key(input.artworkRef,'artwork reference'),
  asset:{provider:key(input.asset?.provider,'asset provider'),ref:key(input.asset?.ref,'asset reference')},
  status:'draft'};
}
function grantRecord(input){
 const model=only(input.royalty?.model,'royalty model',['per-qualified-stream','usage-only']);
 const start=integer(input.startMs,'rights start'),end=integer(input.endMs,'rights end',start+1,8640000000000000);
 const royalty={model,minListenMs:integer(input.royalty?.minListenMs,'contract qualification threshold',1,MAX_DURATION_MS),
  rateMicros:model==='per-qualified-stream'?integer(input.royalty?.rateMicros,'contract rate in currency millionths'):null,
  currency:model==='per-qualified-stream'?isoCurrency(input.royalty?.currency):null};
 if(input.fullScopeVerified!==true)fail('INVALID','The entire right must be verified before an agreement is activated');
 return {id:key(input.id,'grant id'),trackId:key(input.trackId,'track id'),right:only(input.right,'right',GRANT_RIGHTS),
  agreementRef:key(input.agreementRef,'agreement reference'),payeeRef:key(input.payeeRef,'payee reference'),
  reviewedBy:key(input.reviewedBy,'reviewer reference'),fullScopeVerified:true,
  countries:unique(array(input.countries,'countries').map(territory),'countries'),
  plans:unique(array(input.plans,'plans',32).map(p=>key(p,'plan')),'plans'),
  uses:unique(array(input.uses,'uses',USES.length).map(u=>only(u,'use',USES)),'uses'),
  startMs:start,endMs:end,revokedAt:null,royalty};
}
function active(g,trackId,region,plan,use,now){
 return g.trackId===trackId&&g.fullScopeVerified&&g.revokedAt===null&&g.startMs<=now&&now<g.endMs&&
  g.countries.includes(region)&&g.plans.includes(plan)&&g.uses.includes(use);
}
function getAuthorization(state,trackId,region,plan,use,now,allowDraft=false){
 const track=state.tracks.find(t=>t.id===trackId&&(t.status==='published'||(allowDraft&&t.status==='draft')));
 if(!track)return null;
 const matches=(use==='artwork'?['artwork']:RIGHTS).map(right=>state.grants.filter(g=>g.right===right&&active(g,trackId,region,plan,use,now)));
 // Do not guess which contract covers a conflicting right. Neither missing
 // rights nor overlapping agreements may leak a playable asset.
 if(matches.some(list=>list.length!==1))return null;
 return {track,grants:matches.map(list=>list[0])};
}

export class MusicCatalog{
 #state;#clock;#makeId;#secret;#persist;
 constructor({clock=Date.now,makeId=randomUUID,accountHmacKey,persist=null,snapshot=null}={}){
  if(typeof accountHmacKey!=='string'||Buffer.byteLength(accountHmacKey)<32)fail('INVALID','Server-only account HMAC key of at least 32 bytes required');
  if(typeof clock!=='function'||typeof makeId!=='function'||(persist!==null&&typeof persist!=='function'))fail('INVALID','Invalid server adapters');
  const state=snapshot??empty();
  if(state.version!==1||!['tracks','grants','sessions','progress','qualifications'].every(k=>Array.isArray(state[k])))fail('INVALID','Invalid private catalogue snapshot');
  this.#state=copy(state);this.#clock=clock;this.#makeId=makeId;this.#secret=accountHmacKey;this.#persist=persist;
 }
 #now(){return integer(this.#clock(),'server time',0,8640000000000000)}
 #change(fn){const next=copy(this.#state);const result=fn(next);if(this.#persist)this.#persist(copy(next));this.#state=next;return copy(result)}
 // Admin-only methods; no automatic registration or rights acquisition.
 // The provider adapter can import batches without one manual action per
 // track. A replay of identical data is harmless; a conflict rolls back the
 // whole batch. Incoming metadata is always draft, never automatically live.
 importBatch({tracks=[],grants=[]}={}){
  if(!Array.isArray(tracks)||!Array.isArray(grants)||tracks.length>500||grants.length>2000||(!tracks.length&&!grants.length))fail('INVALID','Invalid import batch');
  const incomingTracks=tracks.map(trackRecord),incomingGrants=grants.map(grantRecord);
  unique(incomingTracks.map(t=>t.id),'track ids');unique(incomingGrants.map(g=>g.id),'grant ids');
  return this.#change(s=>{
   let addedTracks=0,addedGrants=0;
   for(const t of incomingTracks){
    const same=s.tracks.find(x=>x.id===t.id);
    if(same){
     if(JSON.stringify({...same,status:'draft'})!==JSON.stringify(t))fail('CONFLICT','Existing recording needs an explicit metadata update');
     continue;
    }
    if(s.tracks.some(x=>(x.asset.provider===t.asset.provider&&x.asset.ref===t.asset.ref)||(t.isrc&&x.isrc===t.isrc)))fail('CONFLICT','Recording already exists');
    s.tracks.push(t);addedTracks++;
   }
   for(const g of incomingGrants){
    if(!s.tracks.some(t=>t.id===g.trackId))fail('NOT_FOUND','Unknown recording');
    const same=s.grants.find(x=>x.id===g.id);
    if(same){
     if(JSON.stringify({...same,revokedAt:null})!==JSON.stringify(g))fail('CONFLICT','Existing grant cannot be overwritten by a feed');
     continue; // An identical retry must never revive a revoked grant.
    }
    s.grants.push(g);addedGrants++;
   }
   return {addedTracks,addedGrants};
  });
 }
 registerTrack(input){
  const t=trackRecord(input);
  return this.#change(s=>{
   if(s.tracks.some(x=>x.id===t.id||(x.asset.provider===t.asset.provider&&x.asset.ref===t.asset.ref)||(t.isrc&&x.isrc===t.isrc)))fail('CONFLICT','Recording already exists');
   s.tracks.push(t);return publicTrack(t);
  });
 }
 registerGrant(input){
  const g=grantRecord(input);
  return this.#change(s=>{
   if(!s.tracks.some(t=>t.id===g.trackId))fail('NOT_FOUND','Unknown recording');
   if(s.grants.some(x=>x.id===g.id))fail('CONFLICT','Grant already exists');
   s.grants.push(g);return {id:g.id,trackId:g.trackId,right:g.right};
  });
 }
 publishTrack(trackId){
  const id=key(trackId,'track id');
  return this.#change(s=>{const t=s.tracks.find(x=>x.id===id);if(!t)fail('NOT_FOUND','Unknown recording');
   if(t.status==='withdrawn')fail('CONFLICT','Withdrawn recordings require a new verified release process');
   t.status='published';return publicTrack(t)});
 }
 withdrawTrack(trackId){
  const id=key(trackId,'track id');
  return this.#change(s=>{const t=s.tracks.find(x=>x.id===id);if(!t)fail('NOT_FOUND','Unknown recording');t.status='withdrawn';return {id,status:t.status}});
 }
 revokeGrant(grantId){
  const id=key(grantId,'grant id'),now=this.#now();
  return this.#change(s=>{const g=s.grants.find(x=>x.id===id);if(!g)fail('NOT_FOUND','Unknown grant');if(g.revokedAt===null)g.revokedAt=now;return {id,revokedAt:g.revokedAt}});
 }
 // Principal is derived by auth/entitlement/geography middleware, not client JSON.
 #principal(p){
  if(!p||p.entitled!==true)fail('DENIED','Verified entitlement required');
  const accountId=text(p.accountId,'account id',250);
  return {accountRef:createHmac('sha256',this.#secret).update(accountId).digest('hex'),region:territory(p.country),plan:key(p.plan,'plan')};
 }
 list(principal,{query='',limit=50,offset=0}={}){
  const {region,plan}=this.#principal(principal),now=this.#now();
  integer(limit,'limit',1,100);integer(offset,'offset',0);
  const q=normalize(typeof query==='string'?query.slice(0,200):'');
  return this.#state.tracks.filter(t=>getAuthorization(this.#state,t.id,region,plan,'stream',now)&&
   (!q||normalize([t.title,...t.artists,t.album].join(' ')).includes(q))).slice(offset,offset+limit).map(t=>publicTrack(t,!!getAuthorization(this.#state,t.id,region,plan,'artwork',now)));
 }
 allowed(principal,trackId,use='stream'){
  const {region,plan}=this.#principal(principal);
  return !!getAuthorization(this.#state,key(trackId,'track id'),region,plan,only(use,'use',USES),this.#now());
 }
 // Internal gateway only. Never return the private asset locator to the app.
 beginPlayback(principal,trackId){
  const {accountRef,region,plan}=this.#principal(principal),id=key(trackId,'track id'),now=this.#now();
  const auth=getAuthorization(this.#state,id,region,plan,'stream',now);
  if(!auth)fail('DENIED','Recording is not licensed for this market and plan');
  const sessionId=key(this.#makeId(),'session id'),expiresMs=Math.min(...auth.grants.map(g=>g.endMs),now+MAX_DURATION_MS);
  return this.#change(s=>{
   if(s.sessions.some(x=>x.id===sessionId))fail('CONFLICT','Duplicate session id');
   const session={id:sessionId,trackId:id,accountRef,country:region,plan,startedMs:now,expiresMs,closed:false,observedMs:0,durationMs:auth.track.durationMs,
    terms:auth.grants.map(g=>({id:g.id,agreementRef:g.agreementRef,right:g.right,payeeRef:g.payeeRef,...copy(g.royalty)}))};
   s.sessions.push(session);
   return {sessionId,trackId:id,expiresMs,asset:copy(auth.track.asset)};
  });
 }
 // Recheck identity, subscription and rights immediately before each
 // delivery authorization. The gateway must use short-lived, revocable
 // URLs and not cache this result as a permanent entitlement.
 authorizeDelivery(principal,sessionId){
  const {accountRef,region,plan}=this.#principal(principal),id=key(sessionId,'session id'),now=this.#now();
  const session=this.#state.sessions.find(x=>x.id===id);
  if(!session||session.closed||now>=session.expiresMs||session.accountRef!==accountRef||session.country!==region||session.plan!==plan)fail('DENIED','Playback session unavailable for this account');
  const auth=getAuthorization(this.#state,session.trackId,region,plan,'stream',now);
  if(!auth||auth.grants.some(g=>!session.terms.some(term=>term.id===g.id)))fail('DENIED','Playback rights changed');
  return {sessionId:id,asset:copy(auth.track.asset),expiresMs:session.expiresMs};
 }
 // Only a trusted, authenticated delivery/telemetry worker may call this.
 // cumulativeMs excludes seeks and pauses. A unique event id is replay-safe.
 // Counts are observations, not proof that a human actually heard the track.
 recordVerifiedProgress({sessionId,eventId,cumulativeMs}){
  const id=key(sessionId,'session id'),event=key(eventId,'event id'),observed=integer(cumulativeMs,'cumulative verified milliseconds',1,MAX_DURATION_MS),now=this.#now();
  const prior=this.#state.progress.find(p=>p.eventId===event);
  if(prior){
   if(prior.sessionId!==id||prior.cumulativeMs!==observed)fail('CONFLICT','Event id already used with different data');
   return {sessionId:id,observedMs:prior.cumulativeMs,duplicate:true,qualifiedRights:copy(prior.qualifiedRights)};
  }
  const session=this.#state.sessions.find(x=>x.id===id);
  if(!session||session.closed||now>=session.expiresMs)fail('DENIED','Playback session unavailable');
  const auth=getAuthorization(this.#state,session.trackId,session.country,session.plan,'stream',now);
  if(!auth||auth.grants.some(g=>!session.terms.some(term=>term.id===g.id)))fail('DENIED','Rights changed; start a newly authorized session');
  if(observed<=session.observedMs||observed>session.durationMs||observed>now-session.startedMs)fail('INVALID','Progress must increase within elapsed server time and track duration');
  return this.#change(s=>{
   const live=s.sessions.find(x=>x.id===id),deltaMs=observed-live.observedMs;live.observedMs=observed;
   const qualifiedRights=[];
   for(const term of live.terms){
    if(observed<term.minListenMs||s.qualifications.some(x=>x.sessionId===id&&x.grantId===term.id))continue;
    s.qualifications.push({sessionId:id,trackId:live.trackId,country:live.country,plan:live.plan,grantId:term.id,agreementRef:term.agreementRef,right:term.right,payeeRef:term.payeeRef,model:term.model,currency:term.currency,rateMicros:term.rateMicros,qualifiedAtMs:now});
    qualifiedRights.push(term.right);
   }
   s.progress.push({eventId:event,sessionId:id,atMs:now,cumulativeMs:observed,deltaMs,qualifiedRights});
   return {sessionId:id,observedMs:observed,duplicate:false,qualifiedRights};
  });
 }
 closePlayback(sessionId){
  const id=key(sessionId,'session id');
  return this.#change(s=>{const live=s.sessions.find(x=>x.id===id);if(!live)fail('NOT_FOUND','Unknown session');live.closed=true;return {sessionId:id,closed:true}});
 }
 // Internal operator view, only called by an authenticated admin service.
 // Do not expose private asset locators, session IDs or accounts here.
 operatorCatalogue(){
  const now=this.#now();
  return this.#state.tracks.map(t=>{
   const grants=this.#state.grants.filter(g=>g.trackId===t.id);
   const markets=[];
   for(const g of grants)if(g.right==='master'&&g.uses.includes('stream'))for(const country of g.countries)for(const plan of g.plans){
    if(getAuthorization(this.#state,t.id,country,plan,'stream',now,true)&&!markets.some(x=>x.country===country&&x.plan===plan))markets.push({country,plan});
   }
   return {...publicTrack(t),status:t.status,canPublish:t.status==='draft'&&markets.length>0,markets,
    grants:grants.map(g=>({id:g.id,right:g.right,agreementRef:g.agreementRef,payeeRef:g.payeeRef,countries:copy(g.countries),plans:copy(g.plans),uses:copy(g.uses),startMs:g.startMs,endMs:g.endMs,revokedAt:g.revokedAt,royalty:copy(g.royalty)}))};
  });
 }
 // Restricted operator report. No account IDs, device details or private assets.
 report(period){
  const m=month(period),rows=new Map();
  for(const entry of this.#state.qualifications){
   if(monthOf(entry.qualifiedAtMs)!==m)continue;
   const k=JSON.stringify([entry.trackId,entry.country,entry.plan,entry.grantId,entry.right,entry.payeeRef,entry.currency]);
   if(!rows.has(k))rows.set(k,{trackId:entry.trackId,country:entry.country,plan:entry.plan,grantId:entry.grantId,agreementRef:entry.agreementRef,right:entry.right,payeeRef:entry.payeeRef,model:entry.model,currency:entry.currency,qualifiedStreams:0,estimatedOwedMicros:entry.rateMicros===null?null:0n});
   const row=rows.get(k);row.qualifiedStreams++;if(row.estimatedOwedMicros!==null)row.estimatedOwedMicros+=BigInt(entry.rateMicros);
  }
  const totals=[...rows.values()].map(row=>({...row,estimatedOwedMicros:row.estimatedOwedMicros===null?null:row.estimatedOwedMicros.toString()}));
  const usage=new Map(),sessionById=new Map(this.#state.sessions.map(s=>[s.id,s]));
  for(const event of this.#state.progress){
   if(monthOf(event.atMs)!==m)continue;
   const s=sessionById.get(event.sessionId);if(!s)continue;
   const k=JSON.stringify([s.trackId,s.country,s.plan]);
   if(!usage.has(k))usage.set(k,{trackId:s.trackId,country:s.country,plan:s.plan,observedMs:0,sessionIds:new Set()});
   const row=usage.get(k);row.observedMs+=event.deltaMs;row.sessionIds.add(s.id);
  }
  return {period:m,usage:[...usage.values()].map(({sessionIds,...row})=>({...row,sessions:sessionIds.size})),royalties:totals};
 }
}
// Single-writer prototype persistence, using a private path outside static
// hosting. Production must use a transactional database and service auth.
export function openPrivateCatalog(file,options={}){
 const path=resolve(file);let snapshot=null;
 try{snapshot=JSON.parse(readFileSync(path,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e;}
 mkdirSync(dirname(path),{recursive:true,mode:0o700});
 return new MusicCatalog({...options,snapshot,persist:data=>{
  const tmp=path+'.'+randomUUID()+'.tmp';
  try{writeFileSync(tmp,JSON.stringify(data),{encoding:'utf8',mode:0o600,flag:'wx'});renameSync(tmp,path)}
  catch(e){try{unlinkSync(tmp)}catch{}throw e;}
 }});
}
