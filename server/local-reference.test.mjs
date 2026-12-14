import test from 'node:test';
import assert from 'node:assert/strict';
import {referenceTopic,localReferenceAnswer} from './intelligence/local-reference.mjs';
import {loadKnowledgeLibrary} from './knowledge-engine.mjs';
import {fileURLToPath} from 'node:url';
const directory=fileURLToPath(new URL('../knowledge/approved/',import.meta.url));
test('exact reference requests use a real approved source without a model',async()=>{
 const docs=await loadKnowledgeLibrary({directory});
 const topic=referenceTopic('Сэйви, что такое CRM?');
 assert.equal(topic,'crm');
 const answer=localReferenceAnswer(topic,docs);
 assert.equal(answer.source,'approved-local-reference');
 assert.match(answer.text,/CRM и последовательная работа с заявками/);
 assert.match(answer.text,/Источник:/);
});
test('fresh, sensitive, contextual and image questions bypass the fast reference route',()=>{
 for(const q of ['Что такое актуальные налоги?','Справка: новости сегодня','Справка: диагноз','Что такое мой паспорт'])assert.equal(referenceTopic(q),null);
 assert.equal(referenceTopic('Что такое CRM?',{hasImages:true}),null);
 assert.equal(referenceTopic('Что такое CRM?',{hasHistory:true}),null);
 assert.equal(referenceTopic('Напиши документ'),null);
});
test('unmatched and ambiguous reference topics do not invent answers',async()=>{
 const docs=await loadKnowledgeLibrary({directory});
 assert.equal(localReferenceAnswer('неизвестный термин',docs),null);
 const crm=docs.find(x=>x.id==='business-crm-basics:0');
 assert.equal(localReferenceAnswer('crm',[crm,crm]),null);
});
