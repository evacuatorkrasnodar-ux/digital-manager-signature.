import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
const js=await readFile(new URL('../assets/seyveo-command-engine.js',import.meta.url),'utf8');
function stand(){
 const window={};
 runInNewContext(js,{window,document:{},location:{hash:'#home'}});
 return window;
}
test('a positive write receipt is not enough without matching read-back',()=>{
 const {verifiedChange}=stand().SEYVEO_COMMAND;
 assert.equal(verifiedChange(()=>true,()=>({saved:false}),x=>x.saved),'unconfirmed');
 assert.equal(verifiedChange(()=>true,()=>({saved:true}),x=>x.saved),'verified');
});
test('failed or ambiguous writes are never retried',()=>{
 const {verifiedChange}=stand().SEYVEO_COMMAND;
 let calls=0,reads=0;
 assert.equal(verifiedChange(()=>{calls++;return false},()=>{reads++;return true},x=>x),'rejected');
 assert.equal(verifiedChange(()=>{calls++;throw Error('interrupted')},()=>true,x=>x),'unconfirmed');
 assert.equal(calls,2);assert.equal(reads,0);
});
test('missing or broken read-back cannot produce verified success',()=>{
 const {verifiedChange}=stand().SEYVEO_COMMAND;
 assert.equal(verifiedChange(()=>true,()=>{throw Error('read')},()=>true),'unconfirmed');
 assert.equal(verifiedChange(()=>true,()=>null,x=>x.saved),'unconfirmed');
 assert.equal(verifiedChange(()=>undefined,()=>true,x=>x),'unconfirmed');
});
