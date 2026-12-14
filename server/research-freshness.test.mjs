import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
const js=await readFile(new URL('../assets/seyveo-live-search-request.js',import.meta.url),'utf8');
const window={};
runInNewContext(js,{window,URL});
const api=window.SEYVEO_LIVE_SEARCH_REQUEST;
const now=new Date('2026-12-14T12:00:00Z');

test('time-sensitive requests distinguish unknown dates and outdated publications',()=>{
 const r=api.freshnessEvidence([{publishedAt:'2026-11-01'},{publishedAt:''},{publishedAt:'2027-01-01'}],'курс валют сегодня',now);
 assert.equal(r.timeSensitive,true);
 assert.equal(r.unknown,2);
 assert.equal(r.ageDays,43);
 assert.match(r.message,/не подтверждает актуальность/);
});

test('same-day publication does not prove a fact is current',()=>{
 const r=api.freshnessEvidence([{publishedAt:'2026-12-14'}],'новости сегодня',now);
 assert.equal(r.ageDays,0);
 assert.match(r.message,/не доказывает/);
});

test('date differences are disclosed but not treated as contradictions',()=>{
 const r=api.freshnessEvidence([{publishedAt:'2026-10-01'},{publishedAt:'2026-12-01'}],'акустика',now);
 assert.equal(r.timeSensitive,false);
 assert.equal(r.spreadDays,61);
 assert.match(r.message,/разным периодам/);
});

test('invalid calendar dates are unknown',()=>{
 const r=api.freshnessEvidence([{publishedAt:'2026-02-30'}],'сегодня',now);
 assert.equal(r.unknown,1);
 assert.equal(r.ageDays,null);
});
