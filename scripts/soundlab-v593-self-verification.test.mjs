import fs from 'node:fs';
import vm from 'node:vm';
const runtime=fs.readFileSync(new URL('../assets/seyveo-soundlab-runtime.js',import.meta.url),'utf8');
new vm.Script(runtime);

const get=n=>{const i=runtime.indexOf('function '+n+'(');if(i<0)throw Error(n);return runtime.slice(i,runtime.indexOf('\n}',i)+2)};
const run=new Function(['verifyIntelligencePlan','completeAcousticPlan','autonomousSoundPlan','masterSoundPlan','completeIntelligenceStage'].map(get).join('\n')+'\n'+`
let n=0;const check=(v,m)=>{if(!v)throw Error(m);n++};
const context={valid:true,restraint:.8,env:'hifi'};
const make=(dynamic=false,risk=.2,attenuation=0)=>completeAcousticPlan({ready:true,env:'hifi',dynamic,textureChange:risk,predictiveRisk:0,structureRisk:0},attenuation);
const base=make(),plan=(b,mode)=>masterSoundPlan(autonomousSoundPlan(b,{mode}),context);
const result=(b,p,m=context,s='refine')=>verifyIntelligencePlan(b,p,m,s);
const blocked=(p,m)=>check(p.state==='waiting'&&p.eqMultiplier===0&&p.spatialMultiplier===0&&p.compressionMultiplier===0&&!p.learningAllowed,m);
for(const s of ['observe','preserve','refine','protect']){const p=plan(base,s);check(result(base,p,context,s)===p,'valid '+s)}
for(const [b,s] of [[make(true),'preserve'],[make(false,.7),'preserve'],[make(false,.2,.6),'protect']]){const p=plan(b,s);check(result(b,p,context,s)===p,'valid '+b.state)}
const p=plan(base,'refine');
for(const extra of [{eqMultiplier:p.eqMultiplier+.01},{spatialMultiplier:p.spatialMultiplier+.01},{compressionMultiplier:p.compressionMultiplier+.01},{risk:.3},{state:'dynamic'},{eqMultiplier:NaN},{risk:Infinity},{learningAllowed:undefined}])blocked(result(base,{...p,...extra}),'malformed or over-authority '+JSON.stringify(extra));
for(const m of [null,{valid:false,restraint:.8},{valid:true,restraint:1.1},{valid:true,restraint:NaN}])blocked(result(base,p,m),'invalid master');
for(const s of ['observe','preserve','protect']){const q=plan(base,s);blocked(result(base,{...q,learningAllowed:true},context,s),'learning during '+s);blocked(result(base,{...q,spatialMultiplier:.01},context,s),'spatial during '+s)}
for(const b of [make(true),make(false,.7),make(false,.2,.6)])blocked(result(b,plan(b,'refine'),context,'refine'),'unstable refinement');
blocked(result(base,p,context,'unknown'),'unknown strategy');blocked(result(null,p),'missing base');blocked(result(base,null),'missing plan');
const denied=result(base,{...p,eqMultiplier:1});const d={env:'hifi',master:context,strategy:'refine',complete:denied};
check(completeIntelligenceStage('ready',{exclusive:false,signal:true,slot:'hifi',sessionSlot:'hifi',decision:d})==='telemetry','denied plan cannot pass runtime gate');
check(completeIntelligenceStage('ready',{exclusive:false,signal:true,slot:'hifi',sessionSlot:'hifi',decision:{...d,complete:p}})==='ready','valid plan reaches gate');
return n;
`);
const count=run();
if(!runtime.includes('d.complete=verifyIntelligencePlan(basePlan,d.complete,d.master,d.strategy);d.preservation=preservationBudget(d);d.ultimate=ultimateSoundVerification(d,')||runtime.indexOf('d.ultimate=ultimateSoundVerification(d,')>runtime.indexOf('adaptiveMusicDecision={...d,t,transition,trackMemory,personalProfile:personal}'))throw Error('Missing publication gate');

console.log('V593: '+count+' self-verification checks passed');
