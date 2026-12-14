import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
const live=await readFile(new URL('../assets/seyveo-live-search-request.js',import.meta.url),'utf8');
const hub=await readFile(new URL('../assets/seyveo-search-hub.js',import.meta.url),'utf8');
function stand(status){
 const calls=[];
 const window={localStorage:{getItem:()=> 'yes'},fetch:async(url)=>{
  calls.push(url);
  return url.endsWith('-status')?{ok:true,json:async()=>({configured:true})}:{ok:false,status};
 }};
 runInNewContext(live,{window,URL});
 runInNewContext(hub,{window});
 return {window,calls};
}
test('search hub preserves failure reason and does not retry',async()=>{
 for(const [status,reason] of [[429,'rate-limit'],[403,'access-denied'],[400,'invalid-query'],[404,'endpoint-missing'],[503,'server-error']]){
  const {window,calls}=stand(status);
  const out=await window.SEYVEO_SEARCH_HUB.searchPublic('акустика');
  assert.equal(out.status,'unavailable');
  assert.equal(out.reason,reason);
  assert.equal(calls.length,2);
 }
});
test('recovery messages explain concrete next steps without claiming a diagnosis',()=>{
 const {window}=stand(429),api=window.SEYVEO_LIVE_SEARCH_REQUEST;
 assert.match(api.recoveryMessage(api.searchFailure(429)),/лимит/);
 assert.match(api.recoveryMessage('timeout'),/Не дождалась/);
 assert.match(api.recoveryMessage('access-denied'),/отклонил доступ/);
 assert.match(api.recoveryMessage('not-configured'),/не подключён/);
 assert.match(api.recoveryMessage('unknown'),/соединение/);
});
test('missing permission stops before any network request',async()=>{
 const {window,calls}=stand(429);
 window.localStorage.getItem=()=>null;
 assert.equal((await window.SEYVEO_SEARCH_HUB.searchPublic('акустика')).status,'consent-required');
 assert.equal(calls.length,0);
});
