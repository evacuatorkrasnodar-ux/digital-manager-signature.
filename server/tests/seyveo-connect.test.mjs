import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {createConnectStore} from '../seyveo-connect.mjs';

function fixture(){
 let time=1000,seq=0;
 const handle=createConnectStore(()=>time,()=>String(++seq)).handle;
 const state={title:'Test track',artist:'Artist',trackId:'track-a',loaded:true,playing:true,canNavigate:true,position:30,duration:120,volume:.5};
 const {token,session}=handle({action:'connect-enable',state});
 const beat=(patch={},ack)=>handle({action:'connect-heartbeat',token,state:{...state,...patch},ack});
 const command=(kind,value,trackId=state.trackId)=>handle({action:'connect-command',kind,value,trackId,session});
 return {handle,token,session,beat,command,advance:ms=>{time+=ms}};
}

test('only one receiver, private token never appears in read state',()=>{
 const {handle,token,beat}=fixture();
 assert.equal(handle({action:'connect-read'}).online,true);
 assert.equal(handle({action:'connect-read'}).token,undefined);
 assert.ok(handle({action:'connect-enable'}).error);
 assert.equal(handle({action:'connect-heartbeat',token:'wrong'}).invalid,true);
 assert.equal(handle({action:'connect-disable',token:'wrong'}).invalid,true);
 assert.equal(beat().online,true);
 assert.equal(handle({action:'connect-disable',token}).online,false);
});

for(const [kind,value] of [['play',undefined],['pause',undefined],['next',undefined],['previous',undefined],['volume',.25],['seek',.75],['favorite',true]]){
 test('remote '+kind+' delivered once and confirmed',()=>{
  const {handle,beat,command}=fixture();
  const result=command(kind,value);
  assert.ok(result.commandId);
  assert.equal(result.pending,true);
  assert.ok(command('next').error);
  const c=beat().command;
  assert.equal(c.kind,kind);
  assert.equal(c.id,result.commandId);
  assert.equal(c.value,value??null);
  assert.equal(beat().command,null);
  beat({}, {id:c.id,ok:true});
  const read=handle({action:'connect-read'});
  assert.equal(read.pending,false);
  assert.deepEqual(read.last,{id:c.id,status:'applied'});
 });
}

test('stale track and radio reject seek and favorite',()=>{
 const {beat,command}=fixture();
 beat({trackId:'track-b'});
 assert.ok(command('seek',.5).error);
 assert.ok(command('favorite',true).error);
 beat({radio:true});
 assert.ok(command('seek',.5).error);
 assert.ok(command('favorite',true).error);
});

test('reject invalid commands and unavailable music',()=>{
 const {beat,command}=fixture();
 assert.throws(()=>command('unknown'));
 assert.throws(()=>command('volume',1.1));
 assert.throws(()=>command('seek',NaN));
 assert.throws(()=>command('favorite','yes'));
 beat({loaded:false});
 assert.ok(command('play').error);
});

test('failed command and expired command are not reported as applied',()=>{
 const {handle,beat,command,advance}=fixture();
 const a=command('pause');beat();beat({}, {id:a.commandId,ok:false});
 assert.equal(handle({action:'connect-read'}).last.status,'failed');
 const b=command('next');advance(10001);
 assert.deepEqual(handle({action:'connect-read'}).last,{id:b.commandId,status:'expired'});
 assert.equal(beat().command,null);
});

test('offline lease expires and a new receiver can connect',()=>{
 const {handle,beat,advance,command}=fixture();
 command('pause');advance(18001);
 assert.equal(handle({action:'connect-read'}).online,false);
 assert.equal(beat().invalid,true);
 assert.ok(handle({action:'connect-enable'}).token);
 assert.equal(handle({action:'connect-read'}).pending,false);
});

