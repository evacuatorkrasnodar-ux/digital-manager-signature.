import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createVoiceInitiative} from '../server/voice-initiative.mjs';
import {createLivingDialogue} from '../server/living-dialogue.mjs';
import {createVoiceReplyRouter} from '../server/voice-reply-router.mjs';
const sandbox={window:{},document:{}};
vm.runInNewContext(readFileSync(new URL('../assets/seyveo-command-engine.js',import.meta.url),'utf8'),sandbox);
const ai={kind:'intelligence'},opt={dialogue:true};
const make=()=>createVoiceInitiative();
const checks=[
 ['explicit conversation invitation',()=>assert.equal(make().route('Хочу поговорить',ai,opt).answer,'О чём хочется поговорить?')],
 ['boredom offers choice',()=>assert.equal(make().route('Мне скучно',ai,opt).kind,'initiative-reply')],
 ['idea invites explanation',()=>assert.equal(make().route('У меня есть идея',ai,opt).answer,'Расскажешь, что придумал?')],
 ['ordinary question untouched',()=>assert.equal(make().route('Почему небо голубое?',ai,opt),ai)],
 ['serious statement untouched',()=>assert.equal(make().route('Мне грустно',ai,opt),ai)],
 ['no question after recent question',()=>assert.equal(make().route('Мне скучно',ai,{...opt,context:[{answer:'Как ты?'}]}).answer,'Я здесь.')],
 ['cooldown between invitations',()=>{const p=make();p.route('Мне скучно',ai,opt);assert.equal(p.route('У меня есть идея',ai,opt).answer,'Слушаю.') }],
 ['different phrase after cooldown',()=>{const p=make();const a=p.route('Мне скучно',ai,opt).answer;p.route('Почему?',ai,opt);p.route('Как?',ai,opt);assert.notEqual(p.route('Мне скучно',ai,opt).answer,a)}],
 ['no initiative in commands-only mode',()=>assert.equal(make().route('Мне скучно',ai,{dialogue:false}),ai)],
 ['command preserved',()=>{const a={kind:'command'};assert.equal(make().route('Мне скучно',a,opt),a)}],
 ['confirmation preserved',()=>{const a={kind:'confirmation-request'};assert.equal(make().route('Музыка',a,opt),a)}],
 ['decline respected',()=>assert.equal(make().route('Не сейчас',ai,opt).answer,'Хорошо.')],
 ['no unsolicited questions after preference',()=>{const p=make();p.route('Просто отвечай',ai,opt);assert.equal(p.snapshot().enabled,false);assert.equal(p.route('Мне скучно',ai,opt).answer,'Я здесь.')}],
 ['explicitly reenable questions',()=>{const p=make();p.route('Без встречных вопросов',ai,opt);p.route('Можешь задавать вопросы',ai,opt);assert.equal(p.snapshot().enabled,true);assert.equal(p.route('Мне скучно',ai,opt).answer.includes('?'),true)}],
 ['quoted statement not interpreted',()=>assert.equal(make().route('«Мне скучно»',ai,opt),ai)],
 ['not inferred from a longer statement',()=>assert.equal(make().route('Друг сказал, что ему скучно',ai,opt),ai)],
 ['reset restores defaults',()=>{const p=make();p.route('Просто отвечай',ai,opt);p.reset();assert.equal(p.snapshot().enabled,true)}],
 ['integrated dialogue with no unsolicited playback',async()=>{const spoken=[],actions=[];const d=createLivingDialogue({understand:sandbox.window.SEYVEO_COMMAND.understand,initiativeEnabled:true,confirmTopics:true,makeAbort:()=>{const signal={aborted:false};return {signal,abort(){signal.aborted=true}}},releaseMic:async()=>{},play:async text=>{spoken.push(text)},executeCommand:async p=>{actions.push(p);return {text:'Тестовая команда'}},askIntelligence:async()=>({text:'Тестовый ответ'}),existingReply:async()=>({text:'Привет'}),clarify:async()=>({text:'Уточни'})});d.open();assert.equal(spoken.length,0);await d.accept('Мне скучно');assert.equal(spoken.length,1);await d.accept('Музыка');await d.accept('Ага');assert.equal(actions.length,1);d.close();assert.equal((await d.accept('Мне скучно')).kind,'ignored')}]
];
const greetings={hello:['Привет! Как ты?','Привет!','Рада тебя видеть.']};
const router=(personality=greetings)=>createVoiceReplyRouter({understand:()=> 'hello',personality,isReady:()=>true});
checks.push(
 ['no optional question in ready greeting when disabled',()=>{const r=router();for(let i=0;i<5;i++){const out=r.route('Привет',{active:true,dialogue:true,questions:false});assert.equal(out.kind,'ready');assert.equal(out.answer.includes('?'),false)}}],
 ['recent question suppresses another ready question',()=>assert.equal(router().route('Привет',{active:true,dialogue:true,context:[{answer:'Как ты?'}]}).answer,'Привет!')],
 ['question-only inventory does not use unrestricted fallback',()=>{const r=router({hello:['Как ты?']});const out=r.route('Привет',{active:true,dialogue:true,questions:false});assert.equal(out.kind,'intelligence');assert.equal(out.suppressQuestions,true);assert.equal(r.route('Привет',{active:true,questions:false}).kind,'character-reply')}],
 ['explicit joke retains rhetorical question',()=>{const r=createVoiceReplyRouter({understand:()=> 'social.joke',personality:{joke:['Почему? Потому что.']},isReady:()=>true});assert.equal(r.route('Пошути',{active:true,dialogue:true,questions:false}).kind,'ready')}],
 ['integrated preference reaches ready greeting and model fallback',async()=>{
  const spoken=[],received=[];
  const d=createLivingDialogue({understand:sandbox.window.SEYVEO_COMMAND.understand,personality:{hello:['Привет! Как ты?']},isReady:()=>true,initiativeEnabled:true,makeAbort:()=>{const signal={aborted:false};return {signal,abort(){signal.aborted=true}}},releaseMic:async()=>{},play:async text=>{spoken.push(text)},executeCommand:async()=>({text:'Команда'}),askIntelligence:async p=>{received.push(p);return {text:'Привет!'}},existingReply:async()=>({text:'Как ты?'}),clarify:async()=>({text:'Уточни'})});
  d.open();await d.accept('Без встречных вопросов');await d.accept('Привет');assert.equal(received[0].voiceStyle.questions,false);assert.equal(spoken.at(-1),'Привет!');
  await d.accept('Можешь задавать вопросы');assert.equal((await d.accept('Привет')).route,'ready');assert.equal(spoken.at(-1),'Привет! Как ты?');
 }]
);
for(const [name,fn] of checks){await fn();console.log('PASS '+name)}
console.log(checks.length+'/'+checks.length+' PASS');
