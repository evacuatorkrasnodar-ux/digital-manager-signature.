import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createApprovedExampleStore,rankApprovedExamples} from '../approved-learning.mjs';
test('concurrent approvals preserve both examples and exact correction replaces prior answer',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'seyveo-examples-'));
 const location=join(dir,'examples.json');
 try{
  const s=createApprovedExampleStore({location});
  await Promise.all([s.add('Как настроить звук?','Первый ответ.'),s.add('Как составить план?','Другой ответ.')]);
  assert.equal((await s.stats()).count,2);
  await s.add('КАК  НАСТРОИТЬ ЗВУК?','Исправленный ответ.');
  assert.equal((await s.stats()).count,2);
  const reopened=createApprovedExampleStore({location});
  assert.match(await reopened.find('Как настроить звук?'),/Исправленный ответ/);
  assert.doesNotMatch(await reopened.find('Как настроить звук?'),/Первый ответ/);
  assert.equal(JSON.parse(await readFile(location,'utf8')).length,2);
 }finally{await rm(dir,{recursive:true,force:true})}
});
test('direct approval rejects private data and preserves corrupted file',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'seyveo-examples-'));
 const location=join(dir,'examples.json');
 try{
  const s=createApprovedExampleStore({location});
  await assert.rejects(()=>s.add('Обычный вопрос','Пароль: example'),/private-data/);
  await writeFile(location,'broken JSON');
  await assert.rejects(()=>s.add('Обычный вопрос','Обычный ответ.'));
  assert.equal(await readFile(location,'utf8'),'broken JSON');
  assert.equal(await s.find('Обычный вопрос'),'');
  await assert.rejects(()=>s.stats());
 }finally{await rm(dir,{recursive:true,force:true})}
});
test('retrieval uses exact recent correction and ignores unsafe legacy examples',()=>{
 const rows=[
  {question:'Как настроить звук?',answer:'Старый ответ.'},
  {question:'Как настроить звук?',answer:'Новый ответ.'},
  {question:'Как настроить звук дома?',answer:'Похожий ответ.'},
  {question:'Как настроить звук на ПК?',answer:'Пароль: example'}
 ];
 assert.deepEqual(rankApprovedExamples('Как настроить звук?',rows).map(x=>x.answer),['Новый ответ.']);
 assert.deepEqual(rankApprovedExamples('Как настроить звук на ПК?',rows).map(x=>x.answer).includes('Пароль: example'),false);
 assert.deepEqual(rankApprovedExamples('Совсем другая тема',rows),[]);
});

test('different instances preserve concurrent approvals in one file',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'seyveo-approved-concurrent-'));
 const location=join(dir,'examples.json');
 try{
  const a=createApprovedExampleStore({location}),b=createApprovedExampleStore({location});
  await Promise.all([a.add('Как настроить звук?','Первый ответ.'),b.add('Как составить план?','Другой ответ.')]);
  assert.equal((await a.stats()).count,2);
  assert.equal((await b.stats()).count,2);
 }finally{await rm(dir,{recursive:true,force:true})}
});
