/* Session-local personality policy. Does not change audio or infer a diagnosis.
 * Style affects ready-phrase selection only. No permanent profile. */
const characterNorm=v=>String(v??'').toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/^(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,.!?:\s]+/u,'').replace(/[,.!?…]+/g,' ').replace(/\s+/g,' ').trim();
const directives=new Map([
 ['говори короче',['concise','Хорошо, буду короче.']],['отвечай кратко',['concise','Хорошо, буду короче.']],
 ['без лишних слов',['concise','Хорошо, буду короче.']],['говори теплее',['warm','Хорошо, будем общаться теплее.']],
 ['говори как обычно',['balanced','Хорошо, возвращаю обычный стиль.']]
]);
const serious=/^(?:мне (?:грустно|тяжело|плохо|страшно|не до шуток)|я (?:расстроен|расстроена|переживаю|очень устал|очень устала)|сегодня (?:тяжелый|трудный) день|не до шуток)$/u;
const calm=new Set(['Привет!','Доброе утро!','Добрый день!','Добрый вечер!','Доброй ночи!','Спокойной ночи! Завтра продолжим.','Хорошо.','Я здесь.','Я рядом. Можешь говорить.','Пожалуйста.','Не за что!','Спасибо! Приятно слышать.','Я Сэйви, твой помощник SEYVEO.','Давай начнём с одной маленькой победы. Остальные подтянутся.','Выбери то, что действительно важно. Остальное может подождать.','Хм… Может, пора немного отдохнуть?','Дела не обязаны занимать весь день. Найди время для себя.','Не торопись. Выбери один посильный шаг или отдохни.']);
// Explicitly reviewed non-joking variants from the current voice inventory.
const neutral=new Set([...calm,'О, привет! Как ты?','Привет! Что сегодня интересного?','С возвращением! Какие планы?','Доброе утро! Как спалось?','Доброе утро! Пусть сегодня всё складывается.','Добрый день! Как проходит день?','Добрый день! Чем займёмся?','Добрый вечер! Как прошёл день?','Добрый вечер! Найдём время и для себя?','Всё в порядке. Какие у нас планы?','На связи. Что случилось?','Тут я, говори.','Обращайся.','Всегда пожалуйста.','Рада помочь. Что дальше?','Мне нравится, что ты интересуешься новым.','У тебя есть вкус к деталям. Это здорово.']);
export function createVoiceCharacter(){
 let style='balanced',humor=true;
 const used=new Map();let previous='';
 function reset(preferences={}){style=['balanced','concise','warm'].includes(preferences.style)?preferences.style:'balanced';humor=typeof preferences.humor==='boolean'?preferences.humor:true;used.clear();previous=''}
 function control(raw){
  const q=characterNorm(raw);
  if(directives.has(q)){const [next,answer]=directives.get(q);style=next;return {kind:'character-reply',answer}}
  if(/^(?:без шуток|давай без шуток|не шути|сейчас не до шуток)$/u.test(q)){humor=false;return {kind:'character-reply',answer:'Поняла, без шуток.'}}
  if(/^(?:можно шутить|давай с юмором|можешь шутить)$/u.test(q)){humor=true;return {kind:'character-reply',answer:'Хорошо, немного юмора не помешает.'}}
  return null;
 }
 function seriousContext(context){return Array.isArray(context)&&context.slice(-3).some(t=>serious.test(characterNorm(t?.question)))}
 function restricted(group,context){return !humor||(group!=='joke'&&seriousContext(context))}
 function choose(group,pool,{context=[]}={}){
  if(!Array.isArray(pool)||!pool.length||group==='joke'&&!humor)return null;
  let eligible=[...new Set(pool)];
  if(!humor)eligible=eligible.filter(p=>neutral.has(p));
  if(group!=='joke'&&seriousContext(context))eligible=eligible.filter(p=>calm.has(p));
  if(!eligible.length)return null;
  let seen=used.get(group)||new Set(),choices=eligible.filter(p=>!seen.has(p));
  if(!choices.length){if(group==='joke')return null;seen=new Set();choices=eligible}
  if(choices.length>1)choices=choices.filter(p=>p!==previous);
  if(style==='concise')choices.sort((a,b)=>a.length-b.length);
  else if(style==='warm'&&['hello','presence','mood','thanks'].includes(group))choices.sort((a,b)=>b.length-a.length);
  const answer=choices[0];seen.add(answer);used.set(group,seen);previous=answer;return answer;
 }
 return Object.freeze({reset,control,choose,restricted,snapshot:()=>({style,humor})});
}
