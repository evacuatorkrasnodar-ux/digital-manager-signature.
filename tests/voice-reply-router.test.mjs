import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createVoiceReplyRouter} from '../server/voice-reply-router.mjs';
const sandbox={window:{},document:{}};
vm.runInNewContext(readFileSync(new URL('../assets/seyveo-command-engine.js',import.meta.url),'utf8'),sandbox);
const personality=JSON.parse(readFileSync(new URL('../server/seyveo-voice-school/voice-cache-phrases.json',import.meta.url),'utf8')).personality;
const make=(isReady=()=>true)=>createVoiceReplyRouter({understand:sandbox.window.SEYVEO_COMMAND.understand,personality,isReady});
const opt={active:true,dialogue:true};
const checks=[
 ['explicit activation',()=>assert.equal(make().route('Включи музыку').kind,'ignored')],
 ['mood',()=>assert.equal(make().route('Как дела?',opt).group,'mood')],
 ['slang mood',()=>assert.equal(make().route('Чо как?',opt).group,'mood')],
 ['name prefix',()=>assert.equal(make().route('Сэйви, как ты?',opt).group,'mood')],
 ['presence',()=>assert.equal(make().route('Ты тут?',opt).group,'presence')],
 ['morning',()=>assert.equal(make().route('Доброе утро',opt).group,'morning')],
 ['joke',()=>assert.equal(make().route('Пошути',opt).group,'joke')],
 ['another joke',()=>assert.equal(make().route('Еще одну шутку',opt).group,'joke')],
 ['care',()=>assert.equal(make().route('Я устал',opt).group,'tired')],
 ['praise',()=>assert.equal(make().route('Молодец',opt).group,'praise')],
 ['thanks',()=>assert.equal(make().route('Спасибо',opt).group,'thanks')],
 ['rotation',()=>{const r=make();assert.notEqual(r.route('Как дела',opt).answer,r.route('Как дела',opt).answer)}],
 ['only ready clips',()=>{const p=personality.mood[1];assert.equal(make(t=>t===p).route('Как дела',opt).answer,p)}],
 ['missing audio not labelled ready',()=>assert.equal(make(()=>false).route('Как дела',opt).kind,'existing')],
 ['music command',()=>assert.equal(make().route('Включи музыку',opt).intent,'music.play')],
 ['volume command',()=>assert.equal(make().route('Сделай потише',opt).intent,'music.quieter')],
 ['negation not executed',()=>assert.equal(make().route('Не включай музыку',opt).kind,'character-reply')],
 ['question not executed',()=>assert.equal(make().route('Скажи как включить музыку',opt).kind,'intelligence')],
 ['follow-up',()=>{const c=[{question:'Почему музыка бодрит?',answer:'Ответ'}];assert.deepEqual(make().route('А почему?',{...opt,context:c}).context,c)}],
 ['unknown outside dialogue',()=>assert.equal(make().route('А почему?',{active:true}).kind,'clarify')],
 ['stop',()=>assert.equal(make().route('Не слушай!',opt).kind,'stop')],
 ['oversize not executed',()=>assert.equal(make().route('Включи музыку'+' '.repeat(1100)+'нет',opt).kind,'clarify')]
];
checks.push(['compound and quoted requests cannot reach permissive command parser',()=>{
 const r=createVoiceReplyRouter({understand:()=> 'music.play'});
 for(const q of ['«Включи музыку»','Включи музыку; выключи радио','Включи музыку\nВыключи радио'])assert.equal(r.route(q,opt).kind,'clarify');
}]);
for(const [name,fn] of checks){fn();console.log('PASS '+name)}
console.log(checks.length+'/'+checks.length+' PASS');
