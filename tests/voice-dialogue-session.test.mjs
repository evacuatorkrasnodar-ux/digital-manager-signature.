import assert from 'node:assert/strict';
import {createVoiceDialogueSession} from '../server/voice-dialogue-session.mjs';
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
for(const [name,fn] of tests){fn();console.log('PASS '+name)}
console.log(tests.length+'/'+tests.length+' PASS');
