import fs from 'node:fs';
import vm from 'node:vm';
const runtime=fs.readFileSync(new URL('../assets/seyveo-soundlab-runtime.js',import.meta.url),'utf8');
new vm.Script(runtime);

const get=(name)=>{const start=runtime.indexOf('function '+name+'(');if(start<0)throw Error('Missing '+name);const end=runtime.indexOf('\n}',start);if(end<0)throw Error('Unclosed '+name);return runtime.slice(start,end+2)};
const names=['directorDecisionStage','completeIntelligenceStage','supremeSoundStage','directorStage','masterSoundContext','masterSoundPlan','autonomousSoundStep','autonomousSoundPlan'];
const exercise= new Function(names.map(get).join('\n')+ '\n' + `
let intelligenceActive=true,bypass=false,roomTest=false,directorSelfControl=null,directorQuality=null,sceneTestContext=false,voiceComparison=false,tastePreview=false,voiceMotion=false;
let signal=true,slot='hifi',intelligenceSnapshot={slot},supremeGuard={t:3000,mode:'clear'},adaptiveMusicDecision=null;
const memorySlot=()=>slot,studioSignalActive=()=>signal,mainMusic=()=>null,directorTransition=()=>false;
let count=0;const eq=(a,b,m)=>{if(a!==b)throw Error(m+': '+a+' != '+b);count++};
const base={state:'stable',risk:.1,eqMultiplier:.6,spatialMultiplier:.4,compressionMultiplier:.3,learningAllowed:true};
let state=null;for(let t=0;t<=3000;t+=250)state=autonomousSoundStep(state,{t,plan:base,peak:.5,reduction:0,attenuation:0,blocked:false});
eq(state.mode,'refine','stable evidence enables refinement');
const mk=(env='hifi',key=env,profile=null)=>({ready:true,t:3000,transition:false,env,strategy:state.mode,master:masterSoundContext(profile,null,env,key,key),complete:masterSoundPlan(autonomousSoundPlan(base,state),masterSoundContext(profile,null,env,key,key))});
adaptiveMusicDecision=mk();
eq(directorStage(3000),'ready','complete valid pipeline');
for(const [env,key] of [['car','cls'],['car','x5'],['hifi','hifi'],['cinema','cinema'],['headphones','headphones'],['studio','studio']]){
 slot=key;intelligenceSnapshot={slot:key};adaptiveMusicDecision=mk(env,key);
 eq(directorStage(3000),'ready','matching scope '+key);
 slot=key+'-changed';eq(directorStage(3000),'telemetry','scope change '+key);
}
slot='hifi';intelligenceSnapshot={slot};adaptiveMusicDecision=mk();
for(const [name,set,expected] of [
 ['disabled',v=>intelligenceActive=!v,'inactive'],['bypass',v=>bypass=v,'inactive'],['measurement',v=>roomTest=v,'inactive'],
 ['recovery',v=>directorSelfControl=v?{held:true}:null,'recovery'],['quality',v=>directorQuality=v?{held:true}:null,'quality'],
 ['scene',v=>sceneTestContext=v,'inactive'],['A/B',v=>voiceComparison=v,'inactive'],['preview',v=>tastePreview=v,'inactive'],['motion',v=>voiceMotion=v,'inactive'],
 ['signal',v=>signal=!v,'telemetry']]){
 set(true);eq(directorStage(3000),expected,name);set(false);eq(directorStage(3000),'ready',name+' released');
}
eq(directorStage(3000,adaptiveMusicDecision,true),'transition','mix transition');
eq(directorStage(4500),'waiting','decision stale');eq(directorStage(2999),'waiting','future decision');
supremeGuard={t:2249,mode:'clear'};eq(directorStage(3000),'telemetry','guard stale');
supremeGuard={t:3000,mode:'protection'};eq(directorStage(3000),'protection','guard veto');supremeGuard={t:3000,mode:'clear'};
const unsafe=autonomousSoundStep(state,{t:3250,plan:base,peak:.99,reduction:0,attenuation:0,blocked:false});
eq(unsafe.mode,'protect','high peak protection');eq(autonomousSoundPlan(base,unsafe).learningAllowed,false,'no learning under protection');
adaptiveMusicDecision={...mk(),strategy:unsafe.mode,complete:autonomousSoundPlan(base,unsafe)};
eq(directorStage(3000),'protection','protect strategy reaches shared gate');
const gap=autonomousSoundStep(state,{t:5000,plan:base,peak:.5,reduction:0,attenuation:0,blocked:false});eq(gap.mode,'observe','gap resets evidence');
eq(autonomousSoundPlan(base,gap).learningAllowed,false,'no learning after gap');
const mixed=mk('hifi','hifi',{learningConfidence:'mixed',learningWeight:.5});eq(mixed.complete.eqMultiplier,base.eqMultiplier*.8,'mixed profile restrains correction');
const mismatch=masterSoundContext(null,null,'car','cls','x5');eq(mismatch.valid,false,'different cars invalid');eq(masterSoundPlan(base,mismatch).learningAllowed,false,'scope invalid learning denied');
eq(masterSoundPlan(base,mismatch).eqMultiplier,0,'scope invalid EQ denied');
return count;
`);
const count=exercise();

console.log('V592: '+count+' coordinated runtime policy checks passed');
