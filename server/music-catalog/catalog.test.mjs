import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MusicCatalog,openPrivateCatalog } from './catalog.mjs';

const START=Date.parse('2027-01-03T00:00:00Z'),SECRET='test-only-'.repeat(5);
const P={accountId:'private-example-account',country:'AM',plan:'subscription',entitled:true};
const track={id:'track:demo',title:'Тестовая запись',artists:['Автор'],album:'Альбом',durationMs:180000,isrc:'AMABC2700001',artworkRef:'art:demo',asset:{provider:'synthetic-fixture',ref:'audio:demo'}};
function grant(right,overrides={}){
 return {id:'grant:'+right,trackId:track.id,right,agreementRef:'agreement:'+right,payeeRef:'payee:'+right,reviewedBy:'reviewer:demo',fullScopeVerified:true,countries:['AM'],plans:['subscription'],uses:['stream'],startMs:START-1000,endMs:START+3600000,royalty:{model:'per-qualified-stream',rateMicros:1250,currency:'AMD',minListenMs:30000},...overrides};
}
function env(options={}){
 let now=START,n=0;const api=new MusicCatalog({clock:()=>now,makeId:()=>('session:'+(++n)),accountHmacKey:SECRET,...options});
 return {api,advance:ms=>{now+=ms;return now},set:ms=>now=ms};
}
function ready(f=env(),master={},composition={}){
 f.api.registerTrack(track);f.api.registerGrant(grant('master',master));f.api.registerGrant(grant('composition',composition));f.api.publishTrack(track.id);return f;
}
const code=expected=>e=>e.code===expected;
test('draft and single-right recordings are invisible; metadata never leaks the private asset',()=>{
 const {api}=env();api.registerTrack(track);assert.equal(api.list(P).length,0);
 api.registerGrant(grant('master'));api.publishTrack(track.id);
 assert.equal(api.list(P).length,0);assert.throws(()=>api.beginPlayback(P,track.id),code('DENIED'));
 api.registerGrant(grant('composition'));const [t]=api.list(P);assert.equal(t.title,track.title);assert.equal(t.artworkRef,null);
 assert.equal('asset' in t,false);assert.equal(api.list(P,{query:'тестовая запись'}).length,1);assert.equal(api.list(P,{query:'другой'}).length,0);
});
test('both rights, country, plan, entitlement, approved artwork and uses are independent',()=>{
 const {api}=ready();
 assert.equal(api.allowed(P,track.id),true);assert.equal(api.allowed(P,track.id,'offline'),false);
 assert.equal(api.allowed(P,track.id,'lyrics'),false);assert.equal(api.allowed({...P,country:'RU'},track.id),false);
 assert.equal(api.allowed({...P,plan:'free'},track.id),false);
 assert.throws(()=>api.list({...P,entitled:false}),code('DENIED'));
 assert.throws(()=>api.list({...P,country:'*'}),code('INVALID'));
 api.registerGrant(grant('artwork',{uses:['artwork'],royalty:{model:'usage-only',minListenMs:1}}));
 assert.equal(api.list(P)[0].artworkRef,'art:demo');
 assert.equal(api.allowed(P,track.id,'artwork'),true);
});
test('an overlapping full-right contract fails closed instead of silently choosing a payee',()=>{
 const {api}=ready();api.registerGrant(grant('master',{id:'grant:overlap',payeeRef:'payee:other'}));
 assert.equal(api.list(P).length,0);assert.throws(()=>api.beginPlayback(P,track.id),code('DENIED'));
 api.revokeGrant('grant:overlap');assert.equal(api.list(P).length,1);
});
test('rights become available at the start date and unavailable at the end date',()=>{
 const f=ready(env(),{startMs:START+4000,endMs:START+10000});
 assert.equal(f.api.list(P).length,0);f.advance(4000);assert.equal(f.api.list(P).length,1);
 const s=f.api.beginPlayback(P,track.id);assert.equal(s.expiresMs,START+10000);
 f.advance(6000);assert.equal(f.api.list(P).length,0);assert.throws(()=>f.api.authorizeDelivery(P,s.sessionId),code('DENIED'));
});
test('internal delivery is bound to the same authenticated account, country and plan',()=>{
 const {api}=ready(),s=api.beginPlayback(P,track.id);
 assert.deepEqual(s.asset,track.asset);assert.deepEqual(api.authorizeDelivery(P,s.sessionId).asset,track.asset);
 assert.throws(()=>api.authorizeDelivery({...P,accountId:'other'},s.sessionId),code('DENIED'));
 assert.throws(()=>api.authorizeDelivery({...P,entitled:false},s.sessionId),code('DENIED'));
 assert.throws(()=>api.authorizeDelivery({...P,country:'RU'},s.sessionId),code('DENIED'));
 assert.equal(api.authorizeDelivery(P,s.sessionId).sessionId,s.sessionId);
 api.closePlayback(s.sessionId);assert.throws(()=>api.authorizeDelivery(P,s.sessionId),code('DENIED'));
});
test('revocation and withdrawal immediately block ongoing delivery',()=>{
 const f=ready(),s=f.api.beginPlayback(P,track.id);f.advance(1000);
 f.api.revokeGrant('grant:master');
 assert.throws(()=>f.api.authorizeDelivery(P,s.sessionId),code('DENIED'));
 assert.throws(()=>f.api.recordVerifiedProgress({sessionId:s.sessionId,eventId:'e1',cumulativeMs:1000}),code('DENIED'));
 assert.equal(f.api.list(P).length,0);
 const g=ready(),b=g.api.beginPlayback(P,track.id);g.api.withdrawTrack(track.id);
 assert.throws(()=>g.api.authorizeDelivery(P,b.sessionId),code('DENIED'));
 assert.throws(()=>g.api.publishTrack(track.id),code('CONFLICT'));
});
test('telemetry cannot qualify early, exceed elapsed time or recording duration, or go backwards',()=>{
 const f=ready(),s=f.api.beginPlayback(P,track.id),record=(eventId,cumulativeMs)=>f.api.recordVerifiedProgress({sessionId:s.sessionId,eventId,cumulativeMs});
 assert.throws(()=>record('future',30000),code('INVALID'));f.advance(10000);
 assert.deepEqual(record('first',10000).qualifiedRights,[]);
 assert.throws(()=>record('backwards',9999),code('INVALID'));
 assert.throws(()=>record('ahead',10001),code('INVALID'));
 f.advance(200000);assert.throws(()=>record('over',track.durationMs+1),code('INVALID'));
 assert.deepEqual(record('qualified',30000).qualifiedRights,['master','composition']);
 assert.deepEqual(record('more',40000).qualifiedRights,[]);
 assert.equal(f.api.report('2027-01').usage[0].observedMs,40000);
});
test('event retries do not duplicate time or royalties, and a conflicting id is rejected',()=>{
 const f=ready(),s=f.api.beginPlayback(P,track.id);f.advance(30000);
 const event={sessionId:s.sessionId,eventId:'event:1',cumulativeMs:30000};
 assert.equal(f.api.recordVerifiedProgress(event).duplicate,false);
 assert.equal(f.api.recordVerifiedProgress(event).duplicate,true);
 assert.throws(()=>f.api.recordVerifiedProgress({...event,cumulativeMs:30001}),code('CONFLICT'));
 assert.equal(f.api.report('2027-01').usage[0].observedMs,30000);
 for(const row of f.api.report('2027-01').royalties)assert.equal(row.qualifiedStreams,1);
});
test('contract thresholds and currencies remain distinct; usage-only has no invented payment',()=>{
 const f=ready(env(),{}, {royalty:{model:'usage-only',minListenMs:60000}}),s=f.api.beginPlayback(P,track.id);
 f.advance(30000);assert.deepEqual(f.api.recordVerifiedProgress({sessionId:s.sessionId,eventId:'e1',cumulativeMs:30000}).qualifiedRights,['master']);
 f.advance(30000);assert.deepEqual(f.api.recordVerifiedProgress({sessionId:s.sessionId,eventId:'e2',cumulativeMs:60000}).qualifiedRights,['composition']);
 const report=f.api.report('2027-01'),master=report.royalties.find(r=>r.right==='master'),composition=report.royalties.find(r=>r.right==='composition');
 assert.equal(master.estimatedOwedMicros,'1250');assert.equal(master.currency,'AMD');assert.equal(composition.estimatedOwedMicros,null);assert.equal(composition.currency,null);
 assert.equal(report.usage[0].observedMs,60000);assert.equal(report.usage[0].sessions,1);
 assert.equal(JSON.stringify(report).includes(P.accountId),false);assert.equal(JSON.stringify(report).includes('audio:demo'),false);
});
test('monthly qualification is assigned once and historical terms survive a takedown',()=>{
 const f=ready(),january=Date.parse('2027-01-31T23:59:50Z');
 // Register new rights spanning the February boundary.
 f.api.revokeGrant('grant:master');f.api.revokeGrant('grant:composition');
 for(const right of ['master','composition'])f.api.registerGrant(grant(right,{id:'feb:'+right,startMs:january-1000,endMs:january+3600000}));
 f.set(january);const s=f.api.beginPlayback(P,track.id);f.advance(30000);
 f.api.recordVerifiedProgress({sessionId:s.sessionId,eventId:'feb:event',cumulativeMs:30000});
 assert.equal(f.api.report('2027-01').royalties.length,0);assert.equal(f.api.report('2027-02').royalties.length,2);
 f.api.revokeGrant('feb:master');assert.equal(f.api.report('2027-02').royalties[0].estimatedOwedMicros,'1250');
});
test('rejects duplicate recordings, raw URLs, invalid dates and unverifiable licence scope',()=>{
 const {api}=env();api.registerTrack(track);
 assert.throws(()=>api.registerTrack({...track,id:'duplicate'}),code('CONFLICT'));
 assert.throws(()=>api.registerTrack({...track,id:'other',isrc:null,asset:{provider:'provider',ref:'https://example.test/track'}}),code('INVALID'));
 assert.throws(()=>api.registerGrant(grant('master',{fullScopeVerified:false})),code('INVALID'));
 assert.throws(()=>api.registerGrant(grant('master',{endMs:START-2000})),code('INVALID'));
 assert.throws(()=>api.registerGrant(grant('master',{royalty:{model:'per-qualified-stream',minListenMs:30000,rateMicros:1.5,currency:'AMD'}})),code('INVALID'));
});
test('failed persistence leaves prior in-memory state unchanged',()=>{
 let blocked=false;const {api}=env({persist:()=>{if(blocked)throw new Error('disk full')}});
 api.registerTrack(track);blocked=true;assert.throws(()=>api.registerGrant(grant('master')),/disk full/);
 blocked=false;assert.doesNotThrow(()=>api.registerGrant(grant('master')));
 api.registerGrant(grant('composition'));api.publishTrack(track.id);assert.equal(api.list(P).length,1);
});
test('private single-writer catalogue resumes the catalogue and exact accounting after restart',()=>{
 const dir=mkdtempSync(join(tmpdir(),'seyveo-catalog-test-')),path=join(dir,'private.json');let now=START;
 const options={clock:()=>now,accountHmacKey:SECRET,makeId:()=> 'persisted:session'};
 try{
  let api=openPrivateCatalog(path,options);ready({api});
  const s=api.beginPlayback(P,track.id);now+=30000;const e={sessionId:s.sessionId,eventId:'persisted:event',cumulativeMs:30000};api.recordVerifiedProgress(e);
  const bytes=readFileSync(path,'utf8');assert.equal(bytes.includes(P.accountId),false);assert.equal(bytes.includes(SECRET),false);
  api=openPrivateCatalog(path,options);assert.equal(api.list(P).length,1);assert.equal(api.recordVerifiedProgress(e).duplicate,true);
  assert.equal(api.report('2027-01').royalties[0].qualifiedStreams,1);assert.equal(api.report('2027-01').usage[0].observedMs,30000);
 }finally{rmSync(dir,{recursive:true,force:true})}
});

test('provider batch ingestion is atomic, retry-safe and cannot silently publish or revive rights',()=>{
 const {api}=env(),data={tracks:[track],grants:[grant('master'),grant('composition')]};
 assert.deepEqual(api.importBatch(data),{addedTracks:1,addedGrants:2});
 assert.deepEqual(api.importBatch(data),{addedTracks:0,addedGrants:0});
 assert.equal(api.list(P).length,0);api.publishTrack(track.id);assert.equal(api.list(P).length,1);
 api.revokeGrant('grant:master');assert.deepEqual(api.importBatch(data),{addedTracks:0,addedGrants:0});assert.equal(api.list(P).length,0);
 const another={...track,id:'track:other',isrc:null,asset:{provider:'synthetic-fixture',ref:'audio:other'}};
 assert.throws(()=>api.importBatch({tracks:[another],grants:[grant('composition',{id:'g:invalid',trackId:'unknown'})]}),code('NOT_FOUND'));
 assert.doesNotThrow(()=>api.registerTrack(another));
 assert.throws(()=>api.importBatch({tracks:[{...track,title:'Changed'}]}),code('CONFLICT'));
});
