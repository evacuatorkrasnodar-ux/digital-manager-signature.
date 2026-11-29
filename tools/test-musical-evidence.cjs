/* Deterministic local regression signals; not a real-music accuracy benchmark. */
'use strict';
const assert=require('node:assert/strict');
const api=require('../assets/seyveo-audio-analysis.js');
const rate=12000,length=rate*36;
function buffer(bpm,tail=0,kind=0){
 const period=60/bpm,notes=kind===1?[[48,52,55],[53,57,60],[55,59,62],[48,52,55]]:kind===2?[[45,48,52],[50,53,57],[52,55,59],[45,48,52]]:null;
 const x=Float32Array.from({length},(_,i)=>{const t=i/rate,b=(t+.001)%period;if(t>=36-tail)return 0;let v=.45*Math.exp(-b*35)*Math.sin(2*Math.PI*75*b);if(notes){for(const n of notes[Math.floor(t/(period*4))%4])v+=.12*Math.sin(2*Math.PI*440*2**((n-69)/12)*t)}else v+=.05*Math.sin(2*Math.PI*220*t);return v});
 return {sampleRate:rate,length,duration:36,numberOfChannels:1,getChannelData:()=>x};
}
for(const bpm of [85,100,120,132,169]){
 const p=api.profile(buffer(bpm));
 for(const edge of [p.head,p.tail]){assert.ok(Math.abs(edge.bpm-bpm)<1);assert.ok(edge.confidence>=.60);}
 assert.equal(p.keyHead.root,null,'single pitch is not a key');
}
const tail=api.profile(buffer(132,8));
assert.ok(Math.abs(tail.tail.bpm-132)<1&&tail.tail.confidence>=.60);
assert.ok(tail.tailSilence.seconds>7);
for(const [kind,root,mode] of [[1,0,'major'],[2,9,'minor']]){
 const p=api.profile(buffer(120,0,kind));assert.equal(p.keyHead.candidateRoot,root);assert.equal(p.keyHead.candidateMode,mode);
}
assert.equal(api.transition({bpm:169,tempoConfidence:.25},{bpm:80,tempoConfidence:.25}),5.5);
assert.equal(api.beatPlan({tail:{bpm:120,confidence:.3}},{head:{bpm:120,confidence:.3}},30,5),null);
console.log('Musical evidence regression tests passed');
