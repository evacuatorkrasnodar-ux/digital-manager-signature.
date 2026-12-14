import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
const js=await readFile(new URL('../assets/assistant-local-actions.js',import.meta.url),'utf8');
// Isolate the production local action closure from the separate editor handoff.
const boundary=js.indexOf('/* Visible local execution:');
assert.ok(boundary>0);
function stand(){
 const writes=[];
 const window={location:{hash:'#home'},dispatchEvent(event){writes.push(event.detail);event.detail.result={status:'saved'};}};
 runInNewContext(js.slice(0,boundary),{window,CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail;}}});
 return {api:window.SEYVEO_LOCAL_ACTIONS,writes,window};
}
test('only explicit full-phrase agreement confirms, not acknowledgement or negation',()=>{
 const {api}=stand();
 for(const x of ['Да','Да, всё верно','Сэйви, да, сохрани!'])assert.equal(api.dialogueReply(x),'confirm');
 for(const x of ['Ага','Угу','Окей','Понятно'])assert.equal(api.dialogueReply(x),'ack');
 for(const x of ['Ой, нет','Нет, спасибо','Не записывай'])assert.equal(api.dialogueReply(x),'cancel');
 for(const x of ['Да, но завтра','Нет, лучше в восемь','Включи музыку'])assert.equal(api.dialogueReply(x),null);
});
test('acknowledgement never becomes a task title and does not commit',()=>{
 const {api,writes}=stand();
 assert.equal(api.beginCreation('Создай дело').status,'clarify');
 assert.equal(api.followPendingLocal('Ага').status,'clarify');
 assert.equal(api.followPendingLocal('Да').status,'clarify');
 assert.equal(writes.length,0);
 assert.equal(api.followPendingLocal('Ой, нет').status,'cancelled');
 assert.equal(api.followPendingLocal('Да'),null);
});
test('completed task draft requires explicit approval; cancellation and stale route block writes',()=>{
 const {api,writes,window}=stand();
 api.beginCreation('Создай дело');api.followPendingLocal('Проверить звук');
 assert.equal(api.followPendingLocal('без срока').status,'clarify');
 assert.equal(api.followPendingLocal('Окей').status,'clarify');
 assert.equal(writes.length,0);
 assert.equal(api.followPendingLocal('Да, всё верно').status,'saved');
 assert.equal(writes.length,1);
 assert.equal(api.followPendingLocal('Да'),null);
 api.beginCreation('Создай дело');api.followPendingLocal('Другой тест');api.followPendingLocal('без срока');
 window.location.hash='#music';
 assert.equal(api.followPendingLocal('Да'),null);
 assert.equal(writes.length,1);
});
