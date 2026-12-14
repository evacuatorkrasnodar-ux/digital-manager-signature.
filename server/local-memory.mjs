/* SEYVEO · voluntary local Felix memory.
 * No model calls or cloud sync. Only explicitly confirmed notes are saved.
 * The file lives OUTSIDE the downloaded repository and is not encrypted.
 */
import {randomUUID} from 'node:crypto';
import {readFile,writeFile,rename,unlink,mkdir} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {homedir} from 'node:os';

// Coordinate stores for the same file within this Node process.
const fileQueues=new Map();
const MAX_ITEMS=24;
const MAX_NOTE=180;
const SENSITIVE=/(?:парол|password|секретн(?:ый|ая|ое|ые)\s+ключ|api.?key|sk-[a-z0-9_-]{12}|cvv|cvc|пин.?код|номер\s+карт|паспорт|снилс|банковск|приватн(?:ый|ая)\s+ключ)/iu;

export function memoryFileLocation(){
 const base=process.platform==='win32'
  ?(process.env.LOCALAPPDATA||join(homedir(),'AppData','Local'))
  :join(homedir(),'.local','state');
 return join(base,'SEYVEO','felix-memory.json');
}
export function validateNote(value){
 if(typeof value!=='string')throw Error('invalid-note');
 const note=value.replace(/\s+/gu,' ').trim();
 if(!note||note.length>MAX_NOTE)throw Error('note-too-long');
 if(SENSITIVE.test(note))throw Error('sensitive-note');
 return note;
}
export function createMemoryStore(path=memoryFileLocation()){
 const key=resolve(path);
 const serialize=fn=>{
  const next=(fileQueues.get(key)||Promise.resolve()).then(fn,fn);
  const tail=next.catch(()=>{});
  fileQueues.set(key,tail);
  void tail.then(()=>{if(fileQueues.get(key)===tail)fileQueues.delete(key)});
  return next;
 };
 async function read(){
  let raw;
  try{raw=await readFile(path,'utf8')}
  catch(e){if(e.code==='ENOENT')return [];throw e}
  const state=JSON.parse(raw);
  if(!state||state.version!==1||!Array.isArray(state.items)||state.items.length>MAX_ITEMS)throw Error('invalid-memory-file');
  const result=[],ids=new Set();
  for(const item of state.items){
   if(typeof item?.id!=='string'||! /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(item.id)||
      ids.has(item.id.toLowerCase())||typeof item?.text!=='string'||
      typeof item?.createdAt!=='string'||!Number.isFinite(Date.parse(item.createdAt)))throw Error('invalid-memory-file');
   try{if(validateNote(item.text)!==item.text)throw Error('invalid-note')}catch{throw Error('invalid-memory-file')}
   ids.add(item.id.toLowerCase());
   result.push(Object.freeze({id:item.id,text:item.text,createdAt:item.createdAt}));
  }
  return result;
 }
 async function write(items){
  await mkdir(dirname(path),{recursive:true,mode:0o700});
  const temp=path+'.'+randomUUID()+'.tmp';
  try{
   await writeFile(temp,JSON.stringify({version:1,items},null,2),{mode:0o600,flag:'wx'});
   await rename(temp,path);
  }finally{
   await unlink(temp).catch(()=>{});
  }
 }
 return Object.freeze({
  location:path,
  list:()=>serialize(async()=>read()),
  add:text=>serialize(async()=>{
   const note=validateNote(text);
   const items=await read();
   if(items.some(x=>x.text.toLocaleLowerCase('ru')===note.toLocaleLowerCase('ru')))return {items,duplicate:true};
   if(items.length>=MAX_ITEMS)throw Error('memory-full');
   items.push({id:randomUUID(),text:note,createdAt:new Date().toISOString()});
   await write(items);
   return {items,duplicate:false};
  }),
  update:(id,text,expectedText)=>serialize(async()=>{
   if(typeof id!=='string'||! /^[a-f0-9-]{36}$/i.test(id))throw Error('invalid-id');
   const note=validateNote(text);
   const items=await read();
   const idx=items.findIndex(x=>x.id===id);
   if(idx<0)throw Error('unknown-id');
   if(typeof expectedText!=='string'||items[idx].text!==expectedText)throw Error('stale-note');
   if(items.some((x,i)=>i!==idx&&x.text.toLocaleLowerCase('ru')===note.toLocaleLowerCase('ru')))throw Error('duplicate-note');
   if(items[idx].text===note)return items;
   items[idx]={...items[idx],text:note};
   await write(items);
   return items;
  }),
  remove:id=>serialize(async()=>{
   if(typeof id!=='string'||! /^[a-f0-9-]{36}$/i.test(id))throw Error('invalid-id');
   const items=await read();
   const next=items.filter(x=>x.id!==id);
   if(next.length===items.length)throw Error('unknown-id');
   await write(next);
   return next;
  }),
  clear:()=>serialize(async()=>{await write([]);return []})
 });
}
// Conservative retrieval: only explicit stored notes, never inferred traits.
const preferenceTopics=Object.freeze({
 music:/музык|плейлист|исполнител|композиц|песн|трек|джаз|блюз|(?:^|\s)рок(?:\s|$|[,.])|радио|жанр/iu,
 routine:/распоряд|расписани|планирован|план на|планир|рабочий день|работа[юе]|просыпа|встаю|ложусь|будильник|сон|сплю|отдых|перерыв|привыч|утрен|вечерн/iu,
 response:/ответ|объясн|подробн|кратк|обращай|называй|стиль общени/iu
});
const preferenceNote=/^(?:я\s+)?(?:люблю|предпочитаю|обычно|мне нравится|мне нравятся|мне удобно|мне удобнее|работаю|встаю|просыпаюсь|ложусь|отдыхаю|не люблю|не нравится|хочу получать)(?=\s|$)/iu;
const factualNote=/^(?:мой|моя|моё|мое|мои|наш|наша|наше|наши|у меня|у нас)\s/iu;
const normalizeWords=s=>String(s||'').toLocaleLowerCase('ru').replace(/ё/g,'е').match(/[\p{L}\p{N}]+/gu)||[];
const stopWords=new Set(['люблю','предпочитаю','обычно','нравится','удобнее','удобно','сегодня','завтра','пожалуйста','который','которые','расскажи','покажи','сэйви','помоги','какой','какие','делать','сделать','память','запомнила','запомни']);
export function relevantMemory(items,question){
 if(!Array.isArray(items)||typeof question!=='string'||!question.trim())return [];
 const topics=Object.keys(preferenceTopics).filter(k=>preferenceTopics[k].test(question));
 const terms=new Set(normalizeWords(question).filter(x=>x.length>=4&&!stopWords.has(x)));
 const ranked=[];
 for(const item of items.slice(-MAX_ITEMS)){
  let note;try{note=validateNote(item?.text)}catch{continue}
  const explicit=preferenceNote.test(note);
  const related=topics.some(k=>preferenceTopics[k].test(note));
  const style=explicit&&preferenceTopics.response.test(note);
  const overlap=(explicit||factualNote.test(note))&&normalizeWords(note).some(x=>terms.has(x));
  // An unrelated fact or instruction does not travel in every model prompt.
  if(!(style||(explicit&&related)||overlap))continue;
  ranked.push({item,score:(style?1:0)+(explicit&&related?3:0)+(overlap?4:0)});
 }
 return ranked.sort((a,b)=>a.score-b.score).slice(-8).reverse().map(x=>x.item);
}
export function memoryContext(items,question){
 if(!Array.isArray(items)||!items.length)return '';
 // Bound prompt size on slow CPU and keep room for user's actual question.
 const notes=[];
 let used=0;
 const selected=typeof question==='string'?relevantMemory(items,question):items.slice(-12);
 for(const item of selected){
  let note;try{note=validateNote(item?.text)}catch{continue}
  const line='• '+note;
  const size=line.length+(notes.length?1:0);
  if(used+size>1200)break;
  notes.push(line);
  used+=size;
 }
 return notes.join('\n');
}
