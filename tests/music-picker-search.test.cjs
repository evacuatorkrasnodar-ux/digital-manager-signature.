const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');

test('picker magnifier invokes the original live search, whose result selects a native row without playing',()=>{
 const source=read('assets/seyveo-2030/music-picker-search.js'),handlers={},tracks=[{index:0,artKey:'a',title:'Current',artist:'Artist'},{index:1,artKey:'b',title:'Song',artist:'Artist'},{index:2,artKey:'c',title:'Song',artist:'Artist'}];
 let opened=null,active=false,playlistActive=false,cleared=0,stopped=0,plays=0;
 const row=(t,disabled=false)=>{let selected=false,clicks=0;return {disabled,get clicks(){return clicks},querySelector:k=>({textContent:k==='strong'?t.title:t.artist+(disabled?' · Текущий трек':' · В очереди')}),getAttribute:()=>String(selected),click(){clicks++;selected=!selected},scrollIntoView(){}}};
 const qrows=[row(tracks[0],true),row(tracks[1]),row(tracks[2])],prows=tracks.map(t=>row(t));
 const makeRoot=rows=>{const field={value:'old search',dispatchEvent:()=>cleared++},tab={clicks:0,click(){this.clicks++}};return {tab,field,querySelector:q=>q==='.sv-queue-picker-tabs'?{children:[tab]}:field,querySelectorAll:()=>rows}};
 const qroot=makeRoot(qrows),proot=makeRoot(prows);
 const collection={hidden:true,dataset:{vq:'picker'},getClientRects:()=>[1],querySelector:()=>qroot};
 const page={hidden:false,dataset:{musicView:'home'},classList:{contains:()=>playlistActive},getClientRects:()=>[1],querySelector:()=>proot};
 const d={getElementById:id=>({sayviMusicPage:page,sayviMusicCollection:collection}[id]),addEventListener:(type,fn)=>handlers[type]=fn};
 const window={SEYVEO_MUSIC:{browseTracks:()=>tracks,state:()=>({trackId:'a'}),playIndexFromSearch:()=>plays++},SEYVEO_GLOBAL_SEARCH:{open:options=>{opened=options;active=true;return true},isOpen:()=>active,close:()=>{active=false}}};
 class Event{constructor(type,options){this.type=type;this.bubbles=options.bubbles}}
 vm.runInNewContext(source,{document:d,window,Event});
 const button={};function click(){handlers.click({target:{closest:()=>button},preventDefault(){},stopImmediatePropagation(){stopped++}})}
 click();assert.equal(opened,null);assert.equal(stopped,0);
 collection.hidden=false;click();assert.equal(opened.scope,'music-picker');assert.equal(opened.source,button);
 assert.equal(opened.onMusicSelect(tracks[2]),true);assert.equal(qrows[0].clicks,0);assert.equal(qrows[1].clicks,0);assert.equal(qrows[2].clicks,1);assert.equal(cleared,1);
 assert.equal(opened.onMusicSelect(tracks[2]),true);assert.equal(qrows[2].clicks,1);
 assert.equal(opened.onMusicSelect(tracks[1]),true);assert.equal(qrows[1].clicks,1);
 assert.equal(opened.onMusicSelect(tracks[0]),false);assert.equal(plays,0);
 active=false;collection.hidden=true;playlistActive=true;page.dataset.musicView='library';click();
 assert.equal(opened.onMusicSelect(tracks[0]),true);assert.equal(prows[0].clicks,1);
 playlistActive=false;assert.equal(opened.onMusicSelect(tracks[1]),false);assert.equal(plays,0);
});

test('native live search routes track results and Enter to the picker selection, preserving public cards',()=>{
 const source=read('assets/seyveo-global-search.js');
 const start=source.indexOf('function visit(action'),end=source.indexOf(" if(action==='knowledge-enable')",start);
 const tracks=[{index:1,title:'Song',artKey:'b'}],calls=[];
 let focusCount=0;
 const ctx={musicPickerSelection:t=>{calls.push(t.artKey);return true},window:{SEYVEO_MUSIC:{browseTracks:()=>tracks}},close:o=>calls.push(o.restoreFocus),results:{append:()=>calls.push('unavailable'),querySelector:()=>({focus:()=>focusCount++})},note:()=>{}};
 vm.runInNewContext(source.slice(start,end)+'\n}',ctx);
 ctx.visit('music-index:1');assert.deepEqual(calls,['b',true]);ctx.visit('music:track');assert.equal(focusCount,1);
 ctx.visit('music-index:9');assert.deepEqual(calls,['b',true,'unavailable']);
 assert.match(source,/if\(musicPickerSelection\)\{visit\('music-index:'\+fresh.index\);return;\}/);
 assert.match(source,/if\(musicPickerSelection\)return \{kind:'music'\}/);
 assert.match(source,/if\(!musicPickerSelection&&dock\?\.searchTrackSwipe\)/);
 assert.match(source,/appendSearchActions\(raw\);scheduleKnowledge\(raw\)/);
 assert.match(source,/musicPickerSelection=null;screen.removeAttribute\('data-music-picker-search'\)/);
 assert.match(read('index.html'),/seyveo-global-search\.js\?v=20261223-live-picker-search-v1/);
});

test('shared picker search selects canonical recording ids directly without switching to old tabs',()=>{
 const source=read('assets/seyveo-2030/music-picker-search.js'),handlers={},calls=[];
 const root={dataset:{svSharedLibraryPicker:'1'},svSelectMusicTrack:id=>{calls.push(id);return true}};
 const collection={hidden:false,dataset:{vq:'picker'},getClientRects:()=>[1],querySelector:()=>root},page={hidden:false};
 let options;
 const document={getElementById:id=>id==='sayviMusicPage'?page:collection,addEventListener:(k,fn)=>handlers[k]=fn};
 const window={SEYVEO_GLOBAL_SEARCH:{open:o=>{options=o;return true},isOpen:()=>false}};
 vm.runInNewContext(source,{document,window});
 handlers.click({target:{closest:()=>({})},preventDefault(){},stopImmediatePropagation(){}});
 assert.equal(options.onMusicSelect({artKey:'canonical-id',title:'Same song'}),true);
 assert.deepEqual(calls,['canonical-id']);
});
