/* SEYVEO local learning memory: user-approved examples, not weight training. */
import {readFile,writeFile,mkdir,rename,unlink} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {homedir} from 'node:os';
import {join,dirname,resolve} from 'node:path';
import {validateLearningExampleText} from './learning-queue.mjs';
const file=join(homedir(),'.seyveo-local','approved-examples.json');
const key=s=>s.normalize('NFC').toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/\s+/gu,' ').trim();
const terms=s=>new Set(key(s).match(/[а-яa-z0-9]{3,}/giu)||[]);
const MAX=200;
const fileLocks=new Map();
function validRow(row){
 try{
  return row&&typeof row==='object'&&typeof row.question==='string'&&typeof row.answer==='string'&&
   !!validateLearningExampleText(row.question,600)&&!!validateLearningExampleText(row.answer,1800);
 }catch{return false}
}
export function rankApprovedExamples(question,rows){
 if(typeof question!=='string'||question.length>4000||!Array.isArray(rows))return [];
 const q=key(question),query=terms(q);
 const newest=new Map();
 for(const row of rows.slice(-MAX)){if(validRow(row))newest.set(key(row.question),row);}
 // A correction to the same question takes precedence over approximate matches.
 if(newest.has(q))return [newest.get(q)];
 return [...newest.values()].map(row=>{
  const exact=key(row.question)===q,words=terms(row.question);
  const overlap=[...words].filter(x=>query.has(x)).length;
  return {row,exact,overlap,score:overlap/Math.max(1,words.size,query.size)};
 }).filter(x=>x.exact||(x.overlap>=2&&x.score>=0.35))
 .sort((a,b)=>Number(b.exact)-Number(a.exact)||b.score-a.score||b.overlap-a.overlap).slice(0,2).map(x=>x.row);
}
export function createApprovedExampleStore({location=file}={}){
 const pathKey=resolve(location);
 const serial=fn=>{
  const next=(fileLocks.get(pathKey)||Promise.resolve()).then(fn,fn);
  const tail=next.catch(()=>{});
  fileLocks.set(pathKey,tail);
  void tail.then(()=>{if(fileLocks.get(pathKey)===tail)fileLocks.delete(pathKey)});
  return next;
 };
 async function read(){
  let raw;
  try{raw=await readFile(location,'utf8')}catch(e){if(e.code==='ENOENT')return [];throw e}
  const parsed=JSON.parse(raw);
  if(!Array.isArray(parsed)||parsed.length>MAX||parsed.some(row=>!row||typeof row.question!=='string'||typeof row.answer!=='string'||row.question.length>600||row.answer.length>1800))throw Error('invalid-approved-examples');
  return parsed;
 }
 async function save(rows){
  await mkdir(dirname(location),{recursive:true,mode:0o700});
  const temp=location+'.'+randomUUID()+'.tmp';
  try{await writeFile(temp,JSON.stringify(rows,null,2),{encoding:'utf8',flag:'wx',mode:0o600});await rename(temp,location)}
  finally{await unlink(temp).catch(()=>{})}
 }
 return Object.freeze({
  add:(question,answer)=>serial(async()=>{
   validateLearningExampleText(question,600);validateLearningExampleText(answer,1800);
   const q=question.trim(),a=answer.trim();
   if(q.length>600||a.length>1800)throw Error('invalid-example');
   const entries=await read();
   const next=entries.filter(x=>key(x.question)!==key(q));
   next.push({question:q,answer:a,approvedAt:new Date().toISOString()});
   await save(next.slice(-MAX));
   return {saved:true,count:Math.min(next.length,MAX)};
  }),
  stats:()=>serial(async()=>({count:(await read()).filter(validRow).length,mode:'approved-examples',weightTraining:false})),
  find:question=>serial(async()=>{
   if(typeof question!=='string'||question.length>4000||question.trim().length<4)return '';
   let rows;try{rows=await read()}catch{return ''}
   return rankApprovedExamples(question,rows).map(row=>'Запрос-пример: '+row.question+'\nОдобренный ответ: '+row.answer).join('\n\n');
  })
 });
}
const store=createApprovedExampleStore();
export const addApprovedExample=store.add;
export const learningStats=store.stats;
export const findApprovedExamples=store.find;
