import fs from 'node:fs';
import vm from 'node:vm';
const runtime=fs.readFileSync(new URL('../assets/seyveo-soundlab-runtime.js',import.meta.url),'utf8');
new vm.Script(runtime);

const get=n=>{const i=runtime.indexOf('function '+n+'(');if(i<0)throw Error(n);return runtime.slice(i,runtime.indexOf('\n}',i)+2)};
const run=new Function(['predictiveLoadForecast','predictiveLoadStrategy','predictiveLoadReport','autonomousSoundPlan','masterSoundPlan','verifyIntelligencePlan','completeIntelligenceStage'].map(get).join('\n')+'\n'+`
let n=0;const check=(v,m)=>{if(!v)throw Error(m);n++};
const samples=(peaks,limits=[0,0,0,0],attenuation=0)=>peaks.map((peak,i)=>({t:1000+250*i,peak,limited:limits[i],attenuation}));
const f=(p,l,a)=>predictiveLoadForecast(samples(p,l,a),1750);
check(f([.4,.4,.4,.4]).mode==='clear','stable');
check(f([.8,.82,.86,.92]).mode==='hold','rising peak');
check(f([.5,.5,.5,.5],[.05,.15,.25,.5]).mode==='hold','rising limiter');
check(f([.8,.8,.8,.93]).mode==='watch','single peak not extrapolated');
check(f([.96,.94,.93,.91]).mode==='clear','falling peak');
check(f([.7,.73,.77,.82]).mode==='clear','below warning threshold');
check(f([.7,.74,.79,.84]).mode==='watch','moderate trend');
check(f([.5,.5,.5,.5],[.4,.4,.4,.4]).mode==='watch','limiter headroom');
check(f([.5,.5,.5,.5],undefined,.25).mode==='watch','attenuation headroom');
const good=samples([.8,.82,.86,.92]);
for(const [a,t] of [[null,1750],[good.slice(1),1750],[good,1749],[good,2101],[good,NaN],[good.map((s,i)=>i===1?{...s,t:1000}:s),1750],[good.map((s,i)=>i===3?{...s,peak:NaN}:s),1750],[good.map((s,i)=>i===3?{...s,limited:-.1}:s),1750],[good.map((s,i)=>i===3?{...s,attenuation:Infinity}:s),1750],[good.map((s,i)=>i===3?{...s,peak:0}:s),1750],[good.map((s,i)=>({...s,t:1000+i*100})),1300],[good.map((s,i)=>({...s,t:1000+i*600})),2800]])check(predictiveLoadForecast(a,t).mode==='unknown','invalid evidence');
for(const s of ['refine','observe','preserve','protect']){
 check(predictiveLoadStrategy({mode:'hold'},s)==='protect','hold '+s);
 check(predictiveLoadStrategy({mode:'watch'},s)===(s==='protect'?'protect':'observe'),'watch '+s);
 check(predictiveLoadStrategy({mode:'clear'},s)===s,'clear '+s);
 check(predictiveLoadStrategy({mode:'unknown'},s)===s,'unknown '+s);
}
const base={state:'stable',risk:.2,eqMultiplier:.8,spatialMultiplier:.5,compressionMultiplier:.6,learningAllowed:true},master={valid:true,env:'hifi',restraint:1};
for(const mode of ['hold','watch']){
 const strategy=predictiveLoadStrategy({mode},'refine'),p=masterSoundPlan(autonomousSoundPlan(base,{mode:strategy}),master);
 check(verifyIntelligencePlan(base,p,master,strategy)===p,'verified '+mode);
 check(!p.learningAllowed&&p.spatialMultiplier===0,'no learning/spatial '+mode);
 const d={env:'hifi',master,strategy,complete:p};
 check(completeIntelligenceStage('ready',{exclusive:false,signal:true,slot:'hifi',sessionSlot:'hifi',decision:d})===(mode==='hold'?'protection':'ready'),'gate '+mode);
}
check(predictiveLoadReport({t:1750,loadForecast:{mode:'hold'}},1750).includes('удержание'),'report');
check(predictiveLoadReport({t:1750,loadForecast:{mode:'hold'}},2251).includes('недоступен'),'stale report');
return n;
`);
const count=run();
for(const anchor of ['d.loadForecast=predictiveLoadForecast(directorQuality?.samples,t)','predictiveLoadStrategy(d.loadForecast,autonomousSoundState.mode)','d.strategy=rememberedStrategy;d.complete=verifyIntelligencePlan','predictiveLoadReport(d,performance.now())'])if(!runtime.includes(anchor))throw Error('Missing '+anchor);

console.log('V595: '+count+' predictive load checks passed');
