import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
const js=await readFile(new URL('../assets/seyveo-live-search-request.js',import.meta.url),'utf8');
const window={};
runInNewContext(js,{window,URL});
const api=window.SEYVEO_LIVE_SEARCH_REQUEST;
const now=Date.parse('2026-12-14T12:00:00Z');
const payload={status:'results',results:[
 {title:'Акустика',url:'https://example.com/audio',snippet:'Акустические свойства помещения влияют на звучание.',publishedAt:'2026-11-01'},
 {title:'Звук',url:'https://example.org/audio',snippet:'Материал о настройке звука.',publishedAt:null},
 {title:'Недоверенная ссылка',url:'javascript:alert(1)',snippet:'Не должна попасть в контекст.'}
]};
test('explicit contextual follow-ups are distinguished from new tasks',()=>{
 assert.equal(api.followUpKind('Сэйви, а подробнее?'),'details');
 assert.equal(api.followUpKind('А какие источники?'),'sources');
 assert.equal(api.followUpKind('Это актуально?'),'dates');
 assert.equal(api.followUpKind('Включи музыку'),null);
 assert.equal(api.followUpKind('Расскажи подробнее про другое'),null);
});
test('context uses only normalized retrieved sources and no fetch',()=>{
 const c=api.makePublicContext(payload,'акустика',now);
 assert.equal(c.rows.length,2);
 assert.match(api.contextReply(c,'sources',now),/https:\/\/example.com\/audio/);
 assert.doesNotMatch(api.contextReply(c,'sources',now),/javascript:/);
 assert.match(api.contextReply(c,'dates',now),/2026-11-01/);
 assert.match(api.contextReply(c,'dates',now),/дата публикации неизвестна/);
 assert.match(api.contextReply(c,'details',now),/Нового поиска не выполняла/);
});
test('context expires after three minutes and empty results establish no topic',()=>{
 const c=api.makePublicContext(payload,'акустика',now);
 assert.equal(api.contextReply(c,'details',now+180000),null);
 assert.equal(api.makePublicContext({status:'empty',results:[]},'акустика',now),null);
});
