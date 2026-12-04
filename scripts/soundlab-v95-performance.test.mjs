import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');
const s=read('assets/seyveo-soundlab-runtime.js'),sig=read('assets/seyveo-signature-r162.js');
new vm.Script(s);new vm.Script(sig);
const ctx=vm.createContext({});const fn=s.split('\n').find(l=>l.trim().startsWith('function ngMotionProgress('));assert.ok(fn);vm.runInContext(fn,ctx);
const p=ctx.ngMotionProgress;for(const fps of [2,5,15,30,60,120])for(const duration of [1750,2400]){const dt=1000/fps,start=1000;let t=start;while(p(t,start,duration)<1)t+=dt;assert.ok(t-start>=duration&&t-start<=duration+dt+.001)}
assert.equal(p(900,1000,2400),0);assert.equal(p(2200,1000,2400),.5);assert.equal(p(4000,1000,2400),1);
assert.ok(!s.includes('elapsed+=frameInterval;last=now'));assert.ok(s.includes('ngRequestFloor(v)'));assert.ok(sig.includes("dataset.svGaragePriority==='true'&&budget>=50"));assert.ok(s.includes('acousticEngineTick(t,data)'));
console.log('V95 timing and presentation checks passed');
