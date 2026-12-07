import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../assets/seyveo-music-actions.js',import.meta.url),'utf8');
const sandbox={window:{},document:{getElementById:()=>null},performance:{now:()=>0},localStorage:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}}};
vm.runInNewContext(source,sandbox);
const api=sandbox.window.SEYVEO_MUSIC_ACTIONS;
const cases=[
 [
  "context-interrupted",
  "unknown",
  {
   "hold": false,
   "awaiting": false
  },
  "check",
  true,
  "offer-recovery"
 ],
 [
  "context-interrupted",
  "unknown",
  {
   "hold": true,
   "awaiting": true
  },
  "recover",
  false,
  "recover"
 ],
 [
  "context-interrupted",
  "unknown",
  {
   "hold": false,
   "awaiting": false
  },
  "auto",
  true,
  "recover"
 ],
 [
  "context-interrupted",
  "unknown",
  {
   "hold": true,
   "awaiting": false
  },
  "auto",
  true,
  "experience-hold"
 ],
 [
  "context-interrupted",
  "unknown",
  {
   "hold": false,
   "awaiting": true
  },
  "auto",
  true,
  "observation-pending"
 ],
 [
  "context-interrupted",
  "unknown",
  null,
  "auto",
  true,
  "manual"
 ],
 [
  "context-interrupted",
  "unknown",
  {
   "hold": false,
   "awaiting": false
  },
  "auto",
  false,
  "no-action"
 ],
 [
  "paused",
  "elevated",
  {
   "hold": false,
   "awaiting": false
  },
  "auto",
  true,
  "no-action"
 ],
 [
  "paused",
  "elevated",
  null,
  "recover",
  true,
  "wait"
 ],
 [
  "running",
  "watch",
  null,
  "check",
  false,
  "observe"
 ],
 [
  "radio",
  "no-signal",
  null,
  "recover",
  true,
  "no-action"
 ],
 [
  "media-error",
  "unknown",
  null,
  "recover",
  true,
  "manual"
 ],
 [
  "context-interrupted",
  "unknown",
  {
   "hold": true,
   "awaiting": false
  },
  "core",
  true,
  "offer-recovery"
 ],
 [
  "running",
  "no-signal",
  null,
  "core",
  false,
  "no-action"
 ]
];
for(const [i,c] of cases.entries())test('unified policy '+(i+1),()=>assert.equal(api.unifiedDecision(...c.slice(0,5)),c[5]));
test('new intent is observational',()=>{
 assert.equal(api.systemIntent('Сэйви, проверь интеллект звука!'),'core');
 assert.equal(api.systemIntent('не проверяй интеллект звука'),'');
 const result=api.systemCommand('core');
 assert.equal(result.coreVersion,590);
 assert.equal(result.action,null);
 assert.equal(result.autoRecovery,false);
});
test('existing explicit authorization preserved',()=>{
 assert.equal(api.systemIntent('Сэйви, проверь и восстанови звук'),'recover');
 assert.equal(api.systemIntent('Сэйви, включи автоматическое восстановление звука'),'on');
});
