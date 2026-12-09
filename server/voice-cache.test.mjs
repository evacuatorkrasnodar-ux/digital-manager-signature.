import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {clockPhrase,fixedPhrases,isFixedVoicePhrase,createFixedVoiceCache} from './voice-cache.mjs';
test('exactly 1440 distinct clock phrases and 75 fixed additions',()=>{
 const times=Array.from({length:1440},(_,i)=>clockPhrase(Math.floor(i/60),i%60));
 assert.equal(new Set(times).size,1440);
 assert.equal(new Set(fixedPhrases).size,1515);
 assert.equal(clockPhrase(0,0),'Сейчас 0 часов 0 минут.');
 assert.equal(clockPhrase(1,21),'Сейчас 1 час 21 минута.');
 assert.equal(clockPhrase(22,14),'Сейчас 22 часа 14 минут.');
 assert.equal(clockPhrase(23,59),'Сейчас 23 часа 59 минут.');
 assert.throws(()=>clockPhrase(24,0),RangeError);
 assert.ok(times.every(isFixedVoicePhrase));
 assert.equal(isFixedVoicePhrase('Личный разговор'),false);
});
test('cache refuses missing approval and arbitrary phrases',async()=>{
 const root=await mkdtemp(join(tmpdir(),'seyveo-cache-test-'));
 try{
  const c=createFixedVoiceCache({root});
  assert.equal(await c.approved(),false);
  assert.equal(await c.read(clockPhrase(0,0)),null);
  assert.equal(await c.store('Личный разговор',Buffer.alloc(64)),false);
 }finally{await rm(root,{recursive:true,force:true})}
});
