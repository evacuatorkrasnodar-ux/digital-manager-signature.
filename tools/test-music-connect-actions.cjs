'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../assets/seyveo-music-actions.js'),'utf8');
let localCalls=0,commands=[];
let target={online:true,state:{loaded:true,playing:true,radio:false,trackId:'song-1',volume:.5}};
const audio={paused:false,play(){localCalls++},pause(){localCalls++},addEventListener(){}};
const window={localStorage:{getItem:()=>null},SEYVEO_MUSIC_CONNECT:{targetState:()=>target,control:(...args)=>{commands.push(args);return true}},SEYVEO_MUSIC_SMART:{sleepMinutes:q=>q.includes('через 5 минут')?5:null,handle:()=>{localCalls++;return null}},SEYVEO_MUSIC:{state:()=>({loaded:1,playing:true}),open(){localCalls++}}};
vm.runInNewContext(src,{window,document:{getElementById:id=>id==='sayviMusicAudio'?audio:null,addEventListener(){}},location:{hash:'#home'}});
const api=window.SEYVEO_MUSIC_ACTIONS;
for(const [q,kind,value] of [
 ['Включи музыку','play',undefined],['Пауза','pause',undefined],
 ['Следующий трек','next',undefined],['Предыдущий трек','previous',undefined],
 ['Сделай музыку громче','volume',.6],['Сделай музыку тише','volume',.4],
 ['Поставь звёздочку','favorite',true],['Убери песню из избранного','favorite',false]
]){
 assert.equal(api.handle(q).status,'requested',q);
 const call=commands.at(-1);assert.equal(call[0],kind);assert.equal(call[1],value);
 if(kind==='favorite')assert.equal(call[2],'song-1');
}
const n=commands.length;
target={online:false,state:null};
assert.equal(api.handle('Включи музыку').status,'unavailable');
assert.equal(api.handle('Пауза').status,'unavailable');
target={online:true,state:{loaded:true,playing:false,volume:.5}};
assert.equal(api.handle('Поставь звёздочку').status,'unavailable');
assert.equal(api.remoteMusicAction('тише',target,window.SEYVEO_MUSIC_CONNECT),null);
assert.equal(api.handle('Включи чистый звук').status,'unsupported');
assert.equal(api.handle('Проверь аудиодвижок').status,'unsupported');
assert.equal(api.handle('Выключи музыку через 5 минут').status,'unsupported');
assert.equal(commands.length,n);assert.equal(localCalls,0);
target={online:true,state:{loaded:true,playing:true,volume:1}};
assert.equal(api.handle('Сделай музыку громче').status,'limit');
window.SEYVEO_MUSIC_CONNECT.control=()=>false;
assert.equal(api.handle('Пауза').status,'unavailable');
assert.equal(localCalls,0);
target=null;
assert.equal(api.handle('Пауза').status,'paused');assert.equal(localCalls,2);
console.log('V59 remote actions: passed');
