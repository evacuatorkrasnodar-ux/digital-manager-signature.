import test from 'node:test';
import assert from 'node:assert/strict';
import {createAudioBridge} from '../src/audio-bridge.mjs';
test('no native transport means no connection', () => assert.throws(()=>createAudioBridge(), TypeError));
test('protocol and capability status are required', async () => {
  await assert.rejects(createAudioBridge(async()=>({ok:true})).status());
});
test('requests use the explicit native transport, with separate requested/applied revisions', async () => {
  let sent;
  const bridge=createAudioBridge(async request=>{
    sent=request;
    return {protocol:1,ok:true,mode:'experimental-route',eqEnabled:true,
      requestedRevision:2,appliedRevision:1,availableBands:[1000],gains:{1000:-6},capabilities:{eq:true}};
  });
  const result=await bridge.setProfile({1000:-6});
  assert.deepEqual(sent,{protocol:1,command:'setProfile',gains:{1000:-6}});
  assert.equal(result.appliedRevision,1);
  assert.throws(()=>bridge.setProfile({1000:10}), RangeError);
  assert.throws(()=>bridge.setEnabled('true'), TypeError);
});

test('native stage and effects commands validate bounds',async()=>{let sent;const bridge=createAudioBridge(async r=>{sent=r;return {protocol:1,ok:true,mode:'direct-playback',eqEnabled:true,requestedRevision:0,appliedRevision:0,availableBands:[1000],gains:{},capabilities:{eq:true}};});await bridge.setStage({width:120,balance:0,space:20});assert.equal(sent.command,'setStage');assert.throws(()=>bridge.setStage({width:999,balance:0,space:0}),RangeError);await bridge.setEffects({bassDb:2,compressor:true,thresholdDb:-24,ratio:3});assert.equal(sent.command,'setEffects');});
