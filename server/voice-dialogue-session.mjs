/* SEYVEO voice dialogue session — opt-in, volatile, no microphone or action execution.
 * Standalone prototype; not imported by the production application.
 * Only call from an explicitly activated voice surface. Written chat is independent. */
export function createVoiceDialogueSession({now=()=>Date.now(),idleMs=20000,requestMs=100000,maxTurns=3}={}){
 let state='closed',deadline=0,sequence=0,turns=[],pending=null;
 const clean=(v,n)=>String(v??'').trim().slice(0,n);
 const reset=()=>{state='closed';deadline=0;turns=[];pending=null;++sequence;};
 const expire=()=>{if(state!=='closed'&&now()>=deadline)reset();};
 const norm=v=>clean(v,1000).toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/[,.!?;:…]+/g,' ').replace(/\s+/g,' ').trim();
 const stopWords=/^(?:закончим разговор|хватит разговаривать|не слушай|выключи микрофон|до связи|отдыхай)$/u;
 const touch=(phase,ms)=>{state=phase;deadline=now()+ms;};
 function open(){reset();touch('listening',idleMs);}
 function begin(raw,{knownCommand=false,privateTurn=false}={}){
  expire();if(state!=='listening')return {kind:'ignored'};
  const text=clean(raw,1000);if(!text)return {kind:'ignored'};
  if(stopWords.test(norm(text))){reset();return {kind:'stop'};}
  const id=++sequence;
  pending={id,text,privateTurn:!!privateTurn,retain:!knownCommand};
  touch('thinking',requestMs);
  // A known command must come from the trusted, deterministic parser.
  // Never infer or execute an action from generated prose or old context.
  return {kind:knownCommand?'command':'dialogue',id,text,context:privateTurn||knownCommand?[]:turns.map(t=>({...t}))};
 }
 function reply(id,answer,{privateTurn=false,retain=true,resetContext=false}={}){
  expire();if(state!=='thinking'||pending?.id!==id)return false;
  const text=clean(answer,2000);if(!text){reset();return false;}
  pending.answer=text;pending.privateTurn||=!!privateTurn;pending.retain&&=retain!==false;pending.resetContext=resetContext===true;
  touch('speaking',requestMs);return true;
 }
 function playbackEnded(id,{ok=true}={}){
  expire();if(state!=='speaking'||pending?.id!==id)return false;
  if(!ok){reset();return false;}
  if(!pending.privateTurn&&pending.resetContext)turns=[];
  if(!pending.privateTurn&&pending.retain){turns.push({question:pending.text,answer:pending.answer});turns=turns.slice(-maxTurns);}
  pending=null;touch('listening',idleMs);return true;
 }
 function interrupt(){expire();if(state==='closed')return false;++sequence;pending=null;touch('listening',idleMs);return true;}
 function snapshot(){expire();return {state,turnCount:turns.length,remainingMs:Math.max(0,deadline-now())};}
 return Object.freeze({open,close:reset,begin,reply,playbackEnded,interrupt,snapshot});
}

// Browser-safe conversion of recent dialogue into the local server's strict
// history format. Keep complete pairs, newest first when choosing the budget.
export function buildVoiceHistory(context){
 if(!Array.isArray(context))return [];
 const history=[];let used=0;
 for(const turn of context.slice(-3).reverse()){
  if(typeof turn?.question!=='string'||typeof turn?.answer!=='string')break;
  const question=turn.question.trim().slice(0,700),answer=turn.answer.trim().slice(0,700);
  if(!question||!answer||used+question.length+answer.length>2400)break;
  history.unshift({role:'user',content:question},{role:'assistant',content:answer});
  used+=question.length+answer.length;
 }
 return history;
}
