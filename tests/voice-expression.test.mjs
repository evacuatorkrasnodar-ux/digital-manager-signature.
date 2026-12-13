import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createVoiceExpression} from '../server/voice-expression.mjs';
import {createLivingDialogue} from '../server/living-dialogue.mjs';
const sandbox={window:{},document:{}};
vm.runInNewContext(readFileSync(new URL('../assets/seyveo-command-engine.js',import.meta.url),'utf8'),sandbox);
const ai={kind:'intelligence'},opt={dialogue:true},make=()=>createVoiceExpression();
const checks=[
 ['success',()=>assert.equal(make().route('У меня получилось!',ai,opt).expression,'success')],
 ['surprise',()=>assert.equal(make().route('Вот это неожиданность!',ai,opt).expression,'surprise')],
 ['reflection',()=>assert.equal(make().route('Давай подумаем',ai,opt).expression,'reflection')],
 ['relief',()=>assert.equal(make().route('Фух, все обошлось',ai,opt).expression,'relief')],
 ['name prefix',()=>assert.equal(make().route('Сэйви, я справился',ai,opt).expression,'success')],
 ['no repetition',()=>{const p=make();assert.notEqual(p.route('У меня получилось',ai,opt).answer,p.route('У меня получилось',ai,opt).answer)}],
 ['natural punctuation preserved',()=>assert.equal(make().route('Давай подумаем',ai,opt).answer.includes('…'),true)],
 ['no fake reaction to factual question',()=>assert.equal(make().route('Почему это получилось?',ai,opt),ai)],
 ['no emotional inference from quotations',()=>assert.equal(make().route('«Я справился»',ai,opt),ai)],
 ['negative statement not celebration',()=>assert.equal(make().route('У меня не получилось',ai,opt),ai)],
 ['serious context stays with AI',()=>assert.equal(make().route('Вот это неожиданность',ai,{...opt,context:[{question:'Мне страшно'}]}),ai)],
 ['commands-only mode unchanged',()=>assert.equal(make().route('У меня получилось',ai,{dialogue:false}),ai)],
 ['command unchanged',()=>{const x={kind:'command'};assert.equal(make().route('У меня получилось',x,opt),x)}],
 ['confirmation unchanged',()=>{const x={kind:'confirmation-request'};assert.equal(make().route('Давай подумаем',x,opt),x)}],
 ['short preference',()=>assert.equal(make().route('Вот это неожиданность',ai,{...opt,style:'concise'}).answer,'Ничего себе!')],
 ['reset',()=>{const p=make(),a=p.route('Я справился',ai,opt).answer;p.route('Я справился',ai,opt);p.reset();assert.equal(p.route('Я справился',ai,opt).answer,a)}],
 ['integrated speech receives unchanged text',async()=>{const spoken=[],actions=[];const d=createLivingDialogue({understand:sandbox.window.SEYVEO_COMMAND.understand,expressionEnabled:true,characterEnabled:true,initiativeEnabled:true,confirmTopics:true,makeAbort:()=>{const signal={aborted:false};return {signal,abort(){signal.aborted=true}}},releaseMic:async()=>{},play:async text=>{spoken.push(text)},executeCommand:async p=>{actions.push(p);return {text:'Тестовая команда'}},askIntelligence:async()=>({text:'Тестовый ответ'}),existingReply:async()=>({text:'Привет'}),clarify:async()=>({text:'Уточни'})});d.open();assert.equal((await d.accept('У меня получилось')).route,'expression-reply');assert.equal(spoken[0],'Отлично, получилось!');await d.accept('Музыка');await d.accept('Ага');assert.equal(actions.length,1);d.close();assert.equal((await d.accept('Я справился')).kind,'ignored')}]
];
for(const [name,fn] of checks){await fn();console.log('PASS '+name)}
console.log(checks.length+'/'+checks.length+' PASS');
