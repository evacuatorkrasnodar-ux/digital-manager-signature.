import test from 'node:test';
import assert from 'node:assert/strict';
import {answerFromWebIndex} from '../seyveo-index-answer.mjs';

const rows=[
 {url:'https://example.org/a',label:'SQLite',snippet:'SQLite uses transactions.',partial:false,archive:true,fetched_at:1700000000},
 {url:'https://example.org/duplicate',label:'Duplicate',snippet:'SQLite uses transactions.',partial:false},
 {url:'https://example.org/b',label:'Other',snippet:'Partial match.',partial:true},
 {url:'javascript:alert(1)',label:'Unsafe',snippet:'Unsafe link.',partial:false}
];
const lookup=async()=>({status:'ok',results:rows});
const answer=(text)=>async()=>({status:'answered',route:'local',text});

test('V122 intelligent answer reuses bounded evidence and never requests cloud',async()=>{
 const r=await answerFromWebIndex('SQLite','root',{lookup,answerModel:async p=>{
  assert.equal(p.allowCloud,false);
  assert.equal(p.mode,'private');
  assert.match(p.message,/SQLite uses transactions/);
  assert.doesNotMatch(p.message,/Partial match|Unsafe link|Duplicate/);
  return {status:'answered',route:'local',text:'SQLite использует транзакции. [1]'};
 }});
 assert.equal(r.status,'draft');
 assert.equal(r.sources.length,1);
 assert.equal(r.sources[0].url,'https://example.org/a');
 assert.equal(r.sources[0].archive,true);
 assert.equal(r.verifiedClaims,false);
 assert.equal(r.external,false);
 assert.match(r.text,/не проверены независимо/);
});
test('V122 rejects missing or invented citations and model-generated links',async()=>{
 for(const draft of ['Без источника','Неверный источник [2]','Ссылка https://fake.example [1]','[1](https://fake.example)','x'.repeat(4001)+' [1]']){
  const r=await answerFromWebIndex('SQLite','root',{lookup,answerModel:answer(draft)});
  assert.equal(r.status,'insufficient');
  assert.match(r.text,/https:\/\/example\.org\/a/);
  assert.doesNotMatch(r.text,/fake\.example/);
 }
});
test('V122 no usable source never calls model; failed model retains evidence',async()=>{
 let calls=0;
 const r=await answerFromWebIndex('SQLite','root',{lookup:async()=>({status:'empty',results:[]}),answerModel:async()=>{calls++}});
 assert.equal(r.status,'empty');
 assert.equal(calls,0);
 const failure=await answerFromWebIndex('SQLite','root',{lookup,answerModel:async()=>{throw Error('offline')}});
 assert.equal(failure.status,'unavailable');
 assert.equal(failure.sources.length,1);
 assert.match(failure.text,/SQLite uses transactions/);
});
