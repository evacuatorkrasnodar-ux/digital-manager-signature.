import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {readFile} from 'node:fs/promises';
import {createLocalPipeTransport} from '../src/native-pipe-transport.mjs';
import {createSignatureNativeSession,translateSignature,readNativeSpectrum,SIGNATURE_BANDS} from '../src/signature-native-session.mjs';
import {stageRuntime} from '../src/stage-signature-runtime.mjs';
const snap={bypass:false,preamp:0,bands:[{hz:1000,gain:3,q:4.318,type:'peaking'}],compressor:{enabled:false,threshold:-24,ratio:3,attack:10,release:150},width:120,balance:0};
test('native translation preserves fixed-band gain and distinguishes unsupported filter shapes',()=>{
 assert.equal(translateSignature(snap,SIGNATURE_BANDS).gains[1000],3);
 const r=translateSignature({...snap,bands:[{hz:1000,gain:12,q:1.35,type:'peaking'},{hz:63,gain:3,q:1,type:'lowshelf'}]},SIGNATURE_BANDS);
 assert.deepEqual(r.gains,{1000:6});assert.equal(r.warnings.length,3);
 const bypass=translateSignature({...snap,bypass:true,nativeBassDb:3,nativeSpace:20},SIGNATURE_BANDS);
 assert.equal(bypass.enabled,false);assert.equal(bypass.effects.bassDb,0);assert.equal(bypass.stage.width,100);
});
test('native playback ownership blocks all requests, and commands are serialized',async()=>{
 let owned=false,calls=[];
 const state={protocol:1,ok:true,mode:'direct-playback',eqEnabled:true,requestedRevision:0,appliedRevision:0,availableBands:SIGNATURE_BANDS,gains:{},capabilities:{eq:true,bass:true,compressor:true,stereoStage:true,spectrum:true},spectrum:Array(31).fill(-40),sampleRate:48000};
 const s=createSignatureNativeSession({transport:async r=>{calls.push(r.command);return state},ownsNativePlayback:()=>owned});
 await assert.rejects(s.apply(snap));assert.equal(calls.length,0);
 owned=true;const results=await Promise.all([s.apply(snap),s.apply(snap)]);
 assert.deepEqual(calls,['status','setProfile','setEffects','setStage','setEnabled','status']);
 assert.equal(results[0].spectrum.source,'native-output-fft');s.close();await assert.rejects(s.status());
 assert.equal(readNativeSpectrum({...state,spectrum:[1]}),null);
});
test('pipe transport uses only explicit bounded local session',async()=>{
 let path,body;
 const transport=createLocalPipeTransport('seyveo-audio-'+'a'.repeat(32),{platform:'win32',connect:opts=>{
   path=opts.path;const s=new EventEmitter();s.destroy=()=>{};s.write=x=>{body=x;queueMicrotask(()=>s.emit('data',Buffer.from('{"ok":true}\n')))};
   queueMicrotask(()=>s.emit('connect'));return s;
 }});
 assert.deepEqual(await transport({protocol:1,command:'status'}),{ok:true});
 assert.equal(path,'\\\\.\\pipe\\seyveo-audio-'+'a'.repeat(32));assert.equal(JSON.parse(body).command,'status');
 assert.throws(()=>createLocalPipeTransport('bad',{platform:'win32'}));
});
test('desktop runtime snapshot hook stages actual existing Sound Lab source without editing it',async()=>{
 const source=await readFile(new URL('../../assets/seyveo-soundlab-runtime.js',import.meta.url),'utf8');
 const staged=stageRuntime(source);
 assert.notEqual(staged,source);assert.ok(staged.includes('seyveoReadNativeSignature'));assert.ok(staged.includes('function nativeSignatureSnapshot()'));
 assert.ok(!source.includes('seyveoReadNativeSignature'));assert.throws(()=>stageRuntime('invalid'));
 new Function(staged);
});
