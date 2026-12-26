const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const js=read('assets/seyveo-family-chat.js'),css=read('assets/seyveo-2030/porcelain.css');
test('roster contains the local owner and only explicitly saved participants',()=>{
 const source=js.slice(js.indexOf('function rosterOf(room){'),js.indexOf('function faceContent(node,member){'));
 const context={MAX_MEMBERS:40};vm.createContext(context);vm.runInContext(source,context);const roster=r=>JSON.parse(JSON.stringify(context.rosterOf(r)));
 assert.deepEqual(roster({}),[{id:'me',name:'Вы'}]);
 const members=[{id:'a',name:'Анна'},{id:'a',name:'Дубликат'},{id:'me',name:'Роман'},{id:'empty',name:' '},...Array.from({length:50},(_,i)=>({id:'m'+i,name:'Участник '+i}))];
 const result=roster({members});assert.equal(result[0].name,'Роман');assert.equal(result[1].name,'Анна');assert.equal(result.length,40);assert.equal(new Set(result.map(x=>x.id)).size,40);
});
test('large groups keep three visible faces and an accessible overflow count',()=>{
 assert.match(js,/members\.length>4\?members\.slice\(0,3\):members/);
 assert.match(js,/button\('\+'\+\(members\.length-3\)/);
 assert.match(js,/Показать всех участников: /);
 assert.match(css,/--svf-face-size:clamp\(49px,calc\(\(100vw - 124px \+ 36px\)\/4\),66px\)/);
 assert.match(css,/--svf-face-height:calc\(var\(--svf-face-size\) \* 1\.24\)/);
 assert.match(css,/\.svf-face>img\{[^}]*object-fit:cover/s);
});
test('portrait editor persists only in the existing local room storage',()=>{
 assert.match(js,/persist\(ROOM_KEY,next\)/);
 assert.match(js,/memberImage\(file\)/);
 assert.match(js,/c\.width=c\.height=160/);
 assert.match(js,/roomMenu\.open=true;infoCard\.hidden=true;membersCard\.hidden=false/);
 assert.doesNotMatch(js,/fetch\(|XMLHttpRequest|sendBeacon/);
});
test('voice bubble reuses a real local recording and has native fallback',()=>{
 assert.match(js,/audio\.src=message\.voice/);
 assert.match(js,/ac\.decodeAudioData\(bytes\.buffer\)/);
 assert.match(js,/audio\.controls=true/);
 assert.match(js,/familyVoiceMeasureQueue/);
});
test('family chrome is one canvas; the scrollport clips but the composer shadow does not',()=>{
 assert.doesNotMatch(css,/porcelain\/family\.webp/);
 assert.match(css,/#svfChatPanel\{\s*overflow:visible!important/);
 assert.match(css,/#svfMessages\{\s*overflow-y:auto!important;overflow-x:hidden!important/);
 assert.match(css,/#assistantButton::before,[^}]*#assistantButton::after\{\s*content:none!important;display:none!important/);
 assert.match(css,/\.svf-head,\.svf-personas,\.svf-faces,\.svf-composer-wrap,#svfChatPanel,\.svf-editor\)/);
});
test('family system edges match the visible Pearl or Sapphire canvas and restore on close',()=>{
 const page=read('index.html'),start=page.indexOf('function syncSeyveoSystemBars(){'),end=page.indexOf('/* Restore the selected appearance',start);
 const style=new Map(),root={dataset:{theme:'dark'},classList:{contains:()=>false},hasAttribute:n=>n==='data-sv-android-system-bars',style:{getPropertyValue:k=>style.get(k),setProperty:(k,v)=>style.set(k,v)}};
 const family={open:true},meta={content:''};
 const ctx={location:{hash:'#home'},document:{documentElement:root,querySelector:()=>meta,getElementById:id=>id==='seyveoFamilyDialog'?family:null},getComputedStyle:()=>({getPropertyValue:k=>k==='--sv-porcelain-page'?'#fbf6f4':''})};
 vm.createContext(ctx);vm.runInContext(page.slice(start,end),ctx);
 ctx.syncSeyveoSystemBars();assert.equal(meta.content,'#092338');assert.equal(style.get('--s30-edge-color'),'#092338');
 root.dataset.theme='light';ctx.syncSeyveoSystemBars();assert.equal(meta.content,'#fbf6f4');
 family.open=false;root.dataset.theme='dark';ctx.syncSeyveoSystemBars();assert.equal(meta.content,'#062529');
});

test('a three-person stack angles the outer portraits symmetrically and keeps the central face upright',()=>{
 assert.match(css,/\.svf-faces\[data-count="3"\] \.svf-face:first-child\{transform:rotate\(8deg\)!important/);
 assert.match(css,/\.svf-faces\[data-count="3"\] \.svf-face:last-child\{transform:rotate\(-8deg\)!important/);
 assert.match(css,/\.svf-faces\[data-count="3"\] \.svf-face:nth-child\(2\)\{[^}]*transform:none!important/);
});

test('family portrait uses a thin metallic gold rim without stretching or covering the photo',()=>{
 assert.match(css,/--svf-medallion-gold:conic-gradient\(from 25deg/);
 assert.match(css,/border:2px solid transparent!important;\s*background:var\(--svf-medallion-fill\) padding-box,var\(--svf-medallion-gold\) border-box!important/);
 assert.match(css,/\.svf-face>img\{[^}]*object-fit:cover/s);
});

test('header caption uses saved member names and a compact count for large families',()=>{
 const source=js.slice(js.indexOf('function rosterCaption(members){'),js.indexOf('function renderFaces(){'));
 const context={};vm.createContext(context);vm.runInContext(source,context);const caption=names=>context.rosterCaption(names.map(name=>({name})));
 assert.equal(caption(['Вы']),'Вы');
 assert.equal(caption(['Роман','Анна','Миша']),'Роман, Анна и Миша');
 assert.equal(caption(['Роман','Анна','Миша','Ольга']),'Роман, Анна, Миша и Ольга');
 assert.equal(caption(['Роман','Анна','Миша','Ольга','Иван','Саша']),'Роман, Анна, Миша и ещё 3');
 assert.match(js,/rosterNames\.textContent=rosterCaption\(members\)/);
 assert.match(css,/#svfRosterNames\[hidden\]/);
});

test('family heading does not inherit negative tracking or cut off the final glyph',()=>{
 assert.match(css,/\.svf-head \.svf-personas h2\{\s*padding:3px 2px 0!important;[^}]*letter-spacing:normal!important;[^}]*text-shadow:none!important/);
});
