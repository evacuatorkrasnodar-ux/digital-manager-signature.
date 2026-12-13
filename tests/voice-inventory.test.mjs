import assert from 'node:assert/strict';
import {createVoiceInventory} from '../server/voice-inventory.mjs';
import {createReadyVoiceInventory} from '../assets/ready-voice-inventory.mjs';
const a='Привет!',b='Добрый день!',c='Шутка.';
const make=(overrides={})=>{
 const reads=[];const cache={approved:async()=>true,readPreparedClip:async p=>{reads.push(p);return p===a?new Uint8Array(44):null},...overrides};
 const server=createVoiceInventory({cache,personality:{hello:[a,a,b,'неизвестно'],joke:[c],musicStart:[a]},isFixedVoicePhrase:p=>[a,b,c].includes(p)});
 return {server,reads};
};
const checks=[
 ['only verified clips',async()=>{const {server,reads}=make();const r=await server.read();assert.deepEqual(r.groups.hello,[a]);assert.deepEqual(r.groups.joke,[]);assert.equal(r.groups.musicStart,undefined);assert.deepEqual(reads,[a,b,c])}],
 ['unapproved reference blocks all reads',async()=>{const {server,reads}=make({approved:async()=>false});assert.equal((await server.read()).approved,false);assert.equal(reads.length,0)}],
 ['reference removed during scan',async()=>{let n=0;const {server}=make({approved:async()=>++n===1});assert.equal((await server.read()).approved,false)}],
 ['corrupt clip skipped',async()=>{const {server}=make({readPreparedClip:async()=>{throw Error('corrupt')}});assert.deepEqual((await server.read()).groups.hello,[])}],
 ['duplicate scans coalesce',async()=>{const {server,reads}=make();const p=server.read();assert.equal(server.read(),p);await p;assert.equal(reads.length,3)}],
 ['client fails closed',()=>{const i=createReadyVoiceInventory();assert.equal(i.isReady(a),false);assert.equal(i.update({version:1,approved:false,groups:{hello:[a]}}),false);assert.equal(i.isReady(a),false)}],
 ['client only accepts approved known groups',()=>{const i=createReadyVoiceInventory();i.update({version:1,approved:true,groups:{hello:[a],unknown:[b]}});assert.equal(i.isReady(a),true);assert.equal(i.isReady(b),false)}],
 ['inventory refresh clears stale readiness',()=>{const i=createReadyVoiceInventory();i.update({version:1,approved:true,groups:{hello:[a]}});i.update({version:1,approved:true,groups:{hello:[b]}});assert.equal(i.isReady(a),false);assert.equal(i.isReady(b),true)}],
 ['router retains object reference',()=>{const i=createReadyVoiceInventory(),p=i.personality;i.update({version:1,approved:true,groups:{hello:[a]}});assert.deepEqual(p.hello,[a]);i.clear();assert.equal(p.hello,undefined)}]
];
for(const [name,fn] of checks){await fn();console.log('PASS '+name)}
console.log(checks.length+'/'+checks.length+' PASS');
