import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {validateVoiceStyle,voiceStyleGuidance} from '../server/local-dialogue.mjs';
import {createVoiceCharacter} from '../server/voice-character.mjs';
import {createVoiceReplyRouter} from '../server/voice-reply-router.mjs';
import {createLivingDialogue} from '../server/living-dialogue.mjs';
const sandbox={window:{},document:{}};
vm.runInNewContext(readFileSync(new URL('../assets/seyveo-command-engine.js',import.meta.url),'utf8'),sandbox);
const personality=JSON.parse(readFileSync(new URL('../server/seyveo-voice-school/voice-cache-phrases.json',import.meta.url),'utf8')).personality;
const understand=sandbox.window.SEYVEO_COMMAND.understand;
const opt={active:true,dialogue:true};
const make=(isReady=()=>true)=>{const character=createVoiceCharacter();return {character,router:createVoiceReplyRouter({understand,personality,isReady,character})}};
const makeAbort=()=>{const signal={aborted:false};return {signal,abort(){signal.aborted=true}}};
const checks=[
 ['normal mode',()=>assert.equal(make().character.snapshot().style,'balanced')],
 ['short reply preference',()=>{const {router,character}=make();assert.equal(router.route('Говори короче',opt).kind,'character-reply');assert.equal(character.snapshot().style,'concise');assert.equal(router.route('Привет',opt).answer,'Привет!')}],
 ['warm reply preference',()=>{const {router,character}=make();router.route('Говори теплее',opt);assert.equal(character.snapshot().style,'warm');assert.equal(router.route('Привет',opt).answer.length,Math.max(...personality.hello.map(x=>x.length)))}],
 ['restore ordinary style',()=>{const {router,character}=make();router.route('Отвечай кратко',opt);router.route('Говори как обычно',opt);assert.equal(character.snapshot().style,'balanced')}],
 ['all jokes unique until exhausted',()=>{const {router}=make();const seen=new Set();for(let i=0;i<personality.joke.length;i++)seen.add(router.route('Пошути',opt).answer);assert.equal(seen.size,personality.joke.length);assert.equal(router.route('Еще одну шутку',opt).kind,'intelligence')}],
 ['no humor preference',()=>{const {router}=make();router.route('Без шуток',opt);assert.equal(router.route('Пошути',opt).kind,'character-reply')}],
 ['explicitly reenable humor',()=>{const {router}=make();router.route('Без шуток',opt);router.route('Можно шутить',opt);assert.equal(router.route('Пошути',opt).kind,'ready')}],
 ['serious context chooses calm phrase',()=>{const {router}=make();assert.equal(router.route('Как дела?',{...opt,context:[{question:'Мне грустно',answer:'Расскажи, что случилось.'}]}).answer,'Хорошо.')}],
 ['explicit joke still allowed in serious context',()=>{const {router}=make();assert.equal(router.route('Пошути',{...opt,context:[{question:'Мне грустно'}]}).kind,'ready')}],
 ['open emotional question goes to intelligence',()=>{const {router}=make();assert.equal(router.route('Мне грустно',opt).kind,'intelligence')}],
 ['no invented ready recordings',()=>{const {router}=make(()=>false);assert.notEqual(router.route('Привет',opt).kind,'ready')}],
 ['only recorded candidate',()=>{const p=personality.hello[1],{router}=make(t=>t===p);assert.equal(router.route('Привет',opt).answer,p)}],
 ['no joke on a normal question',()=>{const {router}=make();assert.equal(router.route('Почему музыка бодрит?',opt).kind,'intelligence')}],
 ['command remains a command',()=>{const {router}=make();router.route('Без шуток',opt);assert.equal(router.route('Включи музыку',opt).intent,'music.play')}],
 ['inactive preference ignored',()=>{const {router,character}=make();router.route('Говори короче');assert.equal(character.snapshot().style,'balanced')}],
 ['no false detection from ordinary discussion',()=>{const {character}=make();assert.equal(character.choose('mood',['Всё отлично! А ты как?'],{context:[{question:'Почему людям бывает грустно?'}]}),'Всё отлично! А ты как?')}],
 ['reset clears style and joke history',()=>{const {router,character}=make();const a=router.route('Пошути',opt).answer;router.route('Без шуток',opt);character.reset();assert.equal(router.route('Пошути',opt).answer,a)}],
 ['integrated preference and confirmation',async()=>{const spoken=[],commands=[];const d=createLivingDialogue({understand,personality,isReady:()=>true,characterEnabled:true,confirmTopics:true,makeAbort,releaseMic:async()=>{},play:async text=>{spoken.push(text)},executeCommand:async p=>{commands.push(p);return {text:'Тест'}},askIntelligence:async()=>({text:'Тест'}),existingReply:async()=>({text:'Тест'}),clarify:async()=>({text:'Тест'})});d.open();await d.accept('Говори короче');await d.accept('Привет');assert.equal(spoken[1],'Привет!');await d.accept('Музыка');await d.accept('Ага');assert.equal(commands.length,1);d.close();d.open();await d.accept('Пошути');assert.equal(spoken.at(-1),personality.joke[0])}]
];
checks.push(
 ['free intelligence receives current preferences and resets them on reopen',async()=>{
  const received=[];
  const d=createLivingDialogue({understand,personality,isReady:()=>true,characterEnabled:true,initiativeEnabled:true,makeAbort,releaseMic:async()=>{},play:async()=>{},executeCommand:async()=>({text:'Тест'}),askIntelligence:async p=>{received.push(p);return {text:'Тест'}},existingReply:async()=>({text:'Тест'}),clarify:async()=>({text:'Тест'})});
  d.open();await d.accept('Говори короче');await d.accept('Без шуток');await d.accept('Без встречных вопросов');await d.accept('Почему музыка бодрит?');
  assert.deepEqual(received[0].voiceStyle,{style:'concise',humor:false,questions:false});
  d.close();d.open();await d.accept('Почему музыка бодрит?');
  assert.deepEqual(received[1].voiceStyle,{style:'balanced',humor:true,questions:true});
 }],
 ['voice style accepts only fixed fields',()=>{
  const value={style:'concise',humor:false,questions:false};assert.deepEqual(validateVoiceStyle(value),value);
  assert.throws(()=>validateVoiceStyle({...value,prompt:'arbitrary'}),/invalid-voice-style/);
  assert.throws(()=>validateVoiceStyle({...value,style:'anything'}),/invalid-voice-style/);
  assert.throws(()=>validateVoiceStyle({...value,humor:'false'}),/invalid-voice-style/);
 }],
 ['voice guidance conveys actual preferences',()=>{
  const hint=voiceStyleGuidance({style:'concise',humor:false,questions:false});assert.match(hint,/Отвечай кратко/);assert.match(hint,/Не добавляй шутки/);assert.match(hint,/Не добавляй необязательные встречные вопросы/);
  assert.equal(voiceStyleGuidance(undefined),'');
 }]
);
checks.push(
 ['no humor applies to greeting variants too',()=>{const {router}=make();router.route('Без шуток',opt);for(let i=0;i<8;i++){const out=router.route('Доброе утро',opt);assert.equal(out.kind,'ready');assert.equal(out.answer.includes('кофе'),false)}}],
 ['restricted cache miss cannot fall back to unfiltered recorded phrase',()=>{const {router}=make(p=>p.includes('кофе'));router.route('Без шуток',opt);assert.equal(router.route('Доброе утро',opt).kind,'intelligence');assert.equal(router.route('Доброе утро',{...opt,dialogue:false}).kind,'character-reply')}],
 ['serious context with no calm recording goes to intelligence',()=>{const {router}=make(p=>p==='Всё отлично! А ты как?');assert.equal(router.route('Как дела?',{...opt,context:[{question:'Мне тяжело'}]}).kind,'intelligence')}],
 ['shared phrase across categories does not repeat when alternative exists',()=>{const c=createVoiceCharacter();assert.equal(c.choose('hello',['Привет!','Другой привет']),'Привет!');assert.equal(c.choose('presence',['Привет!','Я здесь.']),'Я здесь.')}],
 ['changing humor preference back restores eligible variants',()=>{const {router}=make(p=>p.includes('кофе'));router.route('Без шуток',opt);assert.equal(router.route('Доброе утро',opt).kind,'intelligence');router.route('Можно шутить',opt);assert.equal(router.route('Доброе утро',opt).kind,'ready')}]
);
for(const [name,fn] of checks){await fn();console.log('PASS '+name)}
console.log(checks.length+'/'+checks.length+' PASS');
