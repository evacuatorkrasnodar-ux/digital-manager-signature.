import fs from 'node:fs';
import vm from 'node:vm';
const runtime=fs.readFileSync(new URL('../assets/seyveo-soundlab-runtime.js',import.meta.url),'utf8');
new vm.Script(runtime);

const get=n=>{const i=runtime.indexOf('function '+n+'(');if(i<0)throw Error(n);return runtime.slice(i,runtime.indexOf('\n}',i)+2)};
const run=new Function(['preservationBudget','preservationRegion','preservationCuts','preservationBroad','preservationResonanceLimit','preservationSummary'].map(get).join('\n')+'\n'+`
let n=0;const check=(v,m)=>{if(!v)throw Error(m);n++};const near=(a,b)=>Math.abs(a-b)<1e-9;
const d={ready:true,env:'car',room:true,dynamic:false,strategy:'refine',confidence:{level:'high'},complete:{eqMultiplier:1},textureChange:.1,predictiveRisk:.1,structureRisk:0};
const b=preservationBudget(d);
check(b.total===1.5&&b.bass===.2,'full authorized budget');
for(const env of ['hifi','cinema','headphones','studio'])check(preservationBudget({...d,env}).bass===0,'no guessed bass correction '+env);
check(preservationBudget({...d,room:false}).bass===0,'no microphone evidence');
for(const q of [{...d,dynamic:true},{...d,strategy:'observe'},{...d,structureRisk:.5}])check(near(preservationBudget(q).total,.9),'cautious budget');
check(near(preservationBudget({...d,complete:{eqMultiplier:.35}}).total,.525),'honors confidence plan');
for(const q of [null,{...d,ready:false},{...d,strategy:'protect'},{...d,complete:{eqMultiplier:NaN}},{...d,complete:{eqMultiplier:2}},{...d,confidence:{level:'insufficient'}},{...d,textureChange:-1}])check(preservationBudget(q).total===0,'invalid authority');
const hz=[31,125,250,1000,3000,3500,4000,16000],cuts=hz.map(()=>8);
const broad=preservationCuts(hz,cuts,b,'broad'),fine=preservationCuts(hz,cuts,b,'fine');
const rhz=[200,1000,5000],res=rhz.map(h=>preservationResonanceLimit(h,b,rhz.length));
for(const [region,cap] of Object.entries(b).filter(([k])=>k!=='total')){
 const sum=hz.reduce((a,h,i)=>a+(preservationRegion(h)===region?broad[i]+fine[i]:0),0)+rhz.reduce((a,h,i)=>a+(preservationRegion(h)===region?res[i]:0),0);
 check(sum<=cap+1e-9,'combined region '+region);
}
check([...broad,...fine,...res].reduce((a,v)=>a+v,0)<=b.total+1e-9,'combined total');
for(const family of ['broad','fine','resonance']){const c=preservationCuts(hz,[.01,-1,NaN,0,.01,0,.01,.01],b,family);check(c.every((v,i)=>v>=0&&v<=(Number.isFinite([.01,-1,NaN,0,.01,0,.01,.01][i])?Math.max(0,[.01,-1,NaN,0,.01,0,.01,.01][i]):0)),'never increases '+family)}
check(preservationCuts(hz,cuts,b,'unknown').every(v=>v===0),'unknown family');
check(preservationCuts(hz,cuts,null,'broad').every(v=>v===0),'missing budget');
check(preservationCuts(hz,cuts,{...b,total:NaN},'fine').every(v=>v===0),'malformed budget');
const ref=[-2,3,0,-1,1,2,-3,4],target=ref.map((v,i)=>i===1?v+4:v-4);
const result=preservationBroad(ref,target,hz,b);
check(result[1]===ref[1]&&result.every((v,i)=>v<=ref[i]&&v>=Math.min(target[i],ref[i])),'preserves reference and denies boost');
check(preservationBroad(ref,target,hz,null).every((v,i)=>v===ref[i]),'missing budget preserves reference');
check(preservationResonanceLimit(1000,b,0)===0,'invalid resonance count');
check(preservationResonanceLimit(NaN,b,3)===0,'invalid resonance frequency');
check(preservationSummary({t:1000,preservation:b},1000).includes('не измеренная АЧХ'),'honest report');
check(preservationSummary({t:1000,preservation:b},1501).includes('нет свежего'),'stale report');
for(const env of ['car','hifi','cinema','headphones','studio'])for(const strategy of ['observe','preserve','refine'])for(const eqMultiplier of [0,.2,.65,1]){
 const budget=preservationBudget({...d,env,strategy,complete:{eqMultiplier}});
 const sum=preservationCuts(hz,cuts,budget,'broad').reduce((a,v)=>a+v,0)+preservationCuts(hz,cuts,budget,'fine').reduce((a,v)=>a+v,0)+rhz.reduce((a,h)=>a+preservationResonanceLimit(h,budget,3),0);
 check(sum<=budget.total+1e-9,'bounded matrix '+env+' '+strategy+' '+eqMultiplier);
}
return n;
`);
const count=run();
for(const anchor of ['adaptiveMusicDecision.preservation=d.preservation','preservationBroad(reference,naturalTarget,freqs,d.preservation)','preservationCuts(studio31ExtraFreqs,bounded.map','preservationResonanceLimit(r.hz,d?.preservation,resonanceTracks.length)','preservationSummary(d,performance.now())'])if(!runtime.includes(anchor))throw Error('Missing '+anchor);

console.log('V597: '+count+' preservation budget checks passed');
