const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');

test('music shortcut follows actual playback on all Music dock views without changing transport',()=>{
 const source=read('assets/seyveo-2030/music-transport-dock.js'),events={},audioEvents={},windowEvents={};
 let playing=false,podcast=false,opens=0,closes=0,afterClose=null;
 function button(){
  const attrs=new Set(),handlers={};
  return {isConnected:true,hidden:false,setAttribute:k=>attrs.add(k),toggleAttribute:(k,v)=>v?attrs.add(k):attrs.delete(k),has:k=>attrs.has(k),addEventListener:(k,fn)=>handlers[k]=fn,click:()=>handlers.click()};
 }
 function dock(){
  let inserted=null;const search={};
  return {querySelector:k=>k==='[data-active-music-player]'?inserted:search,insertBefore:(b,s)=>{assert.equal(s,search);inserted=b},get key(){return inserted}};
 }
 const nav=dock(),studio=dock(),audio={addEventListener:(k,fn)=>audioEvents[k]=fn};
 const dialog={open:true,addEventListener:(name,fn)=>{assert.equal(name,'close');afterClose=fn},close(){this.open=false;closes++;afterClose()}};
 let style=null;
 const root={host:{closest:()=>dialog},querySelector:k=>k==='.vin-studio-dock'?studio:style,append:node=>{style=node}};
 const document={getElementById:id=>id==='svVinylNav'?nav:id==='sayviMusicAudio'?audio:null,createElement:()=>button(),addEventListener:(k,fn)=>events[k]=fn};
 const window={SEYVEO_MUSIC:{state:()=>({playing})},SEYVEO_PODCAST_DOCK:{active:()=>podcast},SEYVEO_HOME_MUSIC_WHEEL:{open:()=>{opens++;return true}},addEventListener:(k,fn)=>windowEvents[k]=fn};
 vm.runInNewContext(source,{window,document});
 assert(nav.key.hidden);playing=true;events['seyveo:music-state']();assert(!nav.key.hidden);
 for(const view of ['home','library','lists','radio','history','queue']){events['seyveo:music-view']({detail:{view}});assert(!nav.key.hidden)}
 nav.key.click();assert.equal(opens,1);podcast=true;events['seyveo:podcast-dock']();assert(nav.key.hidden);
 podcast=false;events['seyveo:podcast-dock']();assert(!nav.key.hidden);
 events['seyveo:studio-ready']({detail:root});const studioKey=studio.key;events['seyveo:studio-ready']({detail:root});assert.equal(studio.key,studioKey);assert(!studioKey.hidden);
 studioKey.click();assert.equal(closes,1);assert.equal(opens,2);playing=false;audioEvents.pause();assert(nav.key.hidden&&studioKey.hidden);
 assert.match(read('index.html'),/music-transport-dock\.js\?v=20261223-active-player-dock-v1/);
 assert.match(read('assets/seyveo-2030/music-transport-dock.css'),/\[data-active-music-player\]\[hidden\]\{display:none!important\}/);
});
