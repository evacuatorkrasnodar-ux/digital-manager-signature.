/* Isolated intent clarification. No action execution; the trusted command
 * parser validates an explicit, allowlisted command before it can be proposed.
 * Confirmation is armed only after the actual clarification playback ends.
 */
const normalize=v=>String(v??'').toLocaleLowerCase('ru-RU').replace(/ё/g,'е')
 .replace(/^(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,.!?:\s]+/u,'')
 .replace(/[,.!?…]+/g,' ').replace(/\s+/g,' ').trim();
const YES=/^(?:да|ага|угу|ну да|давай|ага давай|да давай|конечно|хочу|да включай|включай|можно|да пожалуйста|ну давай)$/u;
const NO=/^(?:нет|не надо|не сейчас|неа|отмена|потом|да нет|нет спасибо|не нужно|не включай|пока не надо)$/u;
export const defaultTopics=Object.freeze({
 музыка:Object.freeze({intent:'music.play',text:'включи музыку',questions:Object.freeze(['Хочешь, включу музыку?','Музыку включить?','Хочешь что-нибудь послушать?'])}),
 радио:Object.freeze({intent:'radio.play',text:'включи радио',questions:Object.freeze(['Хочешь, включу радио?','Радио включить?','Послушаем радио?'])})
});
export function createIntentClarification({understand,topics=defaultTopics,now=()=>Date.now(),ttlMs=12000}={}){
 if(typeof understand!=='function')throw new TypeError('Trusted parser required');
 const cursors=new Map();
 let pending=null,draft=null;
 const clear=()=>{pending=null;draft=null};
 function route(raw){
  if(typeof raw!=='string'||raw.length>420||/[\r\n;"«»]/u.test(raw)){clear();return null;}
  const q=normalize(raw);
  if(pending&&now()>=pending.expires)pending=null;
  if(pending){
   const proposal=pending;pending=null;
   if(YES.test(q)){
    if(understand(proposal.text)===proposal.intent)return {kind:'command',intent:proposal.intent,text:proposal.text,confirmed:true};
    return {kind:'confirmation-cancelled',answer:'Пока не могу выполнить эту команду.'};
   }
   if(NO.test(q))return {kind:'confirmation-cancelled',answer:'Хорошо, не буду.'};
  }
  draft=null;

  if(!Object.hasOwn(topics,q))return null;
  const topic=topics[q];
  if(!topic||typeof topic.intent!=='string'||typeof topic.text!=='string'||understand(topic.text)!==topic.intent)return null;
  const questions=(Array.isArray(topic.questions)?topic.questions:[]).filter(s=>typeof s==='string'&&s.trim());
  if(!questions.length)return null;
  const i=(cursors.get(q)||0)%questions.length;
  cursors.set(q,i+1);
  draft={intent:topic.intent,text:topic.text};
  return {kind:'confirmation-request',answer:questions[i]};
 }
 function played(){if(!draft)return false;pending={...draft,expires:now()+ttlMs};draft=null;return true}
 return Object.freeze({route,played,clear});
}
