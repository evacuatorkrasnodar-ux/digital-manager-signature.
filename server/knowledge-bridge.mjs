import {searchWebIndex} from './seyveo-web-index.mjs';

// Explicit opt-in only. Ordinary chat, memory and device commands never search.
export function indexedQuestion(message){
 const match=String(message??'').trim().match(/^(?:сэйви[, ]+)?(?:найди в нашем поиске|поищи в нашем поиске|найди в базе браузера)(?:\s*[:—-]\s*|\s+)(.+)$/iu);
 if(!match)return null;
 const query=match[1].trim();
 return query.length<=400?query:null;
}
function clean(value,max){
 return typeof value==='string'?value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,max):'';
}
export async function knowledgeBridge(query,root,{lookup=searchWebIndex}={}){
 let found;
 try{found=await lookup(query,root)}catch{return {status:'unavailable',text:'Собственная поисковая база сейчас недоступна.',sources:[]}}
 const sources=[],seen=new Set();
 if(found?.status==='ok'&&Array.isArray(found.results)){
  for(const row of found.results.slice(0,20)){
   if(!row||row.partial!==false||row.corrected_query||typeof row.url!=='string'||row.url.length>8192||/[\s\u0000-\u001f\u007f]/u.test(row.url))continue;
   let url;
   try{url=new URL(row.url)}catch{continue}
   if(url.protocol!=='https:'||url.username||url.password)continue;
   const excerpt=clean(row.snippet,450),title=clean(row.label,160)||url.hostname;
   const key=excerpt.toLowerCase();
   if(!excerpt||seen.has(key))continue;
   seen.add(key);
   const captured=Number.isFinite(row.fetched_at)&&row.fetched_at>0&&row.fetched_at<=Date.now()/1000?new Date(row.fetched_at*1000).toISOString().slice(0,10):null;
   sources.push({url:url.href,title,excerpt,captured,archive:row.archive===true});
   if(sources.length===3)break;
  }
 }
 if(!sources.length){
  const status=found?.status;
  const text=status==='busy'?'Поисковая система занята. Повтори запрос чуть позже.':status==='unconfigured'?'Собственная поисковая база ещё не подключена.':status==='unavailable'?'Собственная поисковая база сейчас недоступна.':'В собственной базе недостаточно подходящих материалов.';
  return {status:status==='ok'?'insufficient':status||'unavailable',text,sources:[]};
 }
 const text='В собственной базе найдены фрагменты (не проверенные выводы; актуальность не гарантируется):\n\n'+sources.map((s,i)=>'['+(i+1)+'] '+s.title+'\n«'+s.excerpt+'»\n'+s.url+'\n'+(s.archive?'Архивная копия. ':'')+(s.captured?'Дата загрузки: '+s.captured:'Дата загрузки неизвестна.')).join('\n\n');
 return {status:'extracts',text,sources,verifiedClaims:false,external:false};
}
