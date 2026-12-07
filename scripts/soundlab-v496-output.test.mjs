// Run: node scripts/soundlab-v496-output.test.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('../assets/seyveo-soundlab-runtime.js',import.meta.url),'utf8');
new vm.Script(source);
const names=['studioHeadroom','studioPlaybackHeadroom','protectionInitial','protectionStep','studioPlaybackProtectionStep','protectedOutputGain'];
function extract(name){
 const p=source.indexOf('function '+name+'(');
 if(p<0)throw Error(name);
 const start=source.indexOf('{',p);let depth=1;
 for(let i=start+1;i<source.length;i++){
  if(source[i]==='{')depth++;
  if(source[i]==='}'&&!--depth)return source.slice(p,i+1);
 }
 throw Error('Unclosed '+name);
}
const cases=`
let count=0;const check=(x,msg)=>{if(!x)throw Error(msg);count++};const close=(a,b)=>Math.abs(a-b)<1e-8;
check(studioPlaybackHeadroom(12,0,true,false,0,true).auto===3,'guard reserves at most 3 dB');
check(studioPlaybackHeadroom(12,0,true,false,0,false).auto===13,'fallback retains theoretical margin');
check(studioPlaybackHeadroom(12,4,true,true,0,true).actual===0,'bypass ignores preamp');
check(studioPlaybackHeadroom(12,4,false,false,0,true).actual===4,'manual unprotected preamp');
check(studioPlaybackHeadroom(0,0,true,false,6,true).auto===0,'volume reserve prevents needless cut');
check(close(protectedOutputGain(100,6),10**(-6/20)),'output gain maps dB');
let state=protectionInitial();state=studioPlaybackProtectionStep(state,.7,-6,0);state=studioPlaybackProtectionStep(state,.7,-6,800);check(state.attenuation>0,'sustained limiter activity increases protection');
let cut=state.attenuation;state=studioPlaybackProtectionStep(state,.5,0,1800);state=studioPlaybackProtectionStep(state,.5,0,4400);check(state.attenuation<cut,'clean signal recovers');
state=protectionInitial();for(let t=0;t<20000;t+=1000)state=studioPlaybackProtectionStep(state,1.2,-12,t);check(state.attenuation===12,'attenuation capped');
check(studioPlaybackProtectionStep(state,NaN,0,21000)===state,'reject invalid peak');
return count;`;
assert.equal(new Function(names.map(extract).join('\n')+'\n'+cases)(),10);
console.log('V496: 10 output protection checks passed');
