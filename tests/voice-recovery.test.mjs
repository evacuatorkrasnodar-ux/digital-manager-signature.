import assert from 'node:assert/strict';
import {createVoiceRecovery} from '../server/voice-recovery.mjs';
import {createVoiceTurnController} from '../server/voice-turn-controller.mjs';
import {createVoiceDialogueSession} from '../server/voice-dialogue-session.mjs';
const ai={kind:'intelligence'},cmd={kind:'command'},make=()=>createVoiceRecovery();
const signal={aborted:false},opt={signal};
const checks=[
 ['known valid response unchanged',async()=>{const a={text:'Ответ'};assert.equal(await make().respond(ai,async()=>a,opt),a)}],
 ['explicit unknown',async()=>assert.equal((await make().respond(ai,async()=>({status:'unknown'}),opt)).text.includes('Точного ответа'),true)],
 ['truncated answer never spoken as complete',async()=>{const a=await make().respond(ai,async()=>({text:'Неполный ответ.',truncated:true}),opt);assert.equal(a.recovered,true);assert.equal(a.privateTurn,true);assert.equal(a.text.includes('Неполный ответ'),false)}],
 ['incomplete status never treated as success',async()=>assert.equal((await make().respond(ai,async()=>({text:'Часть ответа',status:'incomplete'}),opt)).recovered,true)],
 ['empty answer rejected',async()=>assert.equal((await make().respond(ai,async()=>({text:' '}),opt)).recovered,true)],
 ['tool tag rejected',async()=>assert.equal((await make().respond(ai,async()=>({text:'</tool_call> ответ'}),opt)).recovered,true)],
 ['thinking tag rejected',async()=>assert.equal((await make().respond(ai,async()=>({text:'<think> test'}),opt)).recovered,true)],
 ['backend exception not exposed',async()=>{const a=await make().respond(ai,async()=>{throw Error('secret technical traceback')},opt);assert.equal(a.text.includes('secret'),false);assert.equal(a.privateTurn,true)}],
 ['no automatic retry of command',async()=>{let calls=0;const a=await make().respond(cmd,async()=>{calls++;throw Error('partial action')},opt);assert.equal(calls,1);assert.equal(a.text.includes('подтвердить результат'),true)}],
 ['failed command status',async()=>assert.equal((await make().respond(cmd,async()=>({status:'failed',text:'Готово'}),opt)).recovered,true)],
 ['unavailable status not success',async()=>assert.equal((await make().respond(cmd,async()=>({status:'unavailable',text:'Готово'}),opt)).text,'Эта функция сейчас недоступна.')],
 ['clarification bypasses adapter',async()=>{let calls=0;const a=await make().respond({kind:'clarify'},async()=>{calls++},opt);assert.equal(calls,0);assert.equal(a.recovered,true)}],
 ['different error phrases',()=>{const r=make();assert.notEqual(r.message('unknown'),r.message('unknown'))}],
 ['aborted call never dispatched',async()=>{let calls=0,threw=false;try{await make().respond(ai,async()=>{calls++},{signal:{aborted:true}})}catch{threw=true}assert.equal(calls,0);assert.equal(threw,true)}],
 ['aborted answer not converted into speech',async()=>{const s={aborted:false};let threw=false;try{await make().respond(ai,async()=>{s.aborted=true;return {text:'Поздний ответ'}},{signal:s})}catch{threw=true}assert.equal(threw,true)}],
 ['silent input guidance',()=>assert.equal(make().message('silence').includes('написать'),true)],
 ['microphone guidance',()=>assert.equal(make().message('microphone').includes('написать'),true)],
 ['voice failure text guidance',()=>assert.equal(make().message('voice').includes('прочитать'),true)]
];
checks.push(
 ['ambiguous utterance asks for a direct instruction',async()=>{const r=make();const a=await r.respond({kind:'clarify',reason:'ambiguous-command'},async()=>{throw Error('must not dispatch')},opt);assert.match(a.text,/команда/);assert.equal(a.privateTurn,true);assert.notEqual(a.text,(await r.respond({kind:'clarify',reason:'ambiguous-command'},async()=>{},opt)).text)}],
 ['music ambiguity asks for specific player command',async()=>{const a=await make().respond({kind:'clarify',reason:'music-focus-required'},async()=>{},opt);assert.match(a.text,/музык/);assert.equal(a.recovered,true)}],
 ['long utterance suggests splitting the request',async()=>{const a=await make().respond({kind:'clarify',reason:'too-long'},async()=>{},opt);assert.match(a.text,/частям/)}],
 ['parser failure does not pretend microphone failed',async()=>{const a=await make().respond({kind:'clarify',reason:'parser-unavailable'},async()=>{},opt);assert.match(a.text,/команду/);assert.equal(a.text.includes('микрофон'),false)}],
 ['unrecognized reason gets neutral clarification',async()=>{const a=await make().respond({kind:'clarify',reason:'secret traceback'},async()=>{},opt);assert.equal(a.text.includes('secret'),false);assert.match(a.text,/поняла/)}]
);
function stand({releaseMic=async()=>{},play=async()=>{},respond}={}){
 const recovery=make(),session=createVoiceDialogueSession(),spoken=[];
 const controller=createVoiceTurnController({session,router:{route:()=>ai},releaseMic,respond:(route,o)=>recovery.respond(route,respond|| (async()=>({text:'Ответ'})),o),play:async(t,o)=>{spoken.push(t);await play(t,o)},makeAbort:()=>{const signal={aborted:false};return {signal,abort(){signal.aborted=true}}}});
 return {controller,spoken};
}
checks.push(
 ['recoverable AI failure leaves dialogue listening',async()=>{const {controller:c,spoken}=stand({respond:async()=>{throw Error('backend')}});c.open();const r=await c.accept('Вопрос');assert.equal(r.recovered,true);assert.equal(c.snapshot().state,'listening');assert.equal(c.snapshot().turnCount,0);assert.equal(spoken.length,1)}],
 ['microphone failure cannot speak',async()=>{const {controller:c,spoken}=stand({releaseMic:async()=>{throw Error('mic')}});c.open();const r=await c.accept('Вопрос');assert.equal(r.stage,'microphone');assert.equal(spoken.length,0)}],
 ['voice failure closes without extra attempt',async()=>{const {controller:c,spoken}=stand({play:async()=>{throw Error('audio')}});c.open();const r=await c.accept('Вопрос');assert.equal(r.stage,'voice');assert.equal(c.snapshot().state,'closed');assert.equal(spoken.length,1)}]
);
for(const [name,fn] of checks){await fn();console.log('PASS '+name)}
console.log(checks.length+'/'+checks.length+' PASS');
