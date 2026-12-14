import test from 'node:test';
import assert from 'node:assert/strict';
import {searchIntent,adaptiveSearch} from '../adaptive-search.mjs';

test('V123 only explicit answer requests select model',()=>{
 assert.deepEqual(searchIntent('Сэйви, найди в нашем поиске: акустика'),{mode:'instant',query:'акустика'});
 assert.deepEqual(searchIntent('Сэйви, ответь по нашей базе: что такое SQLite?'),{mode:'intelligent',query:'что такое SQLite?'});
 assert.deepEqual(searchIntent('объясни по нашему поиску JSON'),{mode:'intelligent',query:'JSON'});
 for(const q of ['что такое SQLite?','включи музыку','запомни ответь по нашей базе: тест','ответь по нашей базе:','ответь по нашей базе '+'x'.repeat(401)])assert.equal(searchIntent(q),null);
});
test('V123 instant route never calls the model',async()=>{
 const expected={status:'extracts',text:'Источник',sources:[]};
 const result=await adaptiveSearch({mode:'instant',query:'SQLite'},'root',{instant:async(q,root)=>{assert.equal(q,'SQLite');assert.equal(root,'root');return expected},intelligent:async()=>assert.fail('unexpected model call')});
 assert.equal(result,expected);
});
test('V123 intelligent draft includes retrieved source links and preserves honest failure',async()=>{
 const result=await adaptiveSearch({mode:'intelligent',query:'SQLite'},'root',{instant:async()=>assert.fail('unexpected instant call'),intelligent:async()=>({status:'draft',text:'Ответ [1]',sources:[{id:1,title:'SQLite',url:'https://example.org/a'}],verifiedClaims:false})});
 assert.match(result.text,/\[1\] SQLite — https:\/\/example\.org\/a/);
 assert.equal(result.verifiedClaims,false);
 const failure={status:'empty',text:'Недостаточно данных',sources:[]};
 assert.equal(await adaptiveSearch({mode:'intelligent',query:'SQLite'},'root',{intelligent:async()=>failure}),failure);
});
