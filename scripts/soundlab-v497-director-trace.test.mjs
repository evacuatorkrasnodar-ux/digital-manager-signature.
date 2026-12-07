// Run: node scripts/soundlab-v497-director-trace.test.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('../assets/seyveo-soundlab-runtime.js',import.meta.url),'utf8');
new vm.Script(source);
function extract(name){
 const p=source.indexOf('function '+name+'(');
 if(p<0)throw Error(name);
 const start=source.indexOf('{',p);let depth=1;
 for(let i=start+1;i<source.length;i++){
  if(source[i]==='{')depth++;
  if(source[i]==='}'&&!--depth)return source.slice(p,i+1);
 }
 throw Error(name);
}
const cases=`
let n=0;const check=(v,m)=>{if(!v)throw Error(m);n++};
const coarse=Array(10).fill(0);coarse[1]=1.2;
const base=Array(10).fill(0);base[1]=.5;
const params=Array.from({length:10},(_,i)=>({hz:100*(i+1)}));
const fine=Array.from({length:21},(_,i)=>({hz:1050+i*100,gain:-.2}));
let a=directorTraceBands(true,coarse,base,params,fine);
check(a.length===31,'31 bands');
check(a[1].hz===200&&Math.abs(a[1].db-.7)<1e-8,'broad correction');
check(a[10].db===-.2,'fine correction');
check(directorTraceBands(true,coarse,base,params,[]).length===10,'10 bands');
check(directorTraceBands(false,coarse,base,params,fine).length===0,'inactive');
let acousticContext={},liveSpectrumTrend=[],studio31Trend=[];
resetAcousticContext();
check(acousticContext===null&&liveSpectrumTrend===null&&studio31Trend===null,'reset all trends');
return n;`;
assert.equal(new Function(extract('directorTraceBands')+'\n'+extract('resetAcousticContext')+'\n'+cases)(),6);
assert.ok(source.includes("['pause','ended','emptied','seeking','loadstart']"));
assert.ok(source.includes("audio.addEventListener('playing',()=>{if(intelligenceActive){resetAcousticContext();liveStarted=performance.now()}})"));
console.log('V497: director trace and playback reset checks passed');
