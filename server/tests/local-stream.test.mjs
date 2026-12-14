import test from 'node:test';
import assert from 'node:assert/strict';
import {askLocalStream,localOptionsFor,localKeepAlive} from '../local-stream.mjs';

const enc=new TextEncoder();
const ollamaLines=[
 {model:'qwen3:4b-instruct',message:{role:'assistant',content:'Привет, '},done:false},
 {model:'qwen3:4b-instruct',message:{role:'assistant',content:'я Сэйви.'},done:false},
 {model:'qwen3:4b-instruct',message:{role:'assistant',content:''},done:true}
];
function mockReader(parts){
 return new ReadableStream({
  start(controller){
   for(const part of parts)controller.enqueue(enc.encode(part));
   controller.close();
  }
 });
}
test('Adaptive token budget chooses short, regular and business responses',()=>{
 assert.equal(localOptionsFor('Ответь коротко: кто ты?').num_predict,350);
 assert.equal(localOptionsFor('Привет!').num_predict,1300);
 assert.equal(localOptionsFor('Расскажи что-нибудь интересное о путешествиях и городах в свободной форме').num_predict,1900);
 assert.equal(localOptionsFor('Расскажи об обычных занятиях, свободном времени, путешествиях, городах, красивых местах и неторопливом отдыхе без дополнительных условий').num_predict,1900);
 assert.equal(localOptionsFor('Предложи три конкретных шага найти клиентов для SEYVEO').num_predict,3200);
 assert.equal(localOptionsFor('Подробно объясни но ответь коротко').num_predict,350);
 assert.equal(localOptionsFor('Привет').num_ctx,6144);
 assert.equal(localOptionsFor('Привет').num_thread,8);
});
test('Stream sends real partial tokens, with bounded local CPU options and no cloud',async()=>{
 const oldFlag=process.env.SEYVEO_ENABLE_LOCAL;
 const oldModel=process.env.SEYVEO_LOCAL_MODEL;
 const oldThreads=process.env.SEYVEO_LOCAL_THREADS;
 const oldFetch=globalThis.fetch;
 process.env.SEYVEO_ENABLE_LOCAL='1';
 process.env.SEYVEO_LOCAL_MODEL='qwen3:4b-instruct';
 process.env.SEYVEO_LOCAL_THREADS='6';
 const data=ollamaLines.map(v=>JSON.stringify(v)+'\n').join('');
 const received=[];
 let request=null;
 globalThis.fetch=async(url,opts)=>{
  request={url,opts};
  // Split NDJSON across UTF-8 chunks, including a Cyrillic word.
  return {ok:true,body:mockReader([data.slice(0,48),data.slice(48,88),data.slice(88)])};
 };
 try{
  const out=await askLocalStream('Ответь коротко: кто ты?',{onDelta:v=>received.push(v)});
  assert.deepEqual(received,['Привет, ','я Сэйви.']);
  assert.equal(out.text,'Привет, я Сэйви.');
  assert.equal(request.url,'http://127.0.0.1:11434/api/chat');
  const body=JSON.parse(request.opts.body);
  assert.equal(body.stream,true);
  assert.equal(body.keep_alive,'15m');
  assert.equal(body.options.num_predict,350);
  assert.equal(body.options.num_ctx,6144);
  assert.equal(body.options.num_thread,6);
  assert.match(body.messages[0].content,/Сэйви/);
  assert.match(body.messages[0].content,/Ollama/);
  assert.equal(body.model,'qwen3:4b-instruct');
  assert.equal(request.opts.headers.authorization,undefined);
 }finally{
  globalThis.fetch=oldFetch;
  for(const [key,value] of [
   ['SEYVEO_ENABLE_LOCAL',oldFlag],
   ['SEYVEO_LOCAL_MODEL',oldModel],
   ['SEYVEO_LOCAL_THREADS',oldThreads]
  ]){
   if(value===undefined)delete process.env[key];else process.env[key]=value;
  }
 }
});
test('Truncated or malformed streamed response never counts as complete',async()=>{
 const oldFetch=globalThis.fetch,oldFlag=process.env.SEYVEO_ENABLE_LOCAL;
 process.env.SEYVEO_ENABLE_LOCAL='1';
 globalThis.fetch=async()=>({
  ok:true,
  body:mockReader([JSON.stringify(ollamaLines[0])+'\n'])
 });
 try{
  await assert.rejects(()=>askLocalStream('Привет'),/incomplete-ollama-response/);
  globalThis.fetch=async()=>({ok:true,body:mockReader(['broken json\n'])});
  await assert.rejects(()=>askLocalStream('Привет'),/invalid-ollama-stream/);
 }finally{
  globalThis.fetch=oldFetch;
  if(oldFlag===undefined)delete process.env.SEYVEO_ENABLE_LOCAL;else process.env.SEYVEO_ENABLE_LOCAL=oldFlag;
 }
});


