/* Living Dialogue: read-only voice routing prototype. Not loaded by production.
 * Readiness must be supplied by a verified local audio-cache inventory.
 * Routing never executes actions, synthesizes audio or invokes a model. */
export function createVoiceReplyRouter({understand,personality={},isReady=()=>false,character=null}={}){
 if(typeof understand!=='function')throw new TypeError('Trusted command parser required');
 const cursors=new Map();
 const normalize=text=>text.toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/^(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,.!?:\s]+/u,'').replace(/[,.!?;:…]+/g,' ').replace(/\s+/g,' ').trim();
 const mood=/^(?:как дела|как ты|как делишки|как делы|как жизнь|как оно|че как|чо как|ну как ты|как поживаешь|как дела то|как ты там|как делишки у тебя)$/u;
 const praise=/^(?:молодец|отлично|класс|супер)$/u;
 const stop=/^(?:закончим разговор|хватит разговаривать|не слушай|выключи микрофон|до связи|отдыхай)$/u;
 const social=new Set(['joke','cheer','compliment','tired','laugh']);
 function category(intent,q){
  if(intent==='hello')return /^доброе утро$/u.test(q)?'morning':/^добрый день$/u.test(q)?'day':/^добрый вечер$/u.test(q)?'evening':/^доброй ночи$/u.test(q)?'night':'hello';
  if(intent==='presence')return mood.test(q)?'mood':'presence';
  if(intent==='thanks')return praise.test(q)?'praise':'thanks';
  if(intent==='identity')return 'identity';
  const suffix=intent?.startsWith('social.')?intent.slice(7):'';
  return social.has(suffix)?suffix:null;
 }
 function choose(group,context,suppressQuestions){
  const pool=Array.isArray(personality[group])?[...new Set(personality[group].filter(p=>typeof p==='string'&&p.length>=2&&p.length<=170&&isReady(p)===true))]:[];
  const eligible=suppressQuestions?pool.filter(p=>!/[?？]/u.test(p)):pool;
  if(!eligible.length)return null;
  if(character)return character.choose(group,eligible,{context});
  let next=(cursors.get(group)||0)%eligible.length;
  const text=eligible[next];cursors.set(group,next+1);return text;
 }
 function route(raw,{active=false,dialogue=false,context=[],questions=true}={}){
  if(!active||typeof raw!=='string'||!raw.trim())return {kind:'ignored'};
  const text=raw.trim(),q=normalize(text);
  if(stop.test(q))return {kind:'stop'};
  // Preserve the full utterance. Do not silently truncate it into a command.
  if(text.length>1000)return {kind:'clarify',reason:'too-long'};
  // Quoted examples and compound utterances must not become executable
  // commands even if a future parser is more permissive.
  if(/[\r\n;"«»]/u.test(text))return {kind:'clarify',reason:'ambiguous-command'};
  let intent=null;try{intent=understand(text)||null}catch{return {kind:'clarify',reason:'parser-unavailable'}}
  const preference=character?.control(text);
  if(preference)return preference;
  const group=category(intent,q);
  if(group){
   if(group==='joke'&&character?.snapshot().humor===false)return {kind:'character-reply',answer:'Договорились без шуток. Если передумаешь, скажи «можно шутить».'};
   const previous=Array.isArray(context)?context.at(-1):null;
   // Explicitly requested jokes may contain rhetorical questions. Other social
   // clips should not tack on another optional question after one was asked.
   const suppressQuestions=group!=='joke'&&(questions===false||/[?？]/u.test(String(previous?.answer??'')));
   const answer=choose(group,context,suppressQuestions);
   // A missing eligible clip must not bypass the selected style through the
   // unfiltered legacy phrase adapter.
   if(!answer&&(suppressQuestions||(character&&(group==='joke'||character.restricted(group,context))))){
    if(dialogue)return {kind:'intelligence',text,context:Array.isArray(context)?context.slice(-3):[],...(suppressQuestions?{suppressQuestions:true}:{})};
    return {kind:'character-reply',answer:'Сейчас не могу подобрать подходящую фразу.'};
   }
   return answer?{kind:'ready',intent,group,answer}:{kind:'existing',intent,reason:'no-ready-clip'};
  }
  // A deterministic cancellation is a reply, never an action adapter call.
  if(intent==='music.nochange')return {kind:'character-reply',answer:'Хорошо, ничего не меняю.'};
  if(intent)return {kind:'command',intent,text};
  if(!dialogue)return {kind:'clarify',reason:'not-a-known-command'};
  return {kind:'intelligence',text,context:Array.isArray(context)?context.slice(-3).map(t=>({question:String(t.question??''),answer:String(t.answer??'')})):[]};
 }
 return Object.freeze({route});
}
