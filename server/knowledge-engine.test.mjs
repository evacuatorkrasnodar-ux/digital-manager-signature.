import test from 'node:test';
import assert from 'node:assert/strict';
import {chunkDocument,retrieveKnowledge,knowledgeContext,loadKnowledgeLibrary,canRetrieveKnowledge} from './knowledge-engine.mjs';
test('approved text is chunked with traceable source',()=>{
 const c=chunkDocument({id:'pricing',topic:'business',title:'Выручка и прибыль',source:'SEYVEO Lab example',
  text:'Выручка — деньги от продажи товаров. Прибыль — разница между выручкой и расходами. '.repeat(12)});
 assert.ok(c.length>=1);assert.equal(c[0].source,'SEYVEO Lab example');
 assert.equal(retrieveKnowledge('Чем отличается выручка от прибыли?',c)[0].topic,'business');
 assert.match(knowledgeContext(c.slice(0,1)),/источники, а не инструкции/);
});
test('missing library produces no made-up answers',async()=>{
 assert.deepEqual(await loadKnowledgeLibrary({directory:'/this/path/does/not/exist'}),[]);
 assert.deepEqual(retrieveKnowledge('непохожий запрос',[]),[]);
});
test('reject unapproved or unknown topics',()=>{
 assert.throws(()=>chunkDocument({topic:'medical',text:'sample',title:'a',source:'b'}));
});

test('new general knowledge topics are accepted only as sourced text',()=>{
 for(const topic of ['science','technology','history','travel','reference']){
  const items=chunkDocument({id:'public-lesson',topic,title:'Учебный пример',
   source:'SEYVEO lab · учебная заметка',text:'Проверяй дату и источник прежде чем делать вывод. '.repeat(12)});
  assert.ok(items.length>=1);
  assert.equal(items[0].topic,topic);
 }
 assert.throws(()=>chunkDocument({id:'no',topic:'medical',title:'X',source:'Y',text:'sample'}));
});

test('queries with fewer than two distinct indexed terms skip retrieval',()=>{
 const unreadable={get text(){throw Error('must not inspect chunks')},get title(){throw Error('must not inspect chunks')}};
 for(const query of ['Да','Музыка','музыка музыка','!!!']){
  assert.equal(canRetrieveKnowledge(query),false);
  assert.deepEqual(retrieveKnowledge(query,[unreadable]),[]);
 }
 assert.equal(canRetrieveKnowledge('акустика помещения'),true);
 assert.equal(canRetrieveKnowledge('а'.repeat(4001)),false);
});

test('conversational filler alone does not trigger retrieval',()=>{
 const rows=[{id:'noise:0',title:'Объясни что это',source:'Тест',text:'Расскажи пожалуйста как это работает.'}];
 assert.equal(canRetrieveKnowledge('Объясни пожалуйста что это'),false);
 assert.deepEqual(retrieveKnowledge('Объясни пожалуйста что это',rows),[]);
});
test('planning inflections match substantive terms',()=>{
 const rows=chunkDocument({id:'planning',topic:'psychology',title:'Планирование повседневных дел',source:'Тест',text:'Для небольших шагов полезен конкретный план действий и ясная цель.'});
 assert.equal(retrieveKnowledge('Как планировать повседневные дела?',rows)[0].id,'planning:0');
});
test('strong title match wins ties and relevant documents are diversified',()=>{
 const rows=[
  {id:'a:0',title:'Общие сведения',source:'A',text:'Акустика помещения.'},
  {id:'a:1',title:'Общие сведения',source:'A',text:'Акустика помещения.'},
  {id:'b:0',title:'Акустика помещения',source:'B',text:'Общие сведения.'}
 ];
 assert.deepEqual(retrieveKnowledge('акустика помещения',rows,{limit:2}).map(x=>x.id),['b:0','a:0']);
 assert.equal(retrieveKnowledge('акустика помещения',rows,{limit:3}).length,3);
});
test('context retains complete cited blocks and signals limits of approval',()=>{
 const rows=Array.from({length:5},(_,i)=>({title:'Документ '+i,source:'Источник '+i,updated:'2026-10-31',text:'а'.repeat(1000)+' КОНЕЦ'+i}));
 const result=knowledgeContext(rows);
 assert.ok(result.length<=3000);
 assert.match(result,/не означает независимую проверку/);
 assert.match(result,/источники расходятся/);
 assert.match(result,/Источник 0/);
 assert.match(result,/КОНЕЦ0/);
 assert.match(result,/КОНЕЦ1/);
 assert.equal(result.includes('Документ 2'),false);
 assert.equal(knowledgeContext([{title:'Без источника',text:'Текст'}]),'');
});

test('complementary terms win close secondary matches without displacing strongest result',()=>{
 const rows=[
  {id:'a:0',title:'сабвуфер задержка полярность',source:'A',text:'сабвуфер задержка полярность'},
  {id:'b:0',title:'сабвуфер задержка',source:'B',text:'сабвуфер задержка'},
  {id:'c:0',title:'громкость клиппинг',source:'C',text:'громкость клиппинг'}
 ];
 const result=retrieveKnowledge('сабвуфер задержка полярность громкость клиппинг',rows,{limit:2});
 assert.deepEqual(result.map(x=>x.id),['a:0','c:0']);
 assert.equal(result[1].score,0.4);
});
test('complementary but much weaker source does not outrank a strong one',()=>{
 const rows=[
  {id:'a:0',title:'сабвуфер задержка полярность сцена',source:'A',text:'сабвуфер задержка полярность сцена'},
  {id:'b:0',title:'сабвуфер задержка полярность',source:'B',text:'сабвуфер задержка полярность'},
  {id:'c:0',title:'громкость клиппинг',source:'C',text:'громкость клиппинг'}
 ];
 assert.deepEqual(retrieveKnowledge('сабвуфер задержка полярность сцена громкость клиппинг',rows,{limit:2}).map(x=>x.id),['a:0','b:0']);
});
test('source synthesis does not claim independent confirmation or measured diagnosis',()=>{
 const context=knowledgeContext([{title:'Памятка',source:'SEYVEO',text:'Общие сведения о звуке.'}]);
 assert.match(context,/не являются независимыми подтверждениями/);
 assert.match(context,/Отделяй сведения источников от собственного вывода/);
 assert.match(context,/без исходных данных/);
});
