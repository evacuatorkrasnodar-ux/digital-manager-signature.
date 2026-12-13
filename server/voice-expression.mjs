/* Expressive conversational replies for explicitly active dialogue.
 * Does not infer emotion from voice, change recordings, or add artificial delays.
 * Punctuation is a natural speech cue; actual prosody belongs to the voice engine.
 */
const expressionNorm=v=>String(v??'').toLocaleLowerCase('ru-RU').replace(/ё/g,'е')
 .replace(/^(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,.!?:\s]+/u,'')
 .replace(/[,.!?…]+/g,' ').replace(/\s+/g,' ').trim();
const expressions=Object.freeze({
 success:['Отлично, получилось!','Ну вот, получилось. Здорово!','Вот это хорошая новость!'],
 surprise:['Ого! Вот это неожиданность.','Ничего себе!','Вот это поворот.'],
 reflection:['Хм… Давай разберёмся.','Так… Посмотрим, что можно сделать.','Знаешь, тут стоит разобраться.'],
 relief:['Ну вот, теперь можно выдохнуть.','Хорошо, что всё получилось.','Отлично, на один повод для волнения меньше.']
});
function category(q){
 if(/^(?:у меня получилось|наконец получилось|я справился|я справилась|мы справились|получилось ура)$/u.test(q))return 'success';
 if(/^(?:вот это неожиданность|вот это поворот|вот это сюрприз|не ожидал такого|не ожидала такого)$/u.test(q))return 'surprise';
 if(/^(?:давай подумаем|надо подумать|давай разберемся)$/u.test(q))return 'reflection';
 if(/^(?:фух все получилось|фух все обошлось|наконец все обошлось)$/u.test(q))return 'relief';
 return null;
}
const sensitive=/\b(?:пожар|авари[яию]|смерть)\b/u;
export function createVoiceExpression(){
 const cursors=new Map();
 let previous='';
 function reset(){cursors.clear();previous=''}
 function route(raw,base,{dialogue=false,context=[],style='balanced'}={}){
  if(!dialogue||base?.kind!=='intelligence'||typeof raw!=='string'||raw.length>180||/[\r\n;"«»]/u.test(raw))return base;
  const group=category(expressionNorm(raw));
  if(!group)return base;
  // Do not celebrate or make light of a serious conversation. Free intelligence
  // is responsible for context-sensitive answers; this is only an exact-match layer.
  if(Array.isArray(context)&&context.slice(-3).some(t=>/(?:мне (?:плохо|страшно|грустно|тяжело)|авари[яию]|пожар|смерть|умер|болит|опасност)/iu.test(String(t?.question??''))))return base;
  if(sensitive.test(raw))return base;
  const pool=style==='concise'?[...expressions[group]].sort((a,b)=>a.length-b.length):expressions[group];
  let i=(cursors.get(group)||0)%pool.length;
  if(pool[i]===previous&&pool.length>1)i=(i+1)%pool.length;
  const answer=pool[i];cursors.set(group,i+1);previous=answer;
  return {kind:'expression-reply',answer,expression:group};
 }
 return Object.freeze({route,reset});
}
