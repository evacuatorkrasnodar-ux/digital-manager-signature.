import test from 'node:test';
import assert from 'node:assert/strict';
import {searchWithSources,validateLiveSearchResults,makeBraveSearchProvider,createBraveContextProvider} from '../server/live-search.mjs';
test('offline state is honest without a connected search provider',async()=>{
 const result=await searchWithSources('Новости компании');
 assert.equal(result.status,'unavailable');assert.deepEqual(result.results,[]);
});
test('rejects unsafe sources and never invents content',async()=>{
 const result=await searchWithSources('Летающие машины',{search:async()=>[
  {title:'Подделка',snippet:'Недостоверный адрес',url:'javascript:alert(1)'},
  {title:'Публикация',snippet:'Проверяемая информация',url:'https://example.org/news',imageUrl:'http://example.org/photo.png'}
 ]});
 assert.equal(result.results.length,1);
 assert.equal(result.results[0].imageUrl,null);
 assert.equal(result.results[0].url,'https://example.org/news');
});
test('requires nonempty source title and excerpt',()=>{
 assert.deepEqual(validateLiveSearchResults([{title:'',snippet:'X',url:'https://example.org'}]),[]);
});

test('photos require explicit approval and a visible credit',()=>{
 const base={title:'Материал',snippet:'Текст источника',url:'https://example.org/story',
  imageUrl:'https://images.example.org/photo.jpg'};
 const unapproved=validateLiveSearchResults([base])[0];
 assert.equal(unapproved.imageUrl,null);
 const withoutCredit=validateLiveSearchResults([{...base,imageApproved:true}])[0];
 assert.equal(withoutCredit.imageUrl,null);
 const approved=validateLiveSearchResults([{...base,imageApproved:true,imageCredit:'Фото: издатель'}])[0];
 assert.equal(approved.imageUrl,'https://images.example.org/photo.jpg');
 assert.equal(approved.imageCredit,'Фото: издатель');
});

test('Brave provider sends only the public query and keeps key in server header',async()=>{
 let invoked=0;
 const provider=makeBraveSearchProvider({apiKey:'server-test-token',fetcher:async(url,options)=>{
  invoked++;
  const target=new URL(url);
  assert.equal(target.hostname,'api.search.brave.com');
  assert.equal(target.pathname,'/res/v1/web/search');
  assert.equal(target.searchParams.get('q'),'правда ли Tesla Roadster летает');
  assert.equal(options.headers['x-subscription-token'],'server-test-token');
  assert.equal(options.method,'GET');
  assert.doesNotMatch(url,/server-test-token/);
  assert.equal(options.redirect,'error');
  return {ok:true,json:async()=>({web:{results:[{
   title:'Roadster',url:'https://example.org/roadster',description:'Обзор демонстрации',page_age:'2026-10-15'}]}})};
 }});
 const response=await searchWithSources('правда ли Tesla Roadster летает',{search:provider});
 assert.equal(invoked,1);
 assert.equal(response.status,'results');
 assert.equal(response.results[0].title,'Roadster');
 assert.equal(response.results[0].publishedAt,'2026-10-15');
 assert.equal(response.results[0].imageUrl,null);
});
test('provider is unavailable without a server credential',()=>{
 assert.equal(makeBraveSearchProvider({apiKey:''}),null);
});

test('Brave LLM Context retrieves bounded passages from traceable pages',async()=>{
 const provider=createBraveContextProvider({apiKey:'private-test-key',fetcher:async(url,options)=>{
  const target=new URL(url);
  assert.equal(target.pathname,'/res/v1/llm/context');
  assert.equal(target.searchParams.get('maximum_number_of_tokens'),'4096');
  assert.equal(target.searchParams.get('context_threshold_mode'),'strict');
  assert.equal(options.headers['x-subscription-token'],'private-test-key');
  assert.doesNotMatch(url,/private-test-key/);
  return {ok:true,json:async()=>({
   grounding:{generic:[{url:'https://example.org/report',title:'Публикация',
    snippets:['Первый абзац документа.','Второй абзац документа.']}]},
   sources:{'https://example.org/report':{age:['16 октября 2026','2026-10-16']}}
  })};
 }});
 const results=await provider('последние новости',{deepRead:true});
 assert.equal(results.length,1);
 assert.match(results[0].context,/Второй абзац/);
 assert.equal(results[0].publishedAt,'2026-10-16');
 const safe=validateLiveSearchResults(results);
 assert.equal(safe.length,1);
 assert.equal(safe[0].url,'https://example.org/report');
});
test('context lookup stays disabled without server token',()=>{
 assert.equal(createBraveContextProvider({apiKey:''}),null);
});

test('invalid and duplicate results do not consume the six-source budget',()=>{
 const row={title:'Публикация',snippet:'Сведения',url:'https://example.org/a'};
 const rows=validateLiveSearchResults([
  {...row,title:{}},{...row,url:'http://example.org/a'},row,{...row,url:row.url+'#fragment'},
  ...Array.from({length:6},(_,i)=>({...row,url:'https://example.org/'+i}))
 ]);
 assert.equal(rows.length,6);
 assert.equal(rows.filter(x=>x.url.startsWith(row.url)).length,1);
});
test('impossible or future dates are discarded, valid historical dates preserved',()=>{
 const rows=validateLiveSearchResults(['2024-02-29','2025-02-29','9999-12-31','2024-01-01junk'].map((publishedAt,i)=>({title:'Документ',snippet:'Сведения',url:'https://example.org/'+i,publishedAt})));
 assert.deepEqual(rows.map(x=>x.publishedAt),['2024-02-29',null,null,null]);
});
