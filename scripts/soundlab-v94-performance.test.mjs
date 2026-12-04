import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('../assets/seyveo-soundlab-runtime.js',import.meta.url),'utf8');
new vm.Script(source);
const context=vm.createContext({});
for(const name of ['studioSetProp','studioSameCurve']){const line=source.split('\n').find(l=>l.startsWith('function '+name+'('));assert.ok(line);vm.runInContext(line,context);}
const {studioSetProp:set,studioSameCurve:same}=context;
let writes=0,v=false;const node={get disabled(){return v},set disabled(x){writes++;v=x}};
assert.equal(set(node,'disabled',false),false);assert.equal(writes,0);assert.equal(set(node,'disabled',true),true);assert.equal(writes,1);assert.equal(set(node,'disabled',true),false);assert.equal(writes,1);
assert.equal(same(null,[0]),false);assert.equal(same([0],[0,1]),false);assert.equal(same([0,1],[0,1]),true);assert.equal(same([0,1],[0,2]),false);
assert.ok(source.includes('t-lastAdvice>250'));assert.ok(source.includes('acousticEngineTick(t,data)'));assert.ok(source.includes('studioEqPaint=null;studioIdleUntil=0'));
console.log('V94 presentation cache checks passed');
