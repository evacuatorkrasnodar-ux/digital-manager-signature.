import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {stageDesktopRuntime} from '../src/stage-desktop-shell.mjs';
test('offline shell stages actual runtime without replacing public source',async()=>{
 const original=await readFile(new URL('../../assets/seyveo-soundlab-runtime.js',import.meta.url),'utf8');
 const changed=stageDesktopRuntime(original);
 assert.ok(changed.includes('paintNativeDesktopSpectrum'));assert.ok(changed.includes('seyveoReadNativeSignature'));
 assert.ok(!original.includes('paintNativeDesktopSpectrum'));new Function(changed);
});
