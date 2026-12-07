// Run: node scripts/soundlab-v498-tone.test.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('../assets/seyveo-soundlab-runtime.js',import.meta.url),'utf8');
new vm.Script(source);
const start=source.indexOf('function directorToneTarget(');
assert.ok(start>=0);
const end=source.indexOf('\n}',start);
assert.ok(end>start);
const cases=`
const ctx={count:12,stable:6,trend:[-12,0]},rich={...ctx,trend:[18,0]},waiting={...ctx,count:3};
let n=0;const check=(x,m)=>{if(!x)throw Error(m);n++};
check(directorToneTarget(1,0,5,waiting,[0,0],false)===0,'wait for evidence');
check(directorToneTarget(1,0,5,ctx,[0,0],false)===1,'bounded bass lift');
check(directorToneTarget(1,0,5,rich,[0,0],false)===0,'no bass cut on rich recording');
check(directorToneTarget(5,0,10,ctx,[0,0],false)===-.8,'vocal cut limit');
check(directorToneTarget(8,0,10,ctx,[0,0],false)===-1.2,'treble cut limit');
check(directorToneTarget(5,0,1,ctx,[0,0],false)===0,'no correction for slight peak');
check(directorToneTarget(1,0,5,ctx,[3,0],true)===-.5,'bounded microphone correction');
check(directorToneTarget(1,2,5,waiting,[0,0],false)===2,'preserve preference during analysis');
return n;`;
assert.equal(new Function('const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));'+source.slice(start,end+2)+'\n'+cases)(),8);
console.log('V498: 8 musical tone checks passed');
