import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createLivingDialogue} from '../server/living-dialogue.mjs';
import {createSpokenLanguageExtension} from '../server/spoken-language-extension.mjs';
import {createNavigationTopicSupport} from '../server/navigation-topic-support.mjs';
const sandbox={window:{},document:{}};
for(const name of ['seyveo-command-engine.js','assistant-intents.js'])vm.runInNewContext(readFileSync(new URL('../assets/'+name,import.meta.url),'utf8'),sandbox);
const cmd=sandbox.window.SEYVEO_COMMAND;
const support=createNavigationTopicSupport({understandCommand:cmd.understand,understandNavigation:sandbox.window.SEYVEO_INTENT_NAV.understand});
function stand(){
 const calls=[],spoken=[];
 const d=createLivingDialogue({understand:support.understand,topics:support.topics,spokenExtension:createSpokenLanguageExtension(cmd),confirmTopics:true,characterEnabled:true,initiativeEnabled:true,expressionEnabled:true,recoveryEnabled:true,isReady:()=>false,makeAbort:()=>{const signal={aborted:false};return {signal,abort(){signal.aborted=true}}},releaseMic:async()=>{},play:async text=>{spoken.push(text)},executeCommand:async p=>{calls.push(p);return {text:'Тестовая команда'}},askIntelligence:async()=>({text:'Тестовый ответ'}),existingReply:async()=>({text:'Привет'}),clarify:async()=>({text:'Уточни'})});
 return {d,calls,spoken};
}
const checks=[
 ...['Музон включи','Музыку бы','Включи музку','Сэйви, включи пожалуйста музыку','Ну это музыку включи'].map(raw=>[raw,async()=>{const {d,calls}=stand();d.open();assert.equal((await d.accept(raw)).route,'command');assert.equal(calls[0].intent,'music.play');assert.equal(support.understand(calls[0].text),'music.play')}]),
 ...['Не врубай музыку','А как врубить музыку','Если включишь музыку','Давай другую','Чуть потише','«Музон включи»'].map(raw=>[raw,async()=>{const {d,calls}=stand();d.open();await d.accept(raw);assert.equal(calls.length,0)}]),
 ...['Следующий','Давай следующую','Ну, чуть потише','Сделай немного погромче','Повтори'].map(raw=>[raw+' needs context',async()=>{const {d,calls}=stand();d.open();assert.equal((await d.accept(raw)).route,'clarify');assert.equal(calls.length,0)}]),
 ...[['Поставь музычку','music.play'],['Музон поставь','music.play'],['Включи музончик','music.play'],['Радио поставь','radio.play']].map(([raw,intent])=>[raw,async()=>{const {d,calls}=stand();d.open();assert.equal((await d.accept(raw)).route,'command');assert.equal(calls[0].intent,intent)}]),
 ['multiline confirmation cannot authorize playback',async()=>{const {d,calls}=stand();d.open();await d.accept('Музыка');await d.accept('да\n!');await d.accept('да');assert.equal(calls.length,0)}],
 ['bare music still asks',async()=>{const {d,calls}=stand();d.open();assert.equal((await d.accept('Музыка')).route,'confirmation-request');assert.equal(calls.length,0);await d.accept('Ага');assert.equal(calls.length,1)}],
 ['navigation remains available',async()=>{const {d,calls}=stand();d.open();await d.accept('Браузер');await d.accept('Да');assert.equal(calls[0].intent,'navigation.browser')}],
 ['character controls without panel',async()=>{const {d,spoken}=stand();d.open();await d.accept('Говори короче');assert.equal(spoken[0],'Хорошо, буду короче.');await d.accept('Без шуток');await d.accept('Пошути');assert.equal(spoken[2].includes('без шуток'),true)}],
 ['no commands outside dialogue session',async()=>{const {d,calls}=stand();assert.equal((await d.accept('Музон включи')).kind,'ignored');assert.equal(calls.length,0)}],
 ['unrelated statement stays with intelligence',async()=>{const {d,calls}=stand();d.open();assert.equal((await d.accept('Почему музыка бодрит?')).route,'intelligence');assert.equal(calls.length,0)}]
];
for(const [name,fn] of checks){await fn();console.log('PASS '+name)}
console.log(checks.length+'/'+checks.length+' PASS');
