import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../real-app-local.mjs',import.meta.url),'utf8');
const extract=name=>JSON.parse(source.match(new RegExp('^const '+name+'=(.*);$','m'))[1]);
const frame=(text,truncated=false)=>JSON.stringify({type:'delta',text})+'\n'+JSON.stringify({type:'done',truncated})+'\n';
async function simulate(mode,scenario){
 const events=new Map(),saved=[],spoken=[],updates=[],history=[],calls=[];
 const w={SEYVEO_LOCAL_DIALOGUE:{turns:[{q:'Ранее',a:'Сохранено.'}]},
 SEYVEO_CHAT_HISTORY:{add:x=>saved.push(x)},SEYVEO_CONVERSATION:{open(){},updateStream:x=>updates.push(x)},
 addEventListener:(name,fn)=>events.set(name,fn),removeEventListener:(name,fn)=>{if(events.get(name)===fn)events.delete(name)}};
 let released=false,cancelled=false,reads=0,resolveFetch;
 const fetch=(_url,options)=>{calls.push(options);return new Promise(resolve=>{resolveFetch=resolve})};
 const document={documentElement:{classList:{contains:()=>false}},dispatchEvent(){}};
 const args={window:w,document,location:{hash:'#home'},$:()=>({hidden:false}),setHint:()=>{},speakAssistantReply:x=>spoken.push(x),
 showWrittenReply:(q,a)=>saved.push({q,a}),composerMessage:()=>{},clearTimeout:()=>{},composerIdle:0,question:{focus(){}},syncComposer:()=>{},q:'Вопрос',fetch,
 CustomEvent:class{},console:{error(){}},AbortController,TextDecoder};
 const fn=new Function(...Object.keys(args),extract(mode==='voice'?'LOCAL_VOICE_UI':'BRIDGE'));
 fn(...Object.values(args));
 if(mode==='voice')w.SEYVEO_LOCAL_VOICE_BRIDGE('Вопрос');
 assert.equal(w.SEYVEO_LOCAL_PENDING,true);
 const original=w.SEYVEO_LOCAL_DIALOGUE;
 if(scenario==='clear')events.get('seyveo:chat-history-cleared')();
 if(scenario==='replace')w.SEYVEO_LOCAL_DIALOGUE={turns:history};
 const text=scenario==='incomplete'?JSON.stringify({type:'delta',text:'Часть'})+'\n':frame('Ответ.',scenario==='truncated');
 resolveFetch({ok:true,text:async()=>text,body:{getReader:()=>({read:async()=>{reads++;return reads===1?{done:false,value:new TextEncoder().encode(text)}:{done:true}},cancel:async()=>{cancelled=true},releaseLock:()=>{released=true}})}});
 for(let i=0;i<30&&w.SEYVEO_LOCAL_PENDING;i++)await Promise.resolve();
 assert.equal(w.SEYVEO_LOCAL_PENDING,false);assert.equal(events.size,0);
 assert.equal(calls.length,1);
 if(scenario==='clear')assert.equal(calls[0].signal.aborted,true);
 if(mode==='text'){assert.equal(released,true);assert.equal(cancelled,true);if(scenario==='success')assert.equal(reads,1)}
 if(scenario==='success'){assert.equal(saved.length,1);assert.equal(original.turns.length,2);assert.equal(spoken.length,mode==='voice'?1:0)}
 else{assert.equal(saved.length,0);assert.equal(spoken.length,0);assert.equal(original.turns.length,1)}
}
for(const mode of ['text','voice'])for(const scenario of ['success','incomplete','truncated','clear','replace'])test(mode+' '+scenario,()=>simulate(mode,scenario));
