/* SEYVEO Connect: owner-private, opt-in, volatile receiver lease. */
import {randomUUID} from 'node:crypto';
const LEASE=18000,TTL=10000;
const clean=(s,n)=>typeof s==='string'?s.slice(0,n):'';
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):min;
function stateOf(v={}){
 return {title:clean(v.title,160),artist:clean(v.artist,160),trackId:clean(v.trackId,350),playing:v.playing===true,loaded:v.loaded===true,radio:v.radio===true,favorite:v.favorite===true,canNavigate:v.canNavigate===true,position:finite(v.position,0,1e7),duration:finite(v.duration,0,1e7),volume:finite(v.volume,0,1)};
}
export function createConnectStore(now=Date.now,uuid=randomUUID){
 let receiver=null,command=null,last=null;
 function expire(){
  const time=now();
  if(receiver&&time-receiver.seen>LEASE){receiver=null;command=null;last=null}
  if(command&&time>command.expires){last={id:command.id,status:'expired'};command=null}
 }
 function publicState(){return {online:!!receiver,state:receiver?.state??null,pending:!!command,last}}
 function handle(input){
  expire();
  if(!input||typeof input.action!=='string')throw Error('Неверная команда.');
  if(input.action==='connect-read')return publicState();
  if(input.action==='connect-enable'){
   if(receiver)return {...publicState(),error:'Другой плеер уже подключён.'};
   receiver={token:uuid(),seen:now(),state:stateOf(input.state)};command=null;last=null;
   return {...publicState(),token:receiver.token};
  }
  if(input.action==='connect-disable'||input.action==='connect-heartbeat'){
   if(!receiver||input.token!==receiver.token)return {online:false,invalid:true};
   if(input.action==='connect-disable'){receiver=null;command=null;last=null;return publicState()}
   receiver.seen=now();receiver.state=stateOf(input.state);
   if(command&&input.ack?.id===command.id&&command.delivered){
    last={id:command.id,status:input.ack.ok===true?'applied':'failed'};command=null;
   }
   let next=null;
   if(command&&!command.delivered){command.delivered=true;next={id:command.id,kind:command.kind,value:command.value,trackId:command.trackId}}
   return {online:true,command:next};
  }
  if(input.action!=='connect-command')throw Error('Неизвестная операция.');
  if(!receiver)return {...publicState(),error:'Компьютер не подключён.'};
  if(command)return {...publicState(),error:'Предыдущая команда ещё выполняется.'};
  const kind=input.kind;
  if(!['play','pause','next','previous','seek','favorite','volume'].includes(kind))throw Error('Недопустимая команда.');
  if(!receiver.state.loaded) return {...publicState(),error:'Открой музыку на компьютере.'};
  let value=null,trackId='';
  if(kind==='seek'||kind==='volume'){
   if(typeof input.value!=='number'||!Number.isFinite(input.value)||input.value<0||input.value>1)throw Error('Неверное значение.');
   value=input.value;
  }
  if(kind==='favorite'){if(typeof input.value!=='boolean')throw Error('Неверное значение.');value=input.value}
  if(kind==='seek'||kind==='favorite'){
   if(receiver.state.radio||!receiver.state.trackId||input.trackId!==receiver.state.trackId)return {...publicState(),error:'Песня изменилась. Обнови пульт.'};
   trackId=receiver.state.trackId;
  }
  command={id:uuid(),kind,value,trackId,expires:now()+TTL,delivered:false};
  return {...publicState(),commandId:command.id};
 }
 return {handle};
}