test('Connect reports user gain and routes volume through the adaptive engine',()=>{
 const source=readFileSync(new URL('../../assets/seyveo-music-connect.js',import.meta.url),'utf8');
 // Exercise the real private functions without starting a browser or audio device.
 const instrumented=source.replace('const css=el(', 'window.testVolume={readVolume,writeVolume};return;\nconst css=el(');
 assert.notEqual(source,instrumented);
 const audio={muted:false,volume:1};
 let base=.4,available=true,applied=true;
 const engine={baseVolume:()=>base,state:()=>({gainAvailable:available}),setBaseVolume:v=>{if(!applied)return false;base=v;return true}};
 const window={SEYVEO_PRIVATE_HOME:true,SEYVEO_ADAPTIVE_SOUND:engine};window.top=window.self=window;
 vm.runInNewContext(instrumented,{window,document:{getElementById:id=>id==='sayviMusicAudio'?audio:{}},location:{hostname:'localhost'}});
 const {readVolume,writeVolume}=window.testVolume;
 assert.equal(readVolume(),.4);
 assert.equal(writeVolume(.2),true);
 assert.equal(base,.2);
 assert.equal(audio.volume,1);
 audio.muted=true;assert.equal(readVolume(),0);
 assert.equal(writeVolume(.3),true);assert.equal(audio.muted,false);
 available=false;assert.equal(writeVolume(.1),false);
 available=true;applied=false;assert.equal(writeVolume(.1),false);
 delete window.SEYVEO_ADAPTIVE_SOUND;
 assert.equal(writeVolume(.6),true);assert.equal(audio.volume,.6);
});

test('PC remembers explicit consent across reloads and can revoke it',async()=>{
 const source=readFileSync(new URL('../../assets/seyveo-music-connect.js',import.meta.url),'utf8');
 const instrumented=source.replace('const css=el(', 'window.testConsent={readConsent,saveConsent,startReceiver,releaseReceiver,setConsent:v=>{consent=v}};return;\nconst css=el(');
 assert.notEqual(source,instrumented);
 const storage=new Map(),calls=[];
 const localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 function load(){
  const window={SEYVEO_PRIVATE_HOME:true};window.top=window.self=window;
  const audio={muted:false,volume:1,currentTime:0,duration:0};
  vm.runInNewContext(instrumented,{window,localStorage,document:{getElementById:id=>id==='sayviMusicAudio'?audio:{},querySelectorAll:()=>[]},location:{hostname:'localhost'},AbortController,setTimeout:()=>1,clearTimeout:()=>{},setInterval:()=>1,clearInterval:()=>{},fetch:async(url,opts)=>{
   const input=JSON.parse(opts.body);calls.push(input.action);
   return {ok:true,json:async()=>input.action==='connect-enable'?{token:'private-lease'}:{online:true}};
  }});
  return window.testConsent;
 }
 const first=load();assert.equal(first.readConsent(),false);
 await first.startReceiver();assert.deepEqual(calls,[]);
 assert.equal(first.saveConsent(true),true);
 const reloaded=load();assert.equal(reloaded.readConsent(),true);
 reloaded.setConsent(reloaded.readConsent());await reloaded.startReceiver();
 assert.ok(calls.includes('connect-enable'));
 assert.equal(reloaded.saveConsent(false),true);
 reloaded.setConsent(false);await reloaded.releaseReceiver();
 assert.ok(calls.includes('connect-disable'));
 const revoked=load();assert.equal(revoked.readConsent(),false);
 const before=calls.length;await revoked.startReceiver();assert.equal(calls.length,before);
});

