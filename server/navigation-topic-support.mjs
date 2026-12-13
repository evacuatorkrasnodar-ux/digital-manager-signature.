/* Living Dialogue Lab: allowlisted navigation topics. Read-only classification.
 * Reuses existing navigation parser; no execute() or DOM access.
 * Only explicit canonical navigation requests and confirmed topics are admitted.
 */
import {defaultTopics} from './intent-clarification.mjs';
const definitions=Object.freeze([
 ['браузер','browser','открой браузер',['Открыть браузер?','Хочешь, открою браузер?']],
 ['настройки','manage','открой настройки',['Открыть настройки?','Показать настройки приложения?']],
 ['здоровье','health','открой здоровье',['Открыть раздел здоровья?','Хочешь посмотреть раздел «Здоровье»?']],
 ['забота','care','открой заботу',['Открыть «Заботу»?','Показать твою «Заботу»?']],
 ['заметки','notes','открой заметки',['Открыть блокнот?','Хочешь посмотреть заметки?']],
 ['календарь','calendar','открой календарь',['Открыть календарь?','Показать календарь?']],
 ['дела','tasks','открой дела',['Открыть список дел?','Показать твои дела?']],
 ['почта','mail','открой почту',['Открыть почту?','Хочешь посмотреть почту?']],
 ['мой мир','life','открой мой мир',['Открыть «Мой мир»?','Перейти в личное пространство?']],
 ['контакты','world','открой контакты',['Открыть контакты?','Показать список контактов?']]
]);
export function createNavigationTopicSupport({understandCommand,understandNavigation}){
 if(typeof understandCommand!=='function'||typeof understandNavigation!=='function')throw new TypeError('Trusted parsers required');
 const topics={...defaultTopics};
 const byPhrase=new Map();
 for(const [topic,tool,text,questions] of definitions){
  const plan=understandNavigation(text);
  if(plan?.kind!=='navigate'||plan.tool!==tool||plan.url||plan.type)continue;
  const intent='navigation.'+tool;
  topics[topic]=Object.freeze({intent,text,questions:Object.freeze([...questions])});
  byPhrase.set(text,{tool,intent});
 }
 const normalize=raw=>raw.toLocaleLowerCase('ru-RU').replace(/ё/g,'е').trim()
  .replace(/^(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,.!:\s]+/u,'')
  .replace(/[.!?]+$/u,'').replace(/\s+/g,' ').trim();
 function understand(raw){
  if(typeof raw!=='string'||raw.length>420||/[\r\n;"«»]/u.test(raw))return null;
  const approved=byPhrase.get(normalize(raw));
  if(approved){
   const plan=understandNavigation(raw);
   if(plan?.kind==='navigate'&&plan.tool===approved.tool&&!plan.url&&!plan.type)return approved.intent;
  }
  return understandCommand(raw);
 }
 return Object.freeze({understand,topics:Object.freeze(topics)});
}
