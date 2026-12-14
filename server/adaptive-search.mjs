import {indexedQuestion,knowledgeBridge} from './knowledge-bridge.mjs';
import {answerFromWebIndex} from './seyveo-index-answer.mjs';

// Explicit commands only; question complexity never silently starts a model.
export function searchIntent(message){
 const text=String(message??'').trim();
 const quick=indexedQuestion(text);
 if(quick)return {mode:'instant',query:quick};
 const m=text.match(/^(?:сэйви[, ]+)?(?:ответь по нашей базе|объясни по нашему поиску|ответь по базе браузера)(?:\s*[:—-]\s*|\s+)(.+)$/iu);
 const query=m?.[1]?.trim();
 return query&&query.length<=400&&!/^[:—-]+$/u.test(query)?{mode:'intelligent',query}:null;
}
export async function adaptiveSearch(intent,root,{instant=knowledgeBridge,intelligent=answerFromWebIndex}={}){
 if(intent?.mode==='instant')return instant(intent.query,root);
 if(intent?.mode!=='intelligent')throw Error('invalid-search-mode');
 const result=await intelligent(intent.query,root);
 if(result.status!=='draft')return result;
 // Chat renders plain text. Source URLs come exclusively from retrieval.
 const citations=result.sources.map(s=>'['+s.id+'] '+s.title+' — '+s.url).join('\n');
 return {...result,text:result.text+'\n\nИсточники:\n'+citations};
}
