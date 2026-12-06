import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {stageDesktopRuntime,stageDesktopIndex} from '../src/stage-desktop-shell.mjs';
test('offline shell stages actual runtime without replacing public source',async()=>{
 const original=await readFile(new URL('../../assets/seyveo-soundlab-runtime.js',import.meta.url),'utf8');
 const changed=stageDesktopRuntime(original);
 assert.ok(changed.includes('paintNativeDesktopSpectrum'));assert.ok(changed.includes('seyveoReadNativeSignature'));
 assert.ok(!original.includes('paintNativeDesktopSpectrum'));new Function(changed);
});

test('desktop module is inserted at actual document end, not the print-note script',async()=>{
 const original=await readFile(new URL('../../index.html',import.meta.url),'utf8');
 const changed=stageDesktopIndex(original);
 const marker='<script type="module" src="desktop-native-ui.mjs"></script>\n';
 const end=original.lastIndexOf('</body>');
 assert.ok(original.indexOf('</body>')<end);
 assert.equal(changed.indexOf(marker),end);
 assert.equal(changed.slice(0,end),original.slice(0,end));
 assert.equal(changed.slice(end+marker.length),original.slice(end));
 assert.equal(changed.replace(marker,''),original);
 assert.ok(changed.includes("+'</pre></body></html>');"));
 assert.throws(()=>stageDesktopIndex(changed));
 assert.throws(()=>stageDesktopIndex('<html><body>'));
});

test('native desktop EQ controls reflect bounded gain and 3D uses local library',async()=>{const original=await readFile(new URL('../../assets/seyveo-soundlab-runtime.js',import.meta.url),'utf8');const s=stageDesktopRuntime(original);assert.ok(s.includes("input.min='-6';input.max='6';input.step='.1'"));assert.ok(s.includes('assets/vendor/model-viewer.min.js'));assert.ok(s.includes('syncNativeDesktopFacts'));assert.ok(s.includes('syncNativeDesktopPlayer'));new Function(s);});

test('private bundled garage restores once without overwriting existing slots',async()=>{const original=await readFile(new URL('../../assets/seyveo-soundlab-runtime.js',import.meta.url),'utf8');const s=stageDesktopRuntime(original);assert.ok(s.includes('__seyveo_desktop_seed_v1'));assert.ok(s.includes("if(keys.includes(e.slot))continue"));assert.ok(s.includes("if(!exists.result)store.put"));assert.ok(s.includes("await seedDesktopGarage()"));new Function(s);});

test('desktop thumbnail queue temporarily releases showroom and restores it after cleanup',async()=>{const original=await readFile(new URL('../../assets/seyveo-soundlab-runtime.js',import.meta.url),'utf8');const s=stageDesktopRuntime(original);assert.ok(!s.includes('if(ngDesktop.matches&&ngVisible()&&ngViewer)return;'));assert.ok(s.includes('desktopGarageSuspended=true;if(ngViewer||ngKey)ngDispose()'));assert.ok(s.includes('if(desktopGarageSuspended)return;'));assert.ok(s.includes('desktopGarageSuspended=false;void ngRefresh()'));new Function(s);});

test('desktop reset menu uses single cold white card with separate action groups',async()=>{const original=await readFile(new URL('../../assets/seyveo-soundlab-runtime.js',import.meta.url),'utf8');const s=stageDesktopRuntime(original);assert.ok(s.includes('resetMenu.append(resetLabel,bandReset,reset,studioReset,historyLabel,studioUndo,studioRedo,studioHistoryStatus)'));assert.ok(s.includes('studioReset.innerHTML=labPlayerIcon'));assert.ok(s.includes('.sv-eq-reset-menu:not([hidden]){border:0!important;background:transparent!important'));assert.ok(s.includes('--sv-cold-white-face:#f7f8fa'));new Function(s);});

test('desktop compact player controls use dots and centered close grips',async()=>{const original=await readFile(new URL('../../assets/seyveo-soundlab-runtime.js',import.meta.url),'utf8');const s=stageDesktopRuntime(original);assert.ok(s.includes("labPlayerButton('Закрыть очередь','<path d=\"M2 12h20\"/>')"));assert.ok(s.includes("labPlayerButton('Закрыть управление громкостью','<path d=\"M2 12h20\"/>')"));assert.ok(s.includes('bottom:4px;left:calc(50% - 2px);width:4px;height:4px'));new Function(s);});
