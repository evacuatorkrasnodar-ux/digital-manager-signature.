const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const test=require('node:test');
const source=file=>readFileSync(join(__dirname,'..',file),'utf8');
function setup({ios=false,ipadDesktop=false,silk='on',quiet=false,state='running'}={}){
 const stats={start:[],stop:[],gain:[],contexts:0};
 const document={hidden:false,documentElement:{dataset:{silkSound:silk}}};
 class Audio {
  constructor(){stats.contexts++;this.state=state;this.currentTime=20;this.destination={}}
  resume(){return Promise.resolve()}
  createOscillator(){return {frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},start(t){stats.start.push(t)},stop(t){stats.stop.push(t)}}}
  createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(v){stats.gain.push(v)}},connect(){}}}
 }
 const window={AudioContext:Audio,SEYVEO_DISCREET_MODE:quiet};
 const navigator={userAgent:ios?'iPhone':'Linux',platform:ipadDesktop?'MacIntel':'Linux',maxTouchPoints:ipadDesktop?5:0};
 vm.runInNewContext(source('assets/seyveo-voice-ready-tone.js'),{window,document,navigator});
 return {api:window.SEYVEO_VOICE_READY_TONE,document,stats};
}
test('only capture readiness plays one quiet tone per active manual session',()=>{
 const {api,stats}=setup(), session=new EventTarget();
 api.bind(session,()=>true);api.bind(session,()=>true);
 session.dispatchEvent(new Event('start'));session.dispatchEvent(new Event('end'));
 assert.deepEqual(stats.start,[]);
 session.dispatchEvent(new Event('audiostart'));session.dispatchEvent(new Event('audiostart'));
 assert.equal(stats.start.length,1);assert.equal(stats.contexts,1);
 assert(stats.stop[0]-stats.start[0]<.11);assert(Math.max(...stats.gain)<.04);
 const another=new EventTarget();api.bind(another,()=>true);another.dispatchEvent(new Event('audiostart'));
 assert.equal(stats.start.length,2);assert.equal(stats.contexts,1);
});
test('cancelled, hidden and audio-locked sessions never produce delayed cues',()=>{
 const {api,document,stats}=setup(), cancelled=new EventTarget(), hidden=new EventTarget();
 api.bind(cancelled,()=>false);cancelled.dispatchEvent(new Event('audiostart'));
 api.bind(hidden,()=>true);document.hidden=true;hidden.dispatchEvent(new Event('audiostart'));
 assert.deepEqual(stats.start,[]);
 const locked=setup({state:'suspended'}),session=new EventTarget();
 locked.api.bind(session,()=>true);session.dispatchEvent(new Event('audiostart'));assert.deepEqual(locked.stats.start,[]);
});
test('silent settings and Apple mobile dictation are left to their own behavior',()=>{
 for(const option of [{ios:true},{ipadDesktop:true},{silk:'off'},{quiet:true}]){
  const {api,stats}=setup(option), session=new EventTarget();
  api.bind(session,()=>true);session.dispatchEvent(new Event('audiostart'));
  assert.equal(stats.contexts,0);assert.deepEqual(stats.start,[]);
 }
});
test('manual Home, Chat and Live voice share the readiness cue; wake mode does not',()=>{
 for(const file of ['index.html','sayvi-chat-new.html','assets/seyveo-watch/watch.js'])
  assert.match(source(file),/SEYVEO_VOICE_READY_TONE\?\.bind\(/);
 assert.doesNotMatch(source('assets/wake-mode.js'),/SEYVEO_VOICE_READY_TONE/);
});
