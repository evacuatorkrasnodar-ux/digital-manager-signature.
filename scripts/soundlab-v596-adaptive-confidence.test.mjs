import fs from 'node:fs';
import vm from 'node:vm';
const runtime=fs.readFileSync(new URL('../assets/seyveo-soundlab-runtime.js',import.meta.url),'utf8');
new vm.Script(runtime);

const get=n=>{const i=runtime.indexOf('function '+n+'(');if(i<0)throw Error(n);return runtime.slice(i,runtime.indexOf('\n}',i)+2)};
const run=new Function(['adaptiveConfidence','confidenceSoundPlan','adaptiveConfidenceReport','autonomousSoundPlan','masterSoundPlan','verifyIntelligencePlan','completeIntelligenceStage'].map(get).join('\n')+'\n'+`
let n=0;const check=(v,m)=>{if(!v)throw Error(m);n++};
const x={t:5000,context:{t:5000,count:20,stable:12},music:{seconds:4.5,variation:3,structure:'steady'},decision:{ready:true,dynamic:false,textureChange:.1,predictiveRisk:.1,structureRisk:0},forecast:{mode:'clear'}};
check(adaptiveConfidence(x).level==='high','high evidence');
for(const context of [{...x.context,count:12,stable:8},{...x.context,stable:6}])check(adaptiveConfidence({...x,context}).level==='medium','moderate context');
for(const music of [{...x.music,seconds:3},{...x.music,variation:6},{...x.music,structure:'unknown'}])check(adaptiveConfidence({...x,music}).level==='medium','moderate music');
for(const decision of [{...x.decision,dynamic:true},{...x.decision,textureChange:.5},{...x.decision,predictiveRisk:.7},{...x.decision,structureRisk:1}])check(adaptiveConfidence({...x,decision}).level==='low','risk');
for(const mode of ['watch','hold'])check(adaptiveConfidence({...x,forecast:{mode}}).level==='low','forecast '+mode);
check(adaptiveConfidence({...x,music:{...x.music,variation:10}}).level==='low','dynamic music');
for(const y of [null,{...x,forecast:{mode:'unknown'}},{...x,t:5501},{...x,t:4999},{...x,context:null},{...x,context:{...x.context,count:7}},{...x,context:{...x.context,stable:3}},{...x,context:{...x.context,stable:21}},{...x,music:{...x.music,seconds:2}},{...x,music:{...x.music,variation:NaN}},{...x,decision:{...x.decision,ready:false}},{...x,decision:{...x.decision,textureChange:1.1}}])check(adaptiveConfidence(y).level==='insufficient','invalid evidence');
const base={state:'stable',risk:.2,eqMultiplier:.8,spatialMultiplier:.5,compressionMultiplier:.6,learningAllowed:true},master={valid:true,env:'hifi',restraint:.8};
const p=masterSoundPlan(autonomousSoundPlan(base,{mode:'refine'}),master);
for(const [level,scale,learning] of [['low',.35,false],['medium',.65,false],['high',1,true]]){
 const q=confidenceSoundPlan(p,{level,scale,learning},'refine');
 for(const k of ['eqMultiplier','spatialMultiplier','compressionMultiplier'])check(q[k]===p[k]*scale,'scaled '+level+' '+k);
 check(q.learningAllowed===learning,'learning '+level);
 check(verifyIntelligencePlan(base,q,master,'refine')===q,'verified '+level);
}
for(const c of [null,{level:'insufficient',scale:0},{level:'high',scale:2},{level:'unknown',scale:1}]){const q=confidenceSoundPlan(p,c,'refine');check(q.state==='waiting'&&!q.learningAllowed&&q.eqMultiplier===0,'fail closed')}
const protect=masterSoundPlan(autonomousSoundPlan(base,{mode:'protect'}),master),held=confidenceSoundPlan(protect,null,'protect');
check(held.eqMultiplier===protect.eqMultiplier&&!held.learningAllowed,'protection retained');
check(completeIntelligenceStage('ready',{exclusive:false,signal:true,slot:'hifi',sessionSlot:'hifi',decision:{env:'hifi',master,strategy:'protect',complete:held}})==='protection','prior veto');
check(!confidenceSoundPlan({...p,learningAllowed:false},{level:'high',scale:1,learning:true},'refine').learningAllowed,'no learning authority expansion');
check(adaptiveConfidenceReport({t:5000,confidence:{level:'high'}},5000).includes('высокая'),'report high');
check(adaptiveConfidenceReport({t:5000,confidence:{level:'high'}},5501).includes('недостаточно'),'report stale');
return n;
`);
const count=run();
for(const anchor of ['d.confidence=adaptiveConfidence({t,context:acousticContext','d.complete=confidenceSoundPlan(d.complete,d.confidence,rememberedStrategy)','d.strategy=rememberedStrategy;d.complete=verifyIntelligencePlan','adaptiveConfidenceReport(d,performance.now())'])if(!runtime.includes(anchor))throw Error('Missing '+anchor);

console.log('V596: '+count+' adaptive confidence checks passed');
