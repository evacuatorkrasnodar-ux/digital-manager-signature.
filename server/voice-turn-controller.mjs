/* Living Dialogue — isolated half-duplex controller. Not imported by production.
 * releaseMic must resolve only after microphone capture has ended.
 * play must resolve only after audio playback has ended.
 * Adapters must respect AbortSignal; the host owns actual microphone access.
 */
export function createVoiceTurnController({session,router,releaseMic,respond,play,onPhase=()=>{},onCompleted=()=>{},makeAbort=()=>new AbortController()}){
 for(const fn of [releaseMic,respond,play])if(typeof fn!=='function')throw new TypeError('Missing voice adapter');
 let generation=0,job=null,opened=false;
 const phase=name=>{try{onPhase(name)}catch{}};
 const cancel=()=>{++generation;job?.abort();job=null;};
 const close=()=>{opened=false;cancel();session.close();phase('closed');};
 function snapshot(){
  const state=session.snapshot();
  if(opened&&state.state==='closed')close();
  return state;
 }
 function open(){close();session.open();opened=true;phase('listening');}
 function interrupt(){
  if(!session.interrupt()){close();return false;}
  cancel();phase('listening');return true;
 }
 async function accept(raw,{dialogue=true,privateTurn=false}={}){
  if(snapshot().state!=='listening')return {kind:'ignored'};
  if(typeof raw!=='string'||!raw.trim()||raw.trim().length>1000)return {kind:'ignored'};
  const turn=session.begin(raw,{privateTurn});
  if(turn.kind==='ignored')return turn;
  if(turn.kind==='stop'){close();return turn;}
  const token=++generation,abort=makeAbort();job=abort;
  const current=()=>token===generation&&!abort.signal.aborted;
  const valid=expected=>current()&&session.snapshot().state===expected;
  const stale=()=>{if(current())close();return {kind:'cancelled'};};
  let failureStage='microphone';
  try{
   phase('releasing-mic');
   if(!valid('thinking'))return stale();
   await releaseMic({signal:abort.signal});
   if(!valid('thinking'))return stale();
   failureStage='response';
   const route=router.route(raw,{active:true,dialogue,context:turn.context});
   if(!valid('thinking'))return stale();
   if(route.kind==='stop'){close();return route;}
   let answer;
   if(route.kind==='ready')answer={text:route.answer};
   else {
    phase('thinking');
    if(!valid('thinking'))return stale();
    answer=await respond(route,{signal:abort.signal});
   }
   if(!valid('thinking'))return stale();
   // Action receipts and confirmation prompts are not conversational facts.
   const retain=answer?.retain!==false&&!answer?.recovered&&!['command','clarify','confirmation-request','confirmation-cancelled'].includes(route.kind);
   if(!session.reply(turn.id,answer?.text,{privateTurn:answer?.privateTurn===true,retain,resetContext:route.kind==='conversation-reply'&&route.resetContext===true&&!answer?.recovered})){close();return {kind:'error'};}
   failureStage='voice';
   phase('speaking');
   if(!valid('speaking'))return stale();
   await play(answer.text,{signal:abort.signal,route});
   if(!valid('speaking'))return stale();
   if(!session.playbackEnded(turn.id)){close();return {kind:'error'};}
   const result={kind:'answered',route:route.kind,...(answer.recovered?{recovered:true}:{})};
   // Commit dialogue metadata before publishing the next listening phase.
   onCompleted(result);
   if(!valid('listening'))return stale();
   job=null;phase('listening');return result;
  }catch{
   if(!current())return {kind:'cancelled'};
   close();return {kind:'error',stage:failureStage};
  }
 }
 return Object.freeze({open,close,interrupt,accept,snapshot});
}
