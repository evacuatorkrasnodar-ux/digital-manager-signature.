import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createLivingDialogue,routeConversationFollowup} from '../server/living-dialogue.mjs';
const sandbox={window:{},document:{}};
vm.runInNewContext(readFileSync(new URL('../assets/seyveo-command-engine.js',import.meta.url),'utf8'),sandbox);
const personality=JSON.parse(readFileSync(new URL('../server/seyveo-voice-school/voice-cache-phrases.json',import.meta.url),'utf8')).personality;
// Simulated host adapters only; no actual actions, model, microphone or speech.
const gate=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};
const makeAbort=()=>{const signal={aborted:false};const listeners=[];signal.addEventListener=(name,fn)=>{if(name==='abort')listeners.push(fn)};return {signal,abort(){if(signal.aborted)return;signal.aborted=true;for(const fn of listeners)fn()}}};
function stand(overrides={}){
 let time=0;const spoken=[],calls=[],phases=[];
 const d=createLivingDialogue({understand:sandbox.window.SEYVEO_COMMAND.understand,personality,isReady:()=>true,makeAbort,now:()=>time,
 releaseMic:async()=>{calls.push(['mic-end'])},
 play:async(text,{route})=>{spoken.push(text);calls.push(['play',route.kind])},
 executeCommand:async(p)=>{calls.push(['command',p]);return {text:'Тестовый результат команды.'}},
 askIntelligence:async(p)=>{calls.push(['ai',p]);return {text:'Тестовый ответ интеллекта.'}},
 existingReply:async(p)=>{calls.push(['existing',p]);return {text:'Тестовый резервный ответ.'}},
 clarify:async(p)=>{calls.push(['clarify',p]);return {text:'Уточни, пожалуйста.'}},
 onPhase:p=>phases.push(p),...overrides});
 return {d,spoken,calls,phases,advance:ms=>{time+=ms}};
}
const tests=[
 ['three natural turns, different ready phrases',async()=>{const {d,spoken,calls}=stand();d.open();for(const q of ['Как дела?','Чо как?','Сэйви, как ты?'])assert.equal((await d.accept(q)).route,'ready');assert.equal(new Set(spoken).size,3);assert.equal(calls.filter(x=>x[0]==='ai').length,0)}],
 ['joke then another joke',async()=>{const {d,spoken}=stand();d.open();await d.accept('Пошути');await d.accept('Еще одну шутку');assert.notEqual(spoken[0],spoken[1]);assert(personality.joke.includes(spoken[1]))}],
 ['command then question then follow-up',async()=>{const {d,calls}=stand();d.open();await d.accept('Включи музыку');await d.accept('Почему музыка бодрит?');await d.accept('А почему?');const ai=calls.filter(x=>x[0]==='ai');assert.equal(calls.filter(x=>x[0]==='command').length,1);assert.equal(ai[1][1].context.at(-1).question,'Почему музыка бодрит?')}],
 ['no actions from a negation or question',async()=>{const {d,calls}=stand();d.open();await d.accept('Не включай музыку');await d.accept('Скажи как включить музыку');assert.equal(calls.filter(x=>x[0]==='command').length,0)}],
 ['cache miss uses existing adapter, not AI',async()=>{const {d,calls}=stand({isReady:()=>false});d.open();assert.equal((await d.accept('Как дела?')).route,'existing');assert.equal(calls.filter(x=>x[0]==='existing').length,1);assert.equal(calls.filter(x=>x[0]==='ai').length,0)}],
 ['only recorded variant selected',async()=>{const p=personality.mood[1],{d,spoken}=stand({isReady:t=>t===p});d.open();await d.accept('Как дела?');assert.equal(spoken[0],p)}],
 ['explicit commands-only mode',async()=>{const {d,calls}=stand();d.open();assert.equal((await d.accept('Почему?',{dialogue:false})).route,'clarify');assert.equal(calls.filter(x=>x[0]==='ai').length,0)}],
 ['microphone closes before any response or playback',async()=>{const g=gate(),{d,calls}=stand({releaseMic:()=>g.promise});d.open();const p=d.accept('Включи музыку');assert.equal(calls.length,0);g.resolve();await p;assert.deepEqual(calls.map(x=>x[0]),['command','play'])}],
 ['slow response within limit',async()=>{const g=gate(),started=gate(),{d,advance,spoken}=stand({askIntelligence:()=>{started.resolve();return g.promise}});d.open();const p=d.accept('Почему?');await started.promise;advance(35000);g.resolve({text:'Ответ после размышления.'});assert.equal((await p).kind,'answered');assert.equal(spoken.length,1)}],
 ['late answer outside limit is never played',async()=>{const g=gate(),started=gate(),{d,advance,spoken}=stand({askIntelligence:()=>{started.resolve();return g.promise}});d.open();const p=d.accept('Почему?');await started.promise;advance(100001);g.resolve({text:'Слишком поздно.'});assert.equal((await p).kind,'cancelled');assert.equal(spoken.length,0)}],
 ['interrupt old question and ask new one',async()=>{const g=gate(),started=gate();let count=0;const {d,spoken}=stand({askIntelligence:()=>{count++;if(count===1){started.resolve();return g.promise}return Promise.resolve({text:'Новый ответ.'})}});d.open();const old=d.accept('Почему?');await started.promise;d.interrupt();await d.accept('Расскажи о музыке');g.resolve({text:'Старый ответ.'});assert.equal((await old).kind,'cancelled');assert.deepEqual(spoken,['Новый ответ.'])}],
 ['no echo while speaking',async()=>{const g=gate(),started=gate();const {d}=stand({play:()=>{started.resolve();return g.promise}});d.open();const p=d.accept('Как дела?');await started.promise;assert.equal((await d.accept('Включи музыку')).kind,'ignored');g.resolve();await p;assert.equal(d.snapshot().state,'listening')}],
 ['private context excluded',async()=>{const {d,calls}=stand();d.open();await d.accept('Почему?');await d.accept('Личный вопрос',{privateTurn:true});await d.accept('А дальше?');const ai=calls.filter(x=>x[0]==='ai');assert.equal(ai[1][1].context.length,0);assert.equal(ai[2][1].context.some(x=>x.question==='Личный вопрос'),false)}],
 ['close, reopen, clear context',async()=>{const {d,calls}=stand();d.open();await d.accept('Как дела?');assert.equal((await d.accept('Не слушай')).kind,'stop');assert.equal((await d.accept('Почему?')).kind,'ignored');d.open();await d.accept('Почему?');assert.equal(calls.filter(x=>x[0]==='ai')[0][1].context.length,0)}],
 ['idle timeout and explicit restart',async()=>{const {d,advance}=stand();d.open();advance(20001);assert.equal((await d.accept('Как дела?')).kind,'ignored');d.open();assert.equal((await d.accept('Как дела?')).route,'ready')}],
 ['playback error closes session',async()=>{const {d}=stand({play:async()=>{throw Error('audio')}});d.open();assert.equal((await d.accept('Как дела?')).kind,'error');assert.equal(d.snapshot().state,'closed')}]
];
tests.push(
 ['repeat uses completed answer without calling AI or commands',async()=>{const {d,calls,spoken}=stand();d.open();await d.accept('Почему музыка бодрит?');await d.accept('Повтори свой ответ');assert.equal(spoken[1],spoken[0]);assert.equal(calls.filter(x=>x[0]==='ai').length,1);assert.equal(d.snapshot().turnCount,1)}],
 ['repeat without context never repeats a command',async()=>{const {d,calls,spoken}=stand();d.open();await d.accept('Включи музыку');await d.accept('Повтори ответ');assert.equal(calls.filter(x=>x[0]==='command').length,1);assert.match(spoken.at(-1),/нет предыдущего ответа/)}],
 ['simplify retains original context and uses intelligence',async()=>{const {d,calls}=stand();d.open();await d.accept('Почему музыка бодрит?');await d.accept('Объясни проще');const ai=calls.filter(x=>x[0]==='ai');assert.equal(ai.length,2);assert.equal(ai[1][1].context[0].question,'Почему музыка бодрит?')}],
 ['missing context gets clarification without model call',async()=>{const {d,calls,spoken}=stand();d.open();await d.accept('Объясни иначе');assert.equal(calls.filter(x=>x[0]==='ai').length,0);assert.match(spoken[0],/Уточни/)}],
 ['correction preserves prior context without executing anything',async()=>{const {d,calls}=stand();d.open();await d.accept('Почему музыка бодрит?');await d.accept('Ты меня не так поняла');assert.equal(calls.filter(x=>x[0]==='command').length,0);assert.equal(d.snapshot().turnCount,1);await d.accept('Расскажи подробнее');assert.equal(calls.filter(x=>x[0]==='ai')[1][1].context[0].question,'Почему музыка бодрит?')}],
 ['repeat after session reset does not disclose old answer',async()=>{const {d,spoken}=stand();d.open();await d.accept('Почему музыка бодрит?');d.close();d.open();await d.accept('Повтори ответ');assert.match(spoken.at(-1),/нет предыдущего ответа/)}],
 ['commands-only mode does not repeat dialogue',async()=>{const {d}=stand();d.open();assert.equal((await d.accept('Повтори ответ',{dialogue:false})).route,'clarify')}]
);
tests.push(
 ['colloquial follow-ups preserve the prior topic',()=>{
  const context=[{question:'Как устроена акустика?',answer:'Объяснение.'}];
  for(const phrase of ['Ну, можно попроще?','Сэйви, а можно по-другому?','Слушай, а пример, пожалуйста','В смысле?','А дальше?','Я не понял']){
   const result=routeConversationFollowup(phrase,{dialogue:true,context});
   assert.equal(result.kind,'intelligence');assert.deepEqual(result.context,context);assert.equal(result.text,phrase);
  }
 }],
 ['colloquial follow-ups without context request clarification',()=>{
  for(const phrase of ['А пример?','Что это значит?','Можно попроще?']){
   const result=routeConversationFollowup(phrase,{dialogue:true,context:[]});
   assert.equal(result.kind,'conversation-reply');assert.equal(result.retain,false);assert.match(result.answer,/Уточни/);
  }
 }],
 ['natural repeat asks for completed answer, not repeated action',()=>{
  const context=[{question:'Вопрос',answer:'Завершённый ответ.'}];
  const result=routeConversationFollowup('Ну, можешь повторить ответ, пожалуйста?',{dialogue:true,context});
  assert.equal(result.answer,context[0].answer);assert.equal(result.retain,false);
 }],
 ['correction phrases are not retained as facts',()=>{
  for(const phrase of ['Нет, не так','Нет, я про другое','Я не об этом']){
   const result=routeConversationFollowup(phrase,{dialogue:true});
   assert.equal(result.kind,'conversation-reply');assert.equal(result.retain,false);
  }
 }],
 ['negation, quotes and compound instructions do not match follow-up shortcuts',()=>{
  for(const phrase of ['Не повтори ответ','«А пример?»','Объясни проще; включи музыку','Включи музыку','Повтори','Дальше']){
   assert.equal(routeConversationFollowup(phrase,{dialogue:true,context:[{question:'Q',answer:'A'}]}),null);
  }
  assert.equal(routeConversationFollowup('Можно попроще?',{dialogue:false}),null);
 }],
 ['colloquial correction and example keep context without executing music',async()=>{
  const {d,calls}=stand();d.open();await d.accept('Почему музыка бодрит?');await d.accept('Нет, я про другое');await d.accept('А пример?');
  const ai=calls.filter(x=>x[0]==='ai');assert.equal(ai.length,2);assert.equal(ai[1][1].context[0].question,'Почему музыка бодрит?');assert.equal(calls.filter(x=>x[0]==='command').length,0);
 }]
);
tests.push(
 ['explicit new topic clears only completed volatile turns',async()=>{
  const {d,calls,spoken}=stand();d.open();
  await d.accept('Почему музыка бодрит?');assert.equal(d.snapshot().turnCount,1);
  await d.accept('Слушай, давай о другом');assert.equal(d.snapshot().turnCount,0);
  await d.accept('Повтори ответ');assert.match(spoken.at(-1),/нет предыдущего ответа/);
  await d.accept('Как устроены солнечные батареи?');
  const ai=calls.filter(x=>x[0]==='ai');assert.equal(ai.length,2);assert.equal(ai[1][1].context.length,0);
  assert.equal(calls.filter(x=>x[0]==='command').length,0);
 }],
 ['topic switch is explicit and not a command shortcut',()=>{
  const context=[{question:'Q',answer:'A'}];
  for(const phrase of ['Сменим тему','Сэйви, новая тема','Ну, поговорим о другом, пожалуйста']){
   const result=routeConversationFollowup(phrase,{dialogue:true,context});assert.equal(result.resetContext,true);assert.equal(result.retain,false);
  }
  for(const phrase of ['Не меняй тему','Почему мы сменим тему?','«Новая тема»','Новая тема; включи музыку']){
   assert.equal(routeConversationFollowup(phrase,{dialogue:true,context}),null);
  }
  assert.equal(routeConversationFollowup('Новая тема',{dialogue:false,context}),null);
 }],
 ['interrupted topic switch does not commit context reset',async()=>{
  const started=gate(),release=gate();let plays=0;
  const {d,calls}=stand({play:async()=>{if(++plays===2){started.resolve();await release.promise}}});
  d.open();await d.accept('Почему музыка бодрит?');
  const old=d.accept('Сменим тему');await started.promise;d.interrupt();release.resolve();
  assert.equal((await old).kind,'cancelled');assert.equal(d.snapshot().turnCount,1);
  await d.accept('А пример?');assert.equal(calls.filter(x=>x[0]==='ai').at(-1)[1].context[0].question,'Почему музыка бодрит?');
 }],
 ['private topic switch does not alter non-private history',async()=>{
  const {d}=stand();d.open();await d.accept('Почему музыка бодрит?');await d.accept('Сменим тему',{privateTurn:true});assert.equal(d.snapshot().turnCount,1);
 }]
);
for(const [name,fn] of tests){await fn();console.log('PASS '+name)}
console.log(tests.length+'/'+tests.length+' PASS');