test('Connect shortcuts use a single real audio output chooser with PC remote entry',()=>{
 const client=readFileSync(new URL('../../assets/seyveo-music-connect.js',import.meta.url),'utf8');
 const output=readFileSync(new URL('../../assets/seyveo-music-smart.js',import.meta.url),'utf8');
 assert.match(client,/SEYVEO_AUDIO_OUTPUT/);
 assert.match(client,/svNowDeviceConnect/);
 assert.doesNotMatch(client,/sources\.prepend/);
 assert.match(output,/routeRow\('output','Компьютер · SEYVEO'/);
 assert.match(output,/connect\.open\(\{opener\}\)/);
 assert.match(output,/webkitShowPlaybackTargetPicker/);
 assert.match(output,/audio\.remote\.prompt/);
 assert.match(output,/setSinkId/);
 new vm.Script(client);
 new vm.Script(output);
});

test('Sayvi recognizes explicit PC commands without changing local playback',async()=>{
 const source=readFileSync(new URL('../../assets/seyveo-command-engine.js',import.meta.url),'utf8');
 const calls=[],window={SEYVEO_MUSIC_CONNECT:{voiceCommand:async(kind,value)=>{calls.push([kind,value]);return {status:'saved',message:'confirmed'}}}};
 vm.runInNewContext(source,{window,document:{getElementById:()=>null},location:{hash:''}});
 const api=window.SEYVEO_COMMAND;
 for(const [phrase,kind] of [
  ['Сэйви, включи музыку на компьютере','play'],
  ['Сделай на компьютере потише','quieter'],
  ['Поставь на компьютере на паузу','pause'],
  ['Переключи песню на ПК','next'],
  ['Поставь звездочку на компьютере','favorite'],
  ['Какие устройства подключены?','status']
 ])assert.equal(api.parseConnect(phrase).kind,kind);
 assert.equal(api.parseConnect('громкость на компьютере 30 процентов').value,.3);
 assert.equal(api.parseConnect('громкость на ПК 120 процентов').kind,'invalid-volume');
 assert.equal(api.parseConnect('включи музыку'),null);
 assert.equal(api.parseConnect('не включай музыку на компьютере').kind,'nochange');
 assert.equal(api.parseConnect('включи песню Лето на компьютере').kind,'unsupported');
 assert.equal(api.parseConnect('передай музыку на телевизор').kind,'transfer-unavailable');
 await api.handleConnect('не включай музыку на компьютере');
 await api.handleConnect('передай музыку на телевизор');
 assert.equal(calls.length,0);
 const out=await api.handleConnect('включи музыку на компьютере');
 assert.equal(out.message,'confirmed');
 assert.deepEqual(calls,[['play',undefined]]);
});
test('voice bridge waits for receiver acknowledgement and handles offline state',async()=>{
 const source=readFileSync(new URL('../../assets/seyveo-music-connect.js',import.meta.url),'utf8');
 const instrumented=source.replace("const css=el(", "window.testVoice=voiceCommand;return;\nconst css=el(");
 const window={SEYVEO_PRIVATE_HOME:true};window.top=window.self=window;
 const calls=[];let online=true,confirmed=false;
 vm.runInNewContext(instrumented,{window,document:{getElementById:()=>({})},location:{hostname:'phone.example'},AbortController,setTimeout:(fn,delay)=>{if(delay===550)fn();return 1},clearTimeout:()=>{},fetch:async(url,opts)=>{
  const input=JSON.parse(opts.body);calls.push(input.action);
  if(input.action==='connect-command'){confirmed=true;return {ok:true,json:async()=>({commandId:'command'})}}
  return {ok:true,json:async()=>({online,session:'session-one',state:{loaded:true,volume:.5,trackId:'track-a'},last:confirmed?{id:'command',status:'applied'}:null})};
 }});
 const response=await window.testVoice('volume',.2);
 assert.equal(response.status,'saved');assert.deepEqual(calls,['connect-read','connect-command','connect-read']);
 online=false;calls.length=0;
 assert.equal((await window.testVoice('play')).status,'error');
 assert.deepEqual(calls,['connect-read']);
});

test('Sayvi asks once and remembers a confirmed PC target without silently switching offline',async()=>{
 const source=readFileSync(new URL('../../assets/seyveo-command-engine.js',import.meta.url),'utf8');
 const calls=[];let online=true,remotePlaying=false,localPlaying=false;
 const window={SEYVEO_MUSIC:{state:()=>({playing:localPlaying})},SEYVEO_MUSIC_CONNECT:{
  isLocalReceiver:()=>false,deviceState:async()=>({online,state:{playing:remotePlaying}}),
  voiceCommand:async(kind,value)=>{calls.push([kind,value]);return online?{status:'saved',message:'confirmed'}:{status:'error',message:'offline'}}
 }};
 vm.runInNewContext(source,{window,document:{getElementById:()=>null},location:{hash:''}});
 const api=window.SEYVEO_COMMAND,voice={scope:'voice'};
 const question=await api.handleConnect('включи музыку',voice);
 assert.equal(question.status,'clarify');assert.equal(question.message,'На телефоне или на компьютере?');
 assert.equal(calls.length,0);
 assert.equal(api.handleConnect('на компьютере',{scope:'text'}),null);
 assert.equal((await api.handleConnect('на компьютере',voice)).status,'saved');
 assert.equal((await api.handleConnect('сделай потише',voice)).status,'saved');
 assert.deepEqual(calls,[['play',undefined],['quieter',undefined]]);
 online=false;
 assert.equal((await api.handleConnect('пауза',voice)).message,'offline');
 assert.deepEqual(calls[2],['pause',undefined]);
 online=true;
 assert.equal((await api.handleConnect('включи музыку',{scope:'text'})).status,'clarify');
 await api.handleConnect('отмена',{scope:'text'});
 assert.equal(api.handleConnect('на компьютере',{scope:'text'}),null);
 assert.equal(calls.length,3);
 remotePlaying=true;
 assert.equal((await api.handleConnect('следующий трек',{scope:'fresh'})).status,'saved');
 assert.deepEqual(calls[3],['next',undefined]);
 localPlaying=true;
 assert.equal((await api.handleConnect('пауза',{scope:'both'})).status,'clarify');
 assert.equal(calls.length,4);
});

test('private catalog and queue are scoped to active receiver and validate track IDs',()=>{
 const {handle,token,session,beat}=fixture();
 assert.equal(handle({action:'connect-publish',token:'wrong',catalog:[{id:'secret'}]}).invalid,true);
 const catalog=[{id:'track-a',title:'A'},{id:'track-b',title:'B',artist:'Artist'}];
 handle({action:'connect-publish',token,catalog,queue:catalog});
 assert.equal(handle({action:'connect-catalog'}).total,2);
 assert.equal(handle({action:'connect-catalog',queue:true}).items[1].id,'track-b');
 assert.ok(handle({action:'connect-command',kind:'select',trackId:'unknown',session}).error);
 const sent=handle({action:'connect-command',kind:'select',trackId:'track-b',session});
 const command=beat().command;
 assert.equal(command.trackId,'track-b');
 beat({trackId:'track-b'},{id:sent.commandId,ok:true});
 assert.equal(handle({action:'connect-read'}).last.status,'applied');
 handle({action:'connect-disable',token});
 assert.equal(handle({action:'connect-catalog'}).total,0);
});
test('existing music surfaces share the selected device controls',()=>{
 const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
 for(const p of ['assets/seyveo-music.js','assets/seyveo-home-music.js','assets/seyveo-watch/watch.js']){
  const source=read(p);new vm.Script(source);assert.match(source,/playbackVolume/);assert.match(source,/playbackPosition/);
 }
 assert.match(read('assets/seyveo-music-connect.js'),/if\(!pc\)\{selectDevice\('pc'\);return true\}/);
});

test('reconnected receiver rejects commands from previous session, including missing session',()=>{
 const {handle,token,session,command}=fixture();
 assert.notEqual(session,token);
 assert.equal(handle({action:'connect-read'}).session,session);
 assert.ok(command('next').commandId);
 handle({action:'connect-disable',token});
 const next=handle({action:'connect-enable',state:{loaded:true,trackId:'track-a'}});
 assert.notEqual(next.session,session);
 for(const stale of [undefined,session,token]){
  const rejected=handle({action:'connect-command',kind:'volume',value:.2,session:stale});
  assert.ok(rejected.error);assert.equal(rejected.pending,false);
 }
 assert.ok(handle({action:'connect-command',kind:'volume',value:.2,session:next.session}).commandId);
});
test('remote bridge rejects stale target and never accepts acknowledgement from a different receiver',async()=>{
 const source=readFileSync(new URL('../../assets/seyveo-music-connect.js',import.meta.url),'utf8');
 const instrumented=source.replace('const css=el(', 'window.testVoice=voiceCommand;return;\nconst css=el(');
 const window={SEYVEO_PRIVATE_HOME:true};window.top=window.self=window;
 const calls=[];let session='new';
 vm.runInNewContext(instrumented,{window,document:{getElementById:()=>({})},location:{hostname:'phone.example'},AbortController,setTimeout:(fn,delay)=>{if(delay===550)fn();return 1},clearTimeout:()=>{},fetch:async(url,opts)=>{
  const input=JSON.parse(opts.body);calls.push(input);
  if(input.action==='connect-command'){session='changed';return {ok:true,json:async()=>({commandId:'command'})}}
  return {ok:true,json:async()=>({online:true,session,state:{loaded:true,trackId:'track-a',volume:.5},last:{id:'command',status:'applied'}})};
 }});
 assert.equal((await window.testVoice('volume',.2,'','old')).status,'error');
 assert.equal(calls.length,1);
 calls.length=0;
 assert.equal((await window.testVoice('volume',.2,'','new')).status,'error');
 assert.equal(calls[1].session,'new');
 assert.equal(calls.length,3);
});

test('Connect backs off offline reads and resumes immediately on explicit refresh',async()=>{
 const source=readFileSync(new URL('../../assets/seyveo-music-connect.js',import.meta.url),'utf8');
 const instrumented=source.replace('const css=el(', 'window.testRecovery={refreshTarget,pollDelay,state:()=>({current,readFailures,nextPollAt,library,remoteQueue}),select:()=>{selected="pc"}};return;\nconst css=el(');
 const window={SEYVEO_PRIVATE_HOME:true};window.top=window.self=window;
 let time=1000,calls=0,online=false;
 vm.runInNewContext(instrumented,{window,document:{hidden:false,getElementById:()=>({}),dispatchEvent(){}},location:{hostname:'phone.example'},Date:{now:()=>time},CustomEvent:class{},AbortController,setTimeout:()=>1,clearTimeout(){},console:{warn(){}},fetch:async()=>{
  calls++;return {ok:true,json:async()=>({online,session:online?'new':null,catalogVersion:null,state:null})};
 }});
 const api=window.testRecovery;api.select();
 assert.equal(api.pollDelay(0),1200);assert.equal(api.pollDelay(20),12000);
 await api.refreshTarget();assert.equal(calls,1);assert.equal(api.state().readFailures,1);
 await api.refreshTarget();assert.equal(calls,1);
 online=true;await api.refreshTarget(true);assert.equal(calls,2);
 assert.equal(api.state().current.online,true);assert.equal(api.state().readFailures,0);
 assert.equal(api.state().nextPollAt,time+1200);
});
test('Connect discards a response that arrives after its request deadline',async()=>{
 const source=readFileSync(new URL('../../assets/seyveo-music-connect.js',import.meta.url),'utf8');
 const instrumented=source.replace('const css=el(', 'window.testRequest=request;return;\nconst css=el(');
 const window={SEYVEO_PRIVATE_HOME:true};window.top=window.self=window;
 let timeout,signal,cleared=false;
 vm.runInNewContext(instrumented,{window,document:{getElementById:()=>({})},location:{hostname:'phone.example'},AbortController,setTimeout:(fn,ms)=>{assert.equal(ms,5000);timeout=fn;return 1},clearTimeout:()=>{cleared=true},fetch:async(_url,options)=>{
  signal=options.signal;timeout();return {ok:true,json:async()=>({online:true})};
 }});
 await assert.rejects(()=>window.testRequest('connect-read'));
 assert.equal(signal.aborted,true);assert.equal(cleared,true);
});
