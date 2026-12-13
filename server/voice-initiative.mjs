/* Living Dialogue: restrained initiative inside an explicitly active turn.
 * No timers, notifications, automatic speech, actions or inferred emotions.
 * Exact utterances only; free questions and uncertain cases stay with intelligence.
 */
const initiativeNorm=raw=>String(raw??'').toLocaleLowerCase('ru-RU').replace(/ё/g,'е')
 .replace(/^(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,.!?:\s]+/u,'')
 .replace(/[,.!?…]+/g,' ').replace(/\s+/g,' ').trim();
const prompts=Object.freeze({
 'хочу поговорить':['О чём хочется поговорить?','Что у тебя на уме?'],
 'давай поговорим':['О чём поговорим?','Расскажи, что у тебя на уме.'],
 'мне скучно':['Хочешь поговорить или придумать что-нибудь интересное?','Что тебе сейчас больше по душе: разговор или музыка?'],
 'не знаю чем заняться':['Хочешь отдохнуть или заняться чем-нибудь полезным?','Что сейчас больше хочется: расслабиться или сделать что-то интересное?'],
 'у меня есть идея':['Расскажешь, что придумал?','В чём твоя идея?']
});
const quiet=/^(?:не задавай лишних вопросов|без встречных вопросов|не задавай вопросов|просто отвечай)$/u;
const allow=/^(?:можешь задавать вопросы|задавай встречные вопросы|можно задавать вопросы)$/u;
const close=/^(?:не сейчас|потом|не хочу|не хочу говорить|спасибо не надо|оставь меня в покое)$/u;
export function createVoiceInitiative(){
 let enabled=true,turn=0,lastPrompt=-100;
 const cursors=new Map();
 function reset(preferences={}){enabled=typeof preferences.questions==='boolean'?preferences.questions:true;turn=0;lastPrompt=-100;cursors.clear()}
 function route(raw,base,{dialogue=false,context=[]}={}){
  if(typeof raw!=='string'||raw.length>420||/[\r\n;"«»]/u.test(raw))return base;
  if(!dialogue)return base;
  const q=initiativeNorm(raw);turn++;
  if(quiet.test(q)){enabled=false;return {kind:'initiative-reply',answer:'Хорошо, без лишних встречных вопросов.'}}
  if(allow.test(q)){enabled=true;return {kind:'initiative-reply',answer:'Хорошо, буду уточнять, когда это уместно.'}}
  // Only free-conversation routes can be replaced. No command, confirmation,
  // personality response or stop request can be overridden.
  if(base?.kind!=='intelligence')return base;
  if(close.test(q))return {kind:'initiative-reply',answer:'Хорошо.'};
  if(!Object.hasOwn(prompts,q))return base;
  const previous=Array.isArray(context)?context.at(-1):null;
  if(!enabled||turn-lastPrompt<3||/\?/.test(String(previous?.answer??'')))
   return {kind:'initiative-reply',answer:q==='у меня есть идея'?'Слушаю.':'Я здесь.'};
  const pool=prompts[q],i=(cursors.get(q)||0)%pool.length;
  cursors.set(q,i+1);lastPrompt=turn;
  return {kind:'initiative-reply',answer:pool[i]};
 }
 return Object.freeze({route,reset,snapshot:()=>({enabled})});
}