test('A done frame finishes even if Ollama leaves the transport open', {timeout:3000}, async()=>{
 const oldFetch=globalThis.fetch,oldFlag=process.env.SEYVEO_ENABLE_LOCAL;
 process.env.SEYVEO_ENABLE_LOCAL='1';
 let cancelled=false;
 globalThis.fetch=async()=>({ok:true,body:new ReadableStream({
  start(c){c.enqueue(enc.encode(JSON.stringify({message:{content:'Готово.'},done:true,done_reason:'stop'})+'\n'))},
  cancel(){cancelled=true}
 })});
 try{
  const result=await askLocalStream('Ответь коротко');
  assert.equal(result.text,'Готово.');
  assert.equal(cancelled,true);
 }finally{
  globalThis.fetch=oldFetch;
  if(oldFlag===undefined)delete process.env.SEYVEO_ENABLE_LOCAL;else process.env.SEYVEO_ENABLE_LOCAL=oldFlag;
 }
});
test('Malformed stream is cancelled before releasing the reader lock', {timeout:3000}, async()=>{
 const oldFetch=globalThis.fetch,oldFlag=process.env.SEYVEO_ENABLE_LOCAL;
 process.env.SEYVEO_ENABLE_LOCAL='1';
 let cancelled=false;
 globalThis.fetch=async()=>({ok:true,body:new ReadableStream({
  start(c){c.enqueue(enc.encode('invalid json\n'))},cancel(){cancelled=true}
 })});
 try{
  await assert.rejects(()=>askLocalStream('Привет'),/invalid-ollama-stream/);
  assert.equal(cancelled,true);
 }finally{
  globalThis.fetch=oldFetch;
  if(oldFlag===undefined)delete process.env.SEYVEO_ENABLE_LOCAL;else process.env.SEYVEO_ENABLE_LOCAL=oldFlag;
 }
});
test('Continuation preserves the original question and approved memory',async()=>{
 const oldFetch=globalThis.fetch,oldFlag=process.env.SEYVEO_ENABLE_LOCAL;
 process.env.SEYVEO_ENABLE_LOCAL='1';
 const requests=[];
 globalThis.fetch=async(url,opts)=>{
  requests.push(JSON.parse(opts.body));
  const first=requests.length===1;
  return {ok:true,body:mockReader([JSON.stringify({message:{content:first?'Включить можно':'после проверки.'},done:true,done_reason:first?'length':'stop'})+'\n'])};
 };
 try{
  const result=await askLocalStream('Как включить музыку?',{memory:'Люблю джаз'});
  assert.equal(result.text,'Включить можно после проверки.');
  assert.equal(requests.length,2);
  assert.ok(requests[1].messages.some(x=>x.role==='user'&&x.content==='Как включить музыку?'));
  assert.ok(requests[1].messages.some(x=>x.role==='system'&&x.content.includes('Люблю джаз')));
 }finally{
  globalThis.fetch=oldFetch;
  if(oldFlag===undefined)delete process.env.SEYVEO_ENABLE_LOCAL;else process.env.SEYVEO_ENABLE_LOCAL=oldFlag;
 }
});

test('incomplete continuation is not marked as a completed answer',async()=>{
 const oldFetch=globalThis.fetch,oldFlag=process.env.SEYVEO_ENABLE_LOCAL;
 process.env.SEYVEO_ENABLE_LOCAL='1';
 try{
  for(const scenario of ['unavailable','missing-done','length','overflow','completed']){
   let calls=0;
   globalThis.fetch=async()=>{
    if(++calls===1)return {ok:true,body:mockReader([JSON.stringify({message:{content:'Ответ начинается'},done:true,done_reason:'stop'})+'\n'])};
    if(scenario==='unavailable')return {ok:false};
    const part={message:{content:scenario==='overflow'?'а'.repeat(2201):'и заканчивается.'},done:scenario!=='missing-done',done_reason:scenario==='length'?'length':'stop'};
    return {ok:true,body:mockReader([JSON.stringify(part)+'\n'])};
   };
   const result=await askLocalStream('Объясни акустику');
   assert.equal(calls,2,scenario);
   assert.equal(result.truncated,scenario!=='completed',scenario);
   if(scenario==='overflow')assert.equal(result.text,'Ответ начинается');
  }
 }finally{
  globalThis.fetch=oldFetch;
  if(oldFlag===undefined)delete process.env.SEYVEO_ENABLE_LOCAL;else process.env.SEYVEO_ENABLE_LOCAL=oldFlag;
 }
});

test('model residency only accepts bounded explicit options',()=>{
 for(const value of ['0','1m','5m','15m'])assert.equal(localKeepAlive(value),value);
 for(const value of ['-1','24h','',null,0])assert.equal(localKeepAlive(value),'15m');
});
test('already cancelled request never starts local generation',async()=>{
 const controller=new AbortController();controller.abort();
 const oldFetch=globalThis.fetch;let calls=0;
 globalThis.fetch=async()=>{calls++;throw Error('must-not-fetch')};
 try{await assert.rejects(()=>askLocalStream('Привет',{signal:controller.signal}));assert.equal(calls,0)}
 finally{globalThis.fetch=oldFetch}
});
test('overlong continuation is cancelled without waiting for done', {timeout:3000}, async()=>{
 const oldFetch=globalThis.fetch,oldFlag=process.env.SEYVEO_ENABLE_LOCAL;
 process.env.SEYVEO_ENABLE_LOCAL='1';
 let calls=0,cancelled=false;
 globalThis.fetch=async()=>{
  if(++calls===1)return {ok:true,body:mockReader([JSON.stringify({message:{content:'Начало ответа'},done:true,done_reason:'length'})+'\n'])};
  return {ok:true,body:new ReadableStream({
   start(c){c.enqueue(enc.encode(JSON.stringify({message:{content:'а'.repeat(2201)},done:false})+'\n'))},
   cancel(){cancelled=true}
  })};
 };
 try{
  const result=await askLocalStream('Объясни акустику');
  assert.equal(result.truncated,true);assert.equal(result.text,'Начало ответа');
  assert.equal(cancelled,true);assert.equal(calls,2);
 }finally{
  globalThis.fetch=oldFetch;
  if(oldFlag===undefined)delete process.env.SEYVEO_ENABLE_LOCAL;else process.env.SEYVEO_ENABLE_LOCAL=oldFlag;
 }
});
