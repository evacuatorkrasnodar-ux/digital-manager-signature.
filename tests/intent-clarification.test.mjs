import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createLivingDialogue} from '../server/living-dialogue.mjs';
import {createIntentClarification} from '../server/intent-clarification.mjs';
const sandbox={window:{},document:{}};
vm.runInNewContext(readFileSync(new URL('../assets/seyveo-command-engine.js',import.meta.url),'utf8'),sandbox);
const understand=sandbox.window.SEYVEO_COMMAND.understand;
const gate=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};
const makeAbort=()=>{const signal={aborted:false};return {signal,abort(){signal.aborted=true}}};
function stand(overrides={}){
 let time=0;const actions=[],spoken=[],questions=[];
 const d=createLivingDialogue({understand,confirmTopics:true,now:()=>time,makeAbort,releaseMic:async()=>{},
 play:async(text)=>{spoken.push(text)},executeCommand:async(p)=>{actions.push(p);return {text:'Тестовая команда'}},
 askIntelligence:async(p)=>{questions.push(p);return {text:'Тестовый ответ'}},existingReply:async()=>({text:'Привет!'}),clarify:async()=>({text:'Уточни'}),...overrides});
 return {d,actions,spoken,questions,advance:ms=>{time+=ms}};
}
const checks=[
 ['topic asks before executing',async()=>{const {d,actions,spoken}=stand();d.open();assert.equal((await d.accept('Музыка')).route,'confirmation-request');assert.equal(actions.length,0);assert.equal(spoken[0],'Хочешь, включу музыку?')}],
 ...['да','ага','ага, давай','ну да','конечно','включай','да, пожалуйста'].map(yes=>['confirmation '+yes,async()=>{const {d,actions}=stand();d.open();await d.accept('Музыка');await d.accept(yes);assert.equal(actions.length,1);assert.equal(actions[0].intent,'music.play');await d.accept(yes);assert.equal(actions.length,1)}]),
 ...['нет','не сейчас','не надо','нет, спасибо'].map(no=>['refusal '+no,async()=>{const {d,actions}=stand();d.open();await d.accept('Музыка');assert.equal((await d.accept(no)).route,'confirmation-cancelled');await d.accept('да');assert.equal(actions.length,0)}]),
 ['radio asks and selects radio',async()=>{const {d,actions}=stand();d.open();await d.accept('Радио');await d.accept('давай');assert.equal(actions[0].intent,'radio.play')}],
 ['explicit command needs no question',async()=>{const {d,actions}=stand();d.open();await d.accept('Включи музыку');assert.equal(actions.length,1)}],
 ['topic change replaces proposal',async()=>{const {d,actions}=stand();d.open();await d.accept('Музыка');await d.accept('Радио');await d.accept('да');assert.equal(actions.length,1);assert.equal(actions[0].intent,'radio.play')}],
 ['unrelated question clears proposal',async()=>{const {d,actions}=stand();d.open();await d.accept('Музыка');await d.accept('Почему небо голубое?');await d.accept('ага');assert.equal(actions.length,0)}],
 ['expiry after 12 seconds',async()=>{const {d,actions,advance}=stand();d.open();await d.accept('Музыка');advance(12001);await d.accept('да');assert.equal(actions.length,0)}],
 ['interrupt invalidates proposal',async()=>{const {d,actions}=stand();d.open();await d.accept('Музыка');d.interrupt();await d.accept('да');assert.equal(actions.length,0)}],
 ['closed session clears proposal',async()=>{const {d,actions}=stand();d.open();await d.accept('Музыка');d.close();d.open();await d.accept('да');assert.equal(actions.length,0)}],
 ['question playback must finish first',async()=>{const g=gate(),started=gate(),{d,actions}=stand({play:()=>{started.resolve();return g.promise}});d.open();const p=d.accept('Музыка');await started.promise;assert.equal((await d.accept('да')).kind,'ignored');assert.equal(actions.length,0);g.resolve();await p;await d.accept('да');assert.equal(actions.length,1)}],
 ['failed question never arms proposal',async()=>{const {d,actions}=stand({play:async()=>{throw Error('audio')}});d.open();assert.equal((await d.accept('Музыка')).kind,'error');d.open();await d.accept('да');assert.equal(actions.length,0)}],
 ['different clarification phrasing',async()=>{const {d,spoken}=stand();d.open();await d.accept('Музыка');await d.accept('нет');await d.accept('Музыка');assert.notEqual(spoken[0],spoken[2])}],
 ['name prefix',async()=>{const {d,actions}=stand();d.open();await d.accept('Сэйви, музыка');await d.accept('Сэйви, давай');assert.equal(actions.length,1)}],
 ['unsupported topic is not a fabricated command',async()=>{const {d,actions}=stand({topics:{браузер:{intent:'fake',text:'открой браузер',questions:['Открыть?']}}});d.open();await d.accept('браузер');await d.accept('да');assert.equal(actions.length,0)}],
 ['custom validated topic works',async()=>{const {d,actions}=stand({topics:{песня:{intent:'music.play',text:'включи музыку',questions:['Поставить песню?']}}});d.open();await d.accept('песня');await d.accept('да');assert.equal(actions.length,1)}],
 ['negation not confirmation',async()=>{const {d,actions}=stand();d.open();await d.accept('Музыка');await d.accept('да нет');assert.equal(actions.length,0)}],
 ['ordinary yes without proposal does nothing',async()=>{const {d,actions}=stand();d.open();await d.accept('да');assert.equal(actions.length,0)}]
];
checks.push(['confirmation is armed before listening resumes',async()=>{
 let dialogue,next,armed=false;
 const {d,actions}=stand({onPhase:p=>{
  if(p==='listening'&&armed){armed=false;next=dialogue.accept('Да')}
 }});
 dialogue=d;d.open();armed=true;
 await d.accept('Музыка');await next;
 assert.equal(actions.length,1);assert.equal(actions[0].intent,'music.play');
}]);
for(const [name,fn] of checks){await fn();console.log('PASS '+name)}
console.log(checks.length+'/'+checks.length+' PASS');
