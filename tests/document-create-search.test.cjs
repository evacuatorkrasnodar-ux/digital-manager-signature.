const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const studio=fs.readFileSync(path.join(__dirname,'../assets/seyveo-docs-studio.js'),'utf8');
const search=fs.readFileSync(path.join(__dirname,'../assets/seyveo-global-search.js'),'utf8');
test('create reuses the shared search and existing template controls',()=>{
 assert.match(studio,/scope:'document-create',studioDialog:scannerSheet/);
 assert.match(studio,/searchContent\.replaceChildren\(sectionTitle,examples,templateEmpty,resume\)/);
 assert.match(studio,/library\(\)\.listTemplates\(area\)/);
 assert.match(studio,/library\(\)\.getTemplate\(area,item\.id\)/);
});
test('document create search deliberately separates private templates and internet',()=>{
 assert.match(search,/if\(documentTopic\)\{\s*if\(!isDocumentPublicLookup\(query\)\)return;\s*if\(!window\.confirm/);
 assert.match(search,/documentCreatePicker\.render\(results,raw\)/);
 assert.match(search,/if\(await picker\.leave\(\)\)\{if\(active\)close\(\);openSayvi\(query\?'Создай документ: '\+query:/);
 assert.match(search,/documentCreatePicker&&studioSearchDialog\?\.contains\(event\.target\)/);
});
