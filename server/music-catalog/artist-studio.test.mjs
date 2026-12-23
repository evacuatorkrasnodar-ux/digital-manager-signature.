import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync,rmSync,readdirSync,readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MusicCatalog } from './catalog.mjs';
import { ArtistStudio,inspectWav,openPrivateArtistStudio } from './artist-studio.mjs';
import { startArtistDemo } from './artist-demo.mjs';
const DATE=Date.parse('2027-01-03T00:00:00Z'),REVIEW={role:'reviewer',verified:true,accountId:'reviewer'},A={role:'artist',verified:true,accountId:'artist-a'},B={role:'artist',verified:true,accountId:'artist-b'};
const LISTENER={accountId:'listener',entitled:true,plan:'subscription',country:'AM'};
const pdf=Buffer.from('%PDF-1.4\n% synthetic test fixture, never rendered\n%%EOF');
const code=c=>e=>e.code===c;
function wav(){
 const size=16000,b=Buffer.alloc(44+size);
 b.write('RIFF',0);b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);
 b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(size,40);return b;
}
function setup(t,opts={}){
 const root=mkdtempSync(join(tmpdir(),'seyveo-artist-test-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 let time=DATE,n=0;const clock=()=>time,makeId=()=>String(++n),catalog=new MusicCatalog({clock,makeId,accountHmacKey:'unit-test-secret-'.repeat(3)});
 const options={catalog,clock,makeId,vault:join(root,'vault'),...opts},studio=new ArtistStudio(options);
 studio.registerArtist(REVIEW,{accountId:A.accountId,displayName:'Артист A',payeeRefs:['payee:a']});studio.registerArtist(REVIEW,{accountId:B.accountId,displayName:'Артист B',payeeRefs:['payee:b']});
 return {root,studio,catalog,options,advance:ms=>time+=ms};
}
function draft(f,artist=A){
 const r=f.studio.createRelease(artist,{title:'Сингл',displayArtist:'Автор'}),updated=f.studio.addTrack(artist,r.id,{title:'Демо',isrc:'AMABC2700010'});return {id:r.id,trackId:updated.tracks[0].id};
}
function submitted(f){
 const r=draft(f);f.studio.uploadAudio(A,r.id,r.trackId,wav());f.studio.uploadEvidence(A,r.id,pdf);
 f.studio.submit(A,r.id,{rightsDeclared:true});return r;
}
function grants(r){
 return ['master','composition'].map((right,i)=>({id:'grant:'+right,trackId:r.trackId,right,agreementRef:'agreement:'+right,payeeRef:i?'payee:b':'payee:a',fullScopeVerified:true,countries:['AM'],plans:['subscription'],uses:['stream'],startMs:DATE-1000,endMs:DATE+3600000,royalty:{model:'per-qualified-stream',rateMicros:1250,currency:'AMD',minListenMs:500}}));
}
test('real PCM WAV gets server-derived duration, bad sizes and formats are rejected',()=>{
 assert.deepEqual(inspectWav(wav()),{durationMs:1000,sampleRate:8000,bitDepth:16,channels:1});
 assert.throws(()=>inspectWav(Buffer.from('not-wav')),code('INVALID_AUDIO'));const broken=wav();broken.writeUInt32LE(9,40);assert.throws(()=>inspectWav(broken),code('INVALID_AUDIO'));
});
test('artist accounts are isolated and cannot register themselves or approve releases',t=>{
 const f=setup(t),r=draft(f);
 assert.equal(f.studio.dashboard(B,'2027-01').releases.length,0);
 assert.throws(()=>f.studio.addTrack(B,r.id,{title:'Stolen'}),code('NOT_FOUND'));
 assert.throws(()=>f.studio.uploadAudio(B,r.id,r.trackId,wav()),code('NOT_FOUND'));
 assert.throws(()=>f.studio.approve(A,r.id,{evidenceReviewed:true,agreementRefs:['a']}),code('DENIED'));
 assert.throws(()=>f.studio.registerArtist(A,{accountId:'evil',displayName:'Evil'}),code('DENIED'));
 assert.throws(()=>f.studio.registerArtist(REVIEW,{accountId:'another',displayName:'Other',payeeRefs:['payee:a']}),code('CONFLICT'));
});
test('real upload is private, requires audio and evidence, submission locks the draft',t=>{
 const f=setup(t),r=draft(f);
 assert.throws(()=>f.studio.submit(A,r.id,{rightsDeclared:true}),code('INVALID'));
 assert.throws(()=>f.studio.uploadAudio(A,r.id,r.trackId,Buffer.from('bad')),code('INVALID_AUDIO'));
 const up=f.studio.uploadAudio(A,r.id,r.trackId,wav());
 assert.equal(up.tracks[0].durationMs,1000);assert.equal('audio' in up.tracks[0],false);
 assert.throws(()=>f.studio.uploadEvidence(A,r.id,Buffer.from('not pdf')),code('INVALID_DOCUMENT'));
 f.studio.uploadEvidence(A,r.id,pdf);
 assert.throws(()=>f.studio.submit(A,r.id,{rightsDeclared:false}),code('INVALID'));
 assert.equal(f.studio.submit(A,r.id,{rightsDeclared:true}).status,'submitted');
 assert.equal(readdirSync(f.options.vault).length,2);
 assert.throws(()=>f.studio.addTrack(A,r.id,{title:'Late'}),code('CONFLICT'));
 assert.equal(f.catalog.list(LISTENER).length,0);
});
test('changes requested unlocks the draft and requires a fresh declaration',t=>{
 const f=setup(t),r=submitted(f);
 const status=f.studio.requestChanges(REVIEW,r.id,'Проверьте документ');
 assert.equal(status.status,'changes_requested');assert.equal(status.rightsDeclared,false);assert.equal(status.notes,'Проверьте документ');
 f.studio.uploadEvidence(A,r.id,pdf);assert.equal(readdirSync(f.options.vault).length,2);
 assert.equal(f.studio.submit(A,r.id,{rightsDeclared:true}).status,'submitted');
});
test('review does not publish; both verified agreements must match the release',t=>{
 const f=setup(t),r=submitted(f);
 assert.throws(()=>f.studio.exportToCatalogue(REVIEW,r.id,grants(r)),code('CONFLICT'));
 assert.throws(()=>f.studio.approve(REVIEW,r.id,{evidenceReviewed:false,agreementRefs:['agreement:master']}),code('INVALID'));
 f.studio.approve(REVIEW,r.id,{evidenceReviewed:true,agreementRefs:['agreement:master','agreement:composition']});
 assert.throws(()=>f.studio.exportToCatalogue(REVIEW,r.id,[grants(r)[0]]),code('INVALID'));
 assert.equal(f.studio.exportToCatalogue(REVIEW,r.id,grants(r)).status,'catalogued');
 assert.equal(f.catalog.list(LISTENER).length,0); // draft, not live
 assert.equal(f.studio.exportToCatalogue(REVIEW,r.id,grants(r)).status,'catalogued');
 f.catalog.publishTrack(r.trackId);assert.equal(f.catalog.list(LISTENER).length,1);
});
test('artist stats and earnings are scoped to own tracks and verified payees',t=>{
 const f=setup(t),r=submitted(f);
 f.studio.approve(REVIEW,r.id,{evidenceReviewed:true,agreementRefs:['agreement:master','agreement:composition']});
 f.studio.exportToCatalogue(REVIEW,r.id,grants(r));f.catalog.publishTrack(r.trackId);
 const session=f.catalog.beginPlayback(LISTENER,r.trackId);f.advance(600);
 f.catalog.recordVerifiedProgress({sessionId:session.sessionId,eventId:'play:event',cumulativeMs:600});
 const own=f.studio.dashboard(A,'2027-01'),other=f.studio.dashboard(B,'2027-01');
 assert.equal(own.usage[0].observedMs,600);assert.equal(own.royalties.length,1);assert.equal(own.royalties[0].right,'master');
 assert.deepEqual(own.estimatedTotals,[{currency:'AMD',amountMicros:'1250'}]);assert.equal(other.usage.length,0);assert.equal(other.royalties.length,0);
 assert.equal(JSON.stringify(own).includes('listener'),false);assert.equal(JSON.stringify(own).includes('payee:b'),false);
});
test('persistent studio reloads release drafts and never exposes private file identifiers',t=>{
 const f=setup(t),path=join(f.root,'studio.json');
 let studio=openPrivateArtistStudio(path,f.options);
 studio.registerArtist(REVIEW,{accountId:A.accountId,displayName:'Artist',payeeRefs:[]});
 const r=studio.createRelease(A,{title:'Title'});const tr=studio.addTrack(A,r.id,{title:'Song'}).tracks[0];
 studio.uploadAudio(A,r.id,tr.id,wav());studio.uploadEvidence(A,r.id,pdf);
 studio=openPrivateArtistStudio(path,f.options);
 const out=studio.dashboard(A,'2027-01').releases[0];assert.equal(out.tracks[0].uploaded,true);assert.equal(out.evidenceAttached,true);
 assert.equal(JSON.stringify(out).includes('sha256'),false);assert.equal(JSON.stringify(out).includes('.wav'),false);
 assert.match(readFileSync(path,'utf8'),/sha256/);
});
test('loopback demo validates token, origin, private upload, and actual submission API',async t=>{
 const app=await startArtistDemo({quiet:true});t.after(()=>app.stop());
 const request=(path,method='GET',body=null,mime='application/json',headers={})=>fetch(app.origin+path,{method,headers:{Authorization:'Bearer '+app.token,Origin:app.origin,...(body===null?{}:{'Content-Type':mime}),...headers},body:body===null?undefined:mime==='application/json'?JSON.stringify(body):body});
 assert.equal((await fetch(app.origin+'/')).status,200);
 assert.equal((await fetch(app.origin+'/api/dashboard')).status,401);
 assert.equal((await request('/api/releases','POST',{title:'Wrong origin'},'application/json',{Origin:'https://example.test'})).status,403);
 assert.equal((await request('/api/reviewer/approve','POST',{})).status,404);
 let response=await request('/api/releases','POST',{title:'Demo'});assert.equal(response.status,201);const r=await response.json(),base='/api/releases/'+r.id;
 response=await request(base+'/tracks','POST',{title:'Song'});assert.equal(response.status,201);const track=(await response.json()).tracks[0];
 assert.equal((await request(base+'/tracks/'+track.id+'/audio','PUT',wav(),'audio/wav')).status,200);
 assert.equal((await request(base+'/evidence','PUT',pdf,'application/pdf')).status,200);
 response=await request(base+'/submit','POST',{rightsDeclared:true});assert.equal(response.status,200);assert.equal((await response.json()).status,'submitted');
 const dashboard=await (await request('/api/dashboard?month=2027-01')).json();assert.equal(dashboard.releases[0].status,'submitted');assert.deepEqual(dashboard.estimatedTotals,[]);
 assert.equal((await request('/private-files')).status,404);
});
