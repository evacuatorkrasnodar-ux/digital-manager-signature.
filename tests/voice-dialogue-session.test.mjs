import assert from 'node:assert/strict';
import {createVoiceDialogueSession,buildVoiceHistory} from '../server/voice-dialogue-session.mjs';
import {validateHistory} from '../server/local-dialogue.mjs';
let clock=0;const make=()=>createVoiceDialogueSession({now:()=>clock});
const tests=[
 ['explicit activation',()=>{const s=make();assert.equal(s.begin('Привет').kind,'ignored');s.open();assert.equal(s.begin('Привет').kind,'dialogue')}],
 ['follow-up context after actual playback',()=>{const s=make();s.open();const a=s.begin('Почему музыка бодрит?');assert(s.reply(a.id,'Музыка может влиять на настроение.'));assert.equal(s.begin('А почему?').kind,'ignored');assert(s.playbackEnded(a.id));const b=s.begin('А почему?');assert.equal(b.context[0].question,a.text)}],
 ['trusted commands do not use context',()=>{const s=make();s.open();const a=s.begin('Включи музыку',{knownCommand:true});assert.equal(a.kind,'command');assert.deepEqual(a.context,[])}],
 ['stop phrase',()=>{const s=make();s.open();assert.equal(s.begin('Не слушай!').kind,'stop');assert.equal(s.snapshot().state,'closed')}],
 ['idle timeout',()=>{const s=make();s.open();clock+=20001;assert.equal(s.begin('Ты здесь?').kind,'ignored')}],
 ['slow intelligence still accepted',()=>{const s=make();s.open();const a=s.begin('Расскажи о музыке');clock+=30000;assert(s.reply(a.id,'Ответ'))}],
 ['stale reply ignored after interruption',()=>{const s=make();s.open();const a=s.begin('Вопрос');assert(s.interrupt());const b=s.begin('Другой вопрос');assert.equal(s.reply(a.id,'Старый ответ'),false);assert(s.reply(b.id,'Новый ответ'))}],
 ['private turn not retained',()=>{const s=make();s.open();const a=s.begin('Личное',{privateTurn:true});s.reply(a.id,'Ответ');s.playbackEnded(a.id);assert.equal(s.snapshot().turnCount,0)}],
 ['failed playback closes session',()=>{const s=make();s.open();const a=s.begin('Привет');s.reply(a.id,'Привет!');assert.equal(s.playbackEnded(a.id,{ok:false}),false);assert.equal(s.snapshot().state,'closed')}],
 ['context bounded to three turns',()=>{const s=make();s.open();for(let i=0;i<5;i++){const a=s.begin('Вопрос '+i);s.reply(a.id,'Ответ '+i);s.playbackEnded(a.id)}assert.equal(s.snapshot().turnCount,3);assert.equal(s.begin('Дальше').context[0].question,'Вопрос 2')}],
 ['closing clears context',()=>{const s=make();s.open();const a=s.begin('Привет');s.reply(a.id,'Привет!');s.playbackEnded(a.id);s.close();s.open();assert.deepEqual(s.begin('Дальше').context,[])}],
 ['request timeout blocks late reply',()=>{const s=make();s.open();const a=s.begin('Вопрос');clock+=100001;assert.equal(s.reply(a.id,'Поздний ответ'),false)}]
];
tests.push(
 ['command receipt not retained',()=>{const s=make();s.open();const a=s.begin('Включи музыку',{knownCommand:true});s.reply(a.id,'Команда');s.playbackEnded(a.id);assert.equal(s.begin('Почему?').context.length,0)}],
 ['non-retained reply leaves prior dialogue intact',()=>{const s=make();s.open();const a=s.begin('Вопрос');s.reply(a.id,'Ответ');s.playbackEnded(a.id);const b=s.begin('Музыка');s.reply(b.id,'Включить?',{retain:false});s.playbackEnded(b.id);assert.deepEqual(s.begin('А почему?').context,[{question:'Вопрос',answer:'Ответ'}])}],
 ['history keeps three short pairs in order',()=>{const c=[1,2,3].map(i=>({question:'Вопрос '+i,answer:'Ответ '+i}));assert.deepEqual(validateHistory(buildVoiceHistory(c)),c.flatMap(t=>[{role:'user',content:t.question},{role:'assistant',content:t.answer}]))}],
 ['history preserves details past previous 250 character limit',()=>{const question='а'.repeat(600);assert.equal(buildVoiceHistory([{question,answer:'Ответ'}])[0].content,question)}],
 ['history prioritizes newest complete pairs under server budget',()=>{const c=[1,2,3].map(i=>({question:String(i).repeat(1000),answer:'а'.repeat(2000)}));const h=validateHistory(buildVoiceHistory(c));assert.equal(h.length,2);assert.equal(h[0].content,'3'.repeat(700));assert.equal(h[1].content.length,700)}],
 ['history refuses incomplete pairs',()=>{assert.deepEqual(buildVoiceHistory([{question:'Вопрос',answer:''}]),[])}]
);
for(const [name,fn] of tests){fn();console.log('PASS '+name)}
console.log(tests.length+'/'+tests.length+' PASS');
