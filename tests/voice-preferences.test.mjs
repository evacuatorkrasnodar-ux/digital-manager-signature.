import assert from 'node:assert/strict';
import {createVoicePreferences,voicePreferencesKey,sanitizeVoicePreferences} from '../server/voice-preferences.mjs';
import {createVoiceCharacter} from '../server/voice-character.mjs';
import {createVoiceInitiative} from '../server/voice-initiative.mjs';
const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
const checks=[
 ['defaults',()=>assert.deepEqual(createVoicePreferences(store()).snapshot(),{style:'balanced',humor:true,questions:true,saved:false})],
 ['session only',()=>{const s=store(),p=createVoicePreferences(s);p.apply({style:'warm'});assert.equal(s.getItem(voicePreferencesKey),null);assert.equal(p.snapshot().style,'warm')}],
 ['explicit consent required',()=>{const s=store();assert.equal(createVoicePreferences(s).save({style:'warm'},false).ok,false);assert.equal(s.getItem(voicePreferencesKey),null)}],
 ['restore saved preferences',()=>{const s=store();createVoicePreferences(s).save({style:'concise',humor:false,questions:false},true);assert.deepEqual(createVoicePreferences(s).snapshot(),{style:'concise',humor:false,questions:false,saved:true})}],
 ['allowlist only',()=>{const s=store();createVoicePreferences(s).save({style:'warm',name:'Roman',transcript:'private',audio:'data'},true);assert.deepEqual(Object.keys(JSON.parse(s.getItem(voicePreferencesKey))).sort(),['consent','humor','questions','style','version'])}],
 ['invalid types',()=>assert.deepEqual(sanitizeVoicePreferences({style:'invalid',humor:'false',questions:0}),{style:'balanced',humor:true,questions:true})],
 ['corrupt storage',()=>{const s=store();s.setItem(voicePreferencesKey,'bad json');assert.equal(createVoicePreferences(s).snapshot().saved,false)}],
 ['consent absent',()=>{const s=store();s.setItem(voicePreferencesKey,JSON.stringify({version:1,style:'warm'}));assert.equal(createVoicePreferences(s).snapshot().style,'balanced')}],
 ['clear saved values',()=>{const s=store(),p=createVoicePreferences(s);p.save({style:'warm'},true);assert.equal(p.clear().ok,true);assert.equal(s.getItem(voicePreferencesKey),null);assert.equal(p.snapshot().style,'balanced')}],
 ['storage denied',()=>{const p=createVoicePreferences({getItem(){throw Error()},setItem(){throw Error()},removeItem(){throw Error()}});assert.equal(p.save({style:'warm'},true).ok,false);assert.equal(p.clear().ok,false)}],
 ['character initializes from settings',()=>{const c=createVoiceCharacter();c.reset({style:'concise',humor:false});assert.equal(c.choose('hello',['Привет!','Рада тебя видеть!']),'Привет!');assert.equal(c.choose('joke',['Шутка']),null)}],
 ['initiative honors disabled setting',()=>{const i=createVoiceInitiative();i.reset({questions:false});assert.equal(i.route('Мне скучно',{kind:'intelligence'},{dialogue:true}).answer,'Я здесь.')}],
 ['ordinary session changes not saved',()=>{const s=store(),p=createVoicePreferences(s);p.save({style:'warm'},true);const c=createVoiceCharacter();c.reset(p.snapshot());c.control('Говори короче');assert.equal(createVoicePreferences(s).snapshot().style,'warm')}],
 ['reset character defaults',()=>{const c=createVoiceCharacter();c.reset({style:'warm',humor:false});c.reset();assert.deepEqual(c.snapshot(),{style:'balanced',humor:true})}]
];
for(const [name,fn] of checks){fn();console.log('PASS '+name)}
console.log(checks.length+'/'+checks.length+' PASS');
