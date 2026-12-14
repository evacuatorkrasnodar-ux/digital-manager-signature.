import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createResearchMemory,publicResearchRows} from './research-memory.mjs';

async function fixture(t){
 const dir=await mkdtemp(join(tmpdir(),'seyveo-memory-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const file=join(dir,'memory.json');
 let now=Date.UTC(2026,0,1);
 return {file,clock:()=>now,advance:ms=>{now+=ms}};
}
const source=(name,title,snippet)=>({url:'https://example.com/'+name,title,snippet});

test('direct evidence outranks topic-only matches even when listed later',async t=>{
 const f=await fixture(t),memory=createResearchMemory(f);
 const receipt=memory.stage('акустика сабвуфер',[
  source('unrelated','Обзор','Описание автомобиля'),
  source('direct','Акустика и сабвуфер','Настройка акустики')
 ]);
 assert.equal((await memory.save(receipt.id)).status,'saved');
 const rows=await memory.search('акустика сабвуфер');
 assert.equal(rows[0].source,'https://example.com/direct');
 assert.ok(rows[0].score>rows[1].score);
 assert.equal(rows[0].verified,false);
});

test('only explicit saves persist and receipts are single-use',async t=>{
 const f=await fixture(t),memory=createResearchMemory(f);
 const receipt=memory.stage('акустика',[source('a','Акустика','Настройка звука')]);
 assert.deepEqual(await memory.search('акустика'),[]);
 assert.equal((await memory.save(receipt.id)).status,'saved');
 assert.equal((await memory.save(receipt.id)).status,'expired');
 const reopened=createResearchMemory(f);
 assert.equal((await reopened.search('акустика')).length,1);
 const duplicate=memory.stage('акустика',[source('a','Акустика','Настройка звука')]);
 assert.equal((await memory.save(duplicate.id)).status,'already');
});

test('expired receipts cannot write to the library',async t=>{
 const f=await fixture(t),memory=createResearchMemory(f);
 const receipt=memory.stage('акустика',[source('a','Акустика','Настройка звука')]);
 f.advance(600000);
 assert.equal((await memory.save(receipt.id)).status,'expired');
 assert.deepEqual(await memory.search('акустика'),[]);
});

test('source normalization removes duplicate links and rejects non-HTTPS',()=>{
 const rows=publicResearchRows([
  source('a#first','Акустика','Настройка'),
  source('a#second','Акустика','Настройка'),
  {url:'http://example.com/b',title:'Обзор',snippet:'Текст'}
 ]);
 assert.equal(rows.length,1);
 assert.equal(rows[0].url,'https://example.com/a');
 assert.equal(rows[0].factChecked,false);
});


test('Russian word forms and bounded cross-language audio concepts match offline',async t=>{
 const f=await fixture(t),memory=createResearchMemory(f);
 const receipt=memory.stage('звуковое оборудование',[source('a','Настройка subwoofer','Как настроить сабвуфер и эквалайзер')]);
 await memory.save(receipt.id);
 assert.equal((await memory.search('сабвуфера'))[0].source,'https://example.com/a');
 const rows=await memory.search('equalizer');
 assert.equal(rows[0].source,'https://example.com/a');
 assert.equal(rows[0].matchKind,'concept');
 assert.deepEqual(await memory.search('вулкан'),[]);
});
test('a topic-only synonym does not imply matching evidence',async t=>{
 const f=await fixture(t),memory=createResearchMemory(f);
 const receipt=memory.stage('эквалайзер',[source('a','Автомобиль','Описание кузова')]);
 await memory.save(receipt.id);
 assert.deepEqual(await memory.search('equalizer'),[]);
});
test('filler words are ignored and lexical evidence outranks concept aliases',async t=>{
 const f=await fixture(t),memory=createResearchMemory(f);
 const receipt=memory.stage('аудио',[source('a','Equalizer','Audio equipment'),source('b','Эквалайзер','Настройка звука')]);
 await memory.save(receipt.id);
 const rows=await memory.search('пожалуйста покажи эквалайзер');
 assert.equal(rows[0].source,'https://example.com/b');
 assert.equal(rows[1].source,'https://example.com/a');
});
