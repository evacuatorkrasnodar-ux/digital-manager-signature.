import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {normalizeHome,createSharedHomeStore} from '../server/shared-home.mjs';
const legacy={items:['music','notebook'],businessItems:[],showSmart:true};
test('legacy Home preferences default to visible captions',()=>{
 assert.equal(normalizeHome(legacy).showLabels,true);
 assert.equal(normalizeHome({...legacy,showLabels:false}).showLabels,false);
 assert.throws(()=>normalizeHome({...legacy,showLabels:'false'}));
});
test('shared preference persists captions across restarts and older clients',()=>{
 const dir=mkdtempSync(join(tmpdir(),'seyveo-labels-')),file=join(dir,'home.json');
 try{
  writeFileSync(file,JSON.stringify({version:1,revision:'old',preference:legacy}));
  let store=createSharedHomeStore(file);
  assert.equal(store.read().preference.showLabels,true);
  const updated=store.handle({action:'home-save',revision:'old',preference:{...legacy,showLabels:false}}).home;
  assert.equal(updated.preference.showLabels,false);
  store=createSharedHomeStore(file);
  assert.equal(store.read().preference.showLabels,false);
  const fromOlder=store.handle({action:'home-save',revision:updated.revision,preference:{...legacy,items:['browser']}}).home;
  assert.equal(fromOlder.preference.showLabels,false);
  assert.deepEqual(fromOlder.preference.items,['browser']);
  const conflict=store.handle({action:'home-save',revision:updated.revision,preference:{...legacy,showLabels:true}});
  assert.equal(conflict.conflict,true);assert.equal(conflict.home.preference.showLabels,false);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
