import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,unlink,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {loadKnowledgeLibrary,retrieveKnowledge} from './knowledge-engine.mjs';
const doc={id:'test-reference',topic:'technology',title:'Проверка акустики',source:'Тестовый источник',approved:true,text:'Проверка акустики помещения помогает определить особенности звука и отражений.'};
async function setup(t){
 const directory=await mkdtemp(join(tmpdir(),'seyveo-knowledge-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const file=join(directory,'reference.json');
 await writeFile(file,JSON.stringify(doc));
 return {directory,file};
}
test('unchanged documents reuse immutable chunks and preserve ranking',async t=>{
 const {directory}=await setup(t);
 const first=await loadKnowledgeLibrary({directory});
 const second=await loadKnowledgeLibrary({directory});
 assert.notEqual(first,second);
 assert.equal(first[0],second[0]);
 assert.ok(Object.isFrozen(second[0]));
 assert.deepEqual(retrieveKnowledge('проверка акустики',first),retrieveKnowledge('проверка акустики',second));
 first.pop();
 assert.equal((await loadKnowledgeLibrary({directory})).length,1);
});
test('editing or withdrawing approval replaces cached knowledge',async t=>{
 const {directory,file}=await setup(t);
 const first=await loadKnowledgeLibrary({directory});
 await writeFile(file,JSON.stringify({...doc,text:doc.text+' Новый проверенный материал.'}));
 const updated=await loadKnowledgeLibrary({directory});
 assert.notEqual(first[0],updated[0]);
 assert.match(updated[0].text,/Новый проверенный материал/);
 await writeFile(file,JSON.stringify({...doc,approved:false}));
 assert.deepEqual(await loadKnowledgeLibrary({directory}),[]);
});
test('deleted files and other directories cannot reuse old approved content',async t=>{
 const {directory,file}=await setup(t);
 const other=await mkdtemp(join(tmpdir(),'seyveo-empty-'));
 t.after(()=>rm(other,{recursive:true,force:true}));
 assert.equal((await loadKnowledgeLibrary({directory})).length,1);
 assert.deepEqual(await loadKnowledgeLibrary({directory:other}),[]);
 await unlink(file);
 assert.deepEqual(await loadKnowledgeLibrary({directory}),[]);
});
