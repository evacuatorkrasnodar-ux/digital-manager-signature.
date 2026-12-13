import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createVoiceInitiative} from '../server/voice-initiative.mjs';
import {createLivingDialogue} from '../server/living-dialogue.mjs';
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
for(const [name,fn] of checks){await fn();console.log('PASS '+name)}
console.log(checks.length+'/'+checks.length+' PASS');
