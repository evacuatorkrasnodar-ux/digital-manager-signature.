import assert from 'node:assert/strict';
import {createVoiceDialogueSession} from '../server/voice-dialogue-session.mjs';
import {createVoiceReplyRouter} from '../server/voice-reply-router.mjs';
import {createVoiceTurnController} from '../server/voice-turn-controller.mjs';
const gate=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
// Minimal cancellation adapter for deterministic unit tests; production uses AbortController.
const makeAbort=()=>{const signal={aborted:false};const listeners=[];signal.addEventListener=(name,fn)=>{if(name==='abort')listeners.push(fn)};return {signal,abort(){if(signal.aborted)return;signal.aborted=true;for(const fn of listeners)fn()}}};
const make=(overrides={})=>{
 const phases=[],spoken=[],requests=[];
 const session=createVoiceDialogueSession();
 const router=createVoiceReplyRouter({understand:q=>q==='Как дела?'?'presence':q==='Включи музыку'?'music.play':null,personality:{mood:['Всё отлично! А ты как?']},isReady:()=>true});
 const controller=createVoiceTurnController({session,router,makeAbort,releaseMic:async()=>{},respond:async route=>{requests.push(route);return {text:'Ответ'}},play:async text=>{spoken.push(text)},onPhase:p=>phases.push(p),...overrides});
 return {controller,phases,spoken,requests};
};
const tests=[
 ['no implicit activation',async()=>{const {controller:c}=make();assert.equal((await c.accept('Как дела?')).kind,'ignored')}],
 ['wait for microphone release',async()=>{const g=gate();const {controller:c,spoken}=make({releaseMic:()=>g.promise});c.open();const p=c.accept('Как дела?');assert.equal(spoken.length,0);g.resolve();await p;assert.equal(spoken.length,1)}],
 ['cached answer skips intelligence',async()=>{const {controller:c,requests}=make();c.open();assert.equal((await c.accept('Как дела?')).route,'ready');assert.equal(requests.length,0)}],
 ['no listening before playback ends',async()=>{const g=gate(),started=gate();const {controller:c,phases}=make({play:()=>{started.resolve();return g.promise}});c.open();const p=c.accept('Как дела?');await started.promise;assert.equal(c.snapshot().state,'speaking');assert.equal((await c.accept('Повтори')).kind,'ignored');g.resolve();await p;assert.equal(phases.at(-1),'listening')}],
 ['late intelligence ignored after interruption',async()=>{const g=gate(),started=gate();const {controller:c,spoken}=make({respond:()=>{started.resolve();return g.promise}});c.open();const p=c.accept('Почему?');await started.promise;c.interrupt();g.resolve({text:'Старый ответ'});assert.equal((await p).kind,'cancelled');assert.equal(spoken.length,0)}],
 ['interrupt aborts playback adapter',async()=>{const started=gate();let signal;const {controller:c}=make({play:(_,o)=>{signal=o.signal;started.resolve();return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true}))}});c.open();const p=c.accept('Как дела?');await started.promise;assert(c.interrupt());assert(signal.aborted);assert.equal((await p).kind,'cancelled')}],
 ['microphone failure prevents speech',async()=>{const {controller:c,spoken}=make({releaseMic:async()=>{throw Error('mic')}});c.open();assert.equal((await c.accept('Как дела?')).kind,'error');assert.equal(spoken.length,0);assert.equal(c.snapshot().state,'closed')}],
 ['context retained only after playback',async()=>{const {controller:c,requests}=make();c.open();await c.accept('Как дела?');await c.accept('А почему?');assert.equal(requests[0].context[0].question,'Как дела?')}],
 ['private turn not retained',async()=>{const {controller:c,requests}=make();c.open();await c.accept('Как дела?',{privateTurn:true});await c.accept('А почему?');assert.equal(requests[0].context.length,0)}],
 ['commands remain distinct',async()=>{const {controller:c,requests}=make();c.open();await c.accept('Включи музыку');assert.equal(requests[0].kind,'command')}],
 ['stop closes without speaking',async()=>{const {controller:c,spoken}=make();c.open();assert.equal((await c.accept('Не слушай')).kind,'stop');assert.equal(spoken.length,0);assert.equal(c.snapshot().state,'closed')}],
 ['release cancellation does not trigger actions',async()=>{const g=gate();const {controller:c,requests}=make({releaseMic:()=>g.promise});c.open();const p=c.accept('Включи музыку');c.close();g.resolve();assert.equal((await p).kind,'cancelled');assert.equal(requests.length,0)}]
];
// A phase listener may synchronously interrupt or close the dialogue.
for(const phase of ['releasing-mic','thinking','speaking']){
 tests.push(['phase cancellation prevents '+phase+' adapter',async()=>{
  let c;let releases=0,responses=0,plays=0;
  ({controller:c}=make({
   releaseMic:async()=>{releases++},
   respond:async()=>{responses++;return {text:'Ответ'}},
   play:async()=>{plays++},
   onPhase:p=>{if(p===phase)c.close()}
  }));
  c.open();
  assert.equal((await c.accept('Почему?')).kind,'cancelled');
  assert.equal(releases,phase==='releasing-mic'?0:1);
  assert.equal(responses,phase==='speaking'?1:0);
  assert.equal(plays,0);
  assert.equal(c.snapshot().state,'closed');
 }]);
}
tests.push(
 ['command receipts excluded from future intelligence',async()=>{const {controller:c,requests}=make();c.open();await c.accept('Включи музыку');await c.accept('Почему?');assert.deepEqual(requests[1].context,[])}],
 ['recovered response excluded even without private flag',async()=>{const {controller:c}=make({respond:async()=>({text:'Не получилось.',recovered:true})});c.open();await c.accept('Почему?');assert.equal(c.snapshot().turnCount,0)}],
 ['clarification excluded from future context',async()=>{const {controller:c}=make();c.open();await c.accept('Почему?',{dialogue:false});assert.equal(c.snapshot().turnCount,0)}]
);
tests.push(
 ['expired listening session closes host exactly once',async()=>{
  let now=0;const session=createVoiceDialogueSession({now:()=>now,idleMs:20});
  const {controller:c,phases,requests}=make({session});
  c.open();now=21;
  assert.equal((await c.accept('Включи музыку')).kind,'ignored');
  assert.equal(c.snapshot().state,'closed');assert.equal(phases.at(-1),'closed');
  const n=phases.length;c.snapshot();assert.equal(phases.length,n);assert.equal(requests.length,0);
 }],
 ['expired response aborts active adapter and closes host',async()=>{
  let now=0,signal;const session=createVoiceDialogueSession({now:()=>now,requestMs:20});
  const started=gate(),g=gate();
  const {controller:c,phases,spoken}=make({session,respond:(_,o)=>{signal=o.signal;started.resolve();return g.promise}});
  c.open();const p=c.accept('Почему?');await started.promise;now=21;
  assert.equal(c.snapshot().state,'closed');assert.equal(signal.aborted,true);assert.equal(phases.at(-1),'closed');
  g.resolve({text:'Поздний ответ'});assert.equal((await p).kind,'cancelled');assert.equal(spoken.length,0);
 }]
);
for(const [name,fn] of tests){await fn();console.log('PASS '+name)}
console.log(tests.length+'/'+tests.length+' PASS');
