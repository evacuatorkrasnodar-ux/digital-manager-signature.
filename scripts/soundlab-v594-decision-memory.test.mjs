import fs from 'node:fs';
import vm from 'node:vm';
const runtime=fs.readFileSync(new URL('../assets/seyveo-soundlab-runtime.js',import.meta.url),'utf8');
new vm.Script(runtime);

const get=n=>{const i=runtime.indexOf('function '+n+'(');if(i<0)throw Error(n);return runtime.slice(i,runtime.indexOf('\n}',i)+2)};
const run=new Function(['decisionMemoryKey','decisionMemoryRead','decisionMemoryRecord','decisionMemoryStrategy','autonomousSoundPlan','masterSoundPlan','verifyIntelligencePlan'].map(get).join('\n')+'\n'+`
let n=0;const check=(v,m)=>{if(!v)throw Error(m);n++};
const memory=new Map(),base={state:'stable',risk:.2,eqMultiplier:.8,spatialMultiplier:.5,compressionMultiplier:.6,learningAllowed:true},master={valid:true,env:'car',restraint:.8};
const d={ready:true,env:'car',master,transition:false,t:1000,strategy:'refine',complete:masterSoundPlan(autonomousSoundPlan(base,{mode:'refine'}),master)};
const x={active:true,alreadyHeld:false,held:true,exclusive:false,transition:false,signal:true,reason:'peak',t:1100,env:'car',slot:'cls',sessionSlot:'cls',decision:d};
for(const changes of [{active:false},{alreadyHeld:true},{held:false},{exclusive:true},{transition:true},{signal:false},{reason:'listener'},{reason:'unknown'},{sessionSlot:'x5'},{env:'hifi'},{t:2500},{t:999},{decision:null},{decision:{...d,transition:true}},{decision:{...d,ready:false}},{decision:{...d,strategy:'protect'}},{decision:{...d,complete:{state:'waiting'}}}])check(!decisionMemoryRecord(memory,{...x,...changes})&&memory.size===0,'reject '+JSON.stringify(changes));
check(decisionMemoryRecord(memory,x),'record real hold transition');
check(decisionMemoryRead(memory,'car','cls',1100).count===1,'first event');
check(decisionMemoryStrategy(memory,'car','cls',1200,'refine')==='observe','scope caution');
check(decisionMemoryStrategy(memory,'car','x5',1200,'refine')==='refine','different car');
check(decisionMemoryStrategy(memory,'hifi','cls',1200,'refine')==='refine','different environment');
for(const s of ['observe','preserve','protect'])check(decisionMemoryStrategy(memory,'car','cls',1200,s)===s,'retain '+s);
check(decisionMemoryStrategy(memory,'car','cls',121100,'refine')==='refine','expiry');
check(decisionMemoryRead(memory,'car','cls',1099)===null,'future event denied');
check(decisionMemoryRecord(memory,{...x,t:1300,reason:'limiter'}),'second event');
check(decisionMemoryRead(memory,'car','cls',1300).count===2,'bounded escalation');
for(let t=1400;t<=1700;t+=100)check(decisionMemoryRecord(memory,{...x,t}),'repeated event');
check(decisionMemoryRead(memory,'car','cls',1700).count===3,'max count');
const strategy=decisionMemoryStrategy(memory,'car','cls',1800,'refine'),p=masterSoundPlan(autonomousSoundPlan(base,{mode:strategy}),master);
check(verifyIntelligencePlan(base,p,master,strategy)===p,'verified cautious plan');
check(p.eqMultiplier===base.eqMultiplier*.5*master.restraint&&p.spatialMultiplier===0&&p.compressionMultiplier===0&&!p.learningAllowed,'limited authority and no learning');
for(let i=0;i<40;i++){const slot='car-test-'+i;check(decisionMemoryRecord(memory,{...x,slot,sessionSlot:slot}),'bounded entry '+i)}
check(memory.size===32&&!memory.has('car:cls'),'oldest entry evicted');
return n;
`);
const count=run();
for(const anchor of ['decisionMemoryRecord(directorDecisionMemory,{active:','const rememberedStrategy=decisionMemoryStrategy','d.strategy=rememberedStrategy;d.complete=verifyIntelligencePlan','decisionMemoryRead(directorDecisionMemory,currentSoundEnvironment()'])if(!runtime.includes(anchor))throw Error('Missing '+anchor);

console.log('V594: '+count+' decision memory checks passed');
