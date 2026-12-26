const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=name=>fs.readFileSync(path.join(__dirname,'../assets',name),'utf8');
test('approval flow uses the common Documents header but keeps standalone fallback',()=>{
 const center=src('documents-center.js'),flow=src('seyveo-document-flow.js');
 assert.match(center,/title\.textContent=view==='flow'\?'Согласования':'Документы'/);
 assert.match(flow,/flowHeaderTarget\.append\(menu\);flowHeaderMenu=menu/);
 assert.match(flow,/else\{lead\.append\(menu\);main\.append\(lead\);\}/);
 assert.match(flow,/flowHeaderMenu\?\.remove\(\);flowHeaderMenu=null;flowHeaderTarget=null/);
 assert.match(flow,/Демо · без отправки/);
 assert.match(flow,/Учебный пример/);
});
