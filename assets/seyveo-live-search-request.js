/* SEYVEO Live Search — one existing Feather Chat, no second composer.
   Searches public topics only; never forwards memory, private chat or business data.
   The server keeps the provider API key. */
(()=>{
 'use strict';
 let active=null;
 const excludes=/(?:^|[^а-яё])(?:мой|моя|моё|мои|моих|наш|наша|наше|наши)(?=$|[^а-яё])|(?:парол|паспорт|переписк|зарплат|договор|сотрудник|клиент|банковск|медицинск|здоровь|диагноз|личн(?:ый|ые|ая)|секретн|персональн)/iu;
 function isSearchQuestion(value){
  const q=String(value||'').trim();
  if(q.length<5||q.length>600||excludes.test(q))return false;
  return /(?:в интернете|в сети|поищи|найди (?:новост|стать|фото|картин|публикац|сведения|информац)|что нового|последн(?:ие|яя|ий)|новост|(?:события|произошло|случилось)\s+(?:сегодня|завтра|вчера)|погод|прогноз погоды|температур|курс(?:ы)? валют|курс доллар|курс евро|пробк|расписани[ея] (?:рейс|поезд|автобус)|правда(?: ли| что)?|свеж(?:ие|ая|ий)|актуальн|проверь факт|покажи (?:фото|картин))/i.test(q);
 }
 function userAllowedSearch(provider){
  const key='seyveo-public-web-search-consent-v1';
  try{if(localStorage.getItem(key)==='yes')return true}catch{}
  // One native, explicit consent prompt. The query goes to an external
  // provider; do not silently transmit it from a new user's chat.
  if(typeof window.confirm!=='function')return false;
  const approved=window.confirm('Разрешить Сэйви проверять публичные вопросы через интернет-поиск ('+String(provider||'внешний источник')+')? Отправляется только текст текущего вопроса, без личной памяти и истории.');
  if(approved){try{localStorage.setItem(key,'yes')}catch{}}
  return approved;
 }
 function isLocalQuestion(value){
  const q=String(value||'').trim();
  return q.length>=5&&q.length<=600&&/^(?:сэйви[, ]*)?(?:найди|поищи|ищи|поиск)\s+(?:в\s+)?(?:моей\s+)?(?:локальн(?:ой|ых)\s+)?(?:библиотек(?:е|и)|знаниях|материалах\s+seyveo)(?![\p{L}\p{N}])/iu.test(q);
 }
 function startLocal(question){
  const conversation=window.SEYVEO_CONVERSATION;
  if(!conversation?.showRichAnswer)return false;
  if(active)return true;
  const controller=new AbortController();
  const task={controller};active=task;
  conversation.beginStream?.(question,()=>{controller.abort();conversation.endStream?.()});
  conversation.updateStream?.('Ищу в локальной библиотеке SEYVEO…');
  (async()=>{
   try{
    const response=await fetch('/api/seyveo-index-search',{
     method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},
     body:JSON.stringify({message:question}),signal:controller.signal});
    const payload=await response.json();
    if(controller.signal.aborted)return;
    if(!response.ok)throw Error('local-index-unavailable');
    const rows=Array.isArray(payload.results)?payload.results.slice(0,4):[];
    const answer=rows.length?'Нашла в одобренной локальной библиотеке SEYVEO:\n\n'+
     rows.map((x,i)=>(i+1)+'. '+String(x.title||'Материал')+'\n'+String(x.excerpt||'').slice(0,450)+'\nИсточник: '+String(x.source||'локальная библиотека')).join('\n\n')+
     '\n\nЭто локальные справочные материалы, не свежие новости.':
     'В одобренной локальной библиотеке пока нет подходящих материалов.';
    conversation.showRichAnswer({question,answer});
   }catch{
    if(!controller.signal.aborted)conversation.showRichAnswer({question,answer:'Не удалось открыть локальный индекс. Проверь сервер SEYVEO.'});
   }finally{if(active===task){active=null;conversation.endStream?.()}}
  })();
  return true;
 }

 // A public-only fallback for static preview hosts without a live-search API.
 // Ask once before opening an external provider. Private/local questions
 // never reach this branch because isSearchQuestion rejects them.
 function browserFallback(question,conversation){
  if(typeof window.SEYVEO_BROWSER?.open!=='function')return false;
  if(!userAllowedSearch('поиск в браузере')){
   conversation.showSearchResults?.({query:question,status:'unavailable',results:[],
    message:'Интернет-поиск не запущен без разрешения.'});
   return true;
  }
  const url='https://yandex.ru/search/?text='+encodeURIComponent(question.slice(0,600));
  conversation.showSearchResults?.({query:question,status:'unavailable',results:[],
   message:'Поисковый сервер SEYVEO сейчас недоступен. Открываю публичные результаты во встроенном браузере.'});
  window.SEYVEO_CONVERSATION?.close?.();
  window.SEYVEO_BROWSER.open(url);
  return true;
 }
 function start(question){
  if(isLocalQuestion(question))return startLocal(question);
  if(!isSearchQuestion(question))return false;
  if(active)return true;
  const conversation=window.SEYVEO_CONVERSATION;
  if(!conversation?.beginStream||!conversation?.showSearchResults)return false;
  const controller=new AbortController();
  const task={controller};
  active=task;
  const cancel=()=>{
   controller.abort();
   if(active===task)active=null;
   conversation.updateStream?.('Поиск остановлен.');
   conversation.endStream?.();
  };
  conversation.beginStream(question,cancel);
  conversation.updateStream?.('Сэйви проверяет информацию в интернете…');
  (async()=>{
   try{
    const check=await fetch('/api/seyveo-live-search-status',{
     credentials:'same-origin',signal:controller.signal});
    if(!check.ok)throw Error('search-status-unavailable');
    const state=await check.json();
    if(controller.signal.aborted)return;
    if(state.configured!==true){
     if(browserFallback(question,conversation))return;
     conversation.showSearchResults({query:question,status:'unavailable',results:[],
      message:'Поиск сейчас недоступен. Проверь соединение с сервером.'});
     return;
    }
    if(!userAllowedSearch(state.provider)){
     conversation.showSearchResults({query:question,status:'unavailable',results:[],
      message:'Поиск не запущен без разрешения.'});
     return;
    }
    let payload;
    if(window.SEYVEO_SEARCH_HUB?.searchPublic)payload=await window.SEYVEO_SEARCH_HUB.searchPublic(question,{signal:controller.signal});
    else{
     const response=await fetch('/api/seyveo-live-search',{
      method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},
      body:JSON.stringify({message:question}),signal:controller.signal});
     if(!response.ok)throw Error('search-unavailable');
     payload=await response.json();
    }
    if(controller.signal.aborted)return;
    if(!payload||typeof payload!=='object')throw Error('invalid-response');
    if(payload.status==='unavailable'||payload.status==='consent-required'){
     conversation.showSearchResults({query:question,status:'unavailable',results:[],
      message:String(payload.message||payload.error||'Сервис поиска временно недоступен.').slice(0,240)});
    }else conversation.showSearchResults({...payload,query:question});
   }catch(error){
    if(controller.signal.aborted)return;
    if(browserFallback(question,conversation))return;
    conversation.showSearchResults({query:question,status:'unavailable',results:[],
     message:'Не удалось связаться с поисковым сервером. Проверьте подключение и повторите запрос.'});
   }finally{
    if(active===task){active=null;conversation.endStream?.()}
   }
  })();
  return true;
 }
 // Spoken requests use the same public search endpoint, never a demo answer.
 function voiceQuery(raw){
  const phrase=String(raw||'').trim();
  if(phrase.length<5||phrase.length>600||/[\r\n;]/u.test(phrase))return null;
  const text=phrase.replace(/^(?:(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,.!:\s]+)?(?:пожалуйста[,\s]+)?/iu,'').trim();
  const explicit=/^(?:найди|поищи|посмотри|проверь|узнай|ищи)(?:\s+мне)?\s+(?:в интернете|в сети|в открытых источниках)(?:\s+(.+))?$/iu.exec(text);
  if(!explicit&&!isSearchQuestion(text))return null;
  const q=(explicit?explicit[1]||'':text).replace(/[,\s]+(?:и\s+)?(?:расскажи(?:\s+мне)?|прочитай(?:\s+мне)?|озвучь|перескажи)[.!?]*$/iu,'').trim();
  if(!q||q.length<3)return {status:'clarify',message:'Что именно найти в интернете?'};
  // Conservative filter, not a guarantee of anonymization.
  if(excludes.test(text)||/(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|\+?\d[\d ()-]{8,}\d|(?:^|[^а-яё])(?:меня|моему|моей|моего|нашего|нашей|наших|у меня|у нас)(?=$|[^а-яё])|(?:телефон|адрес|контакт|номер)\s+(?:мамы|папы|жены|мужа|ребенка))/iu.test(q)||isLocalQuestion(text))return {status:'blocked',message:'Личные сведения не отправляю в интернет. Сформулируй публичный вопрос.'};
  return {status:'ready',query:q};
 }
 function summarizeVoice(payload){
  if(payload?.status!=='results'||!Array.isArray(payload.results))return {status:'unavailable',message:'Не удалось получить результаты поиска. Не буду придумывать ответ.',results:[]};
  const rows=[],seen=new Set();
  for(const item of payload.results.slice(0,12)){
   try{
    const url=new URL(String(item?.url||''));
    const title=String(item?.title||'').replace(/\s+/g,' ').trim().slice(0,140);
    const snippet=String(item?.snippet||'').replace(/\s+/g,' ').trim().slice(0,240);
    if(url.protocol!=='https:'||url.username||url.password||!title||!snippet||seen.has(url.href))continue;
    seen.add(url.href);rows.push({url:url.href,title,snippet,domain:url.hostname.replace(/^www\./,''),publishedAt:/^\d{4}-\d{2}-\d{2}$/.test(item.publishedAt||'')?item.publishedAt:''});
    if(rows.length===3)break;
   }catch{}
  }
  if(!rows.length)return {status:'unavailable',message:'Поиск не вернул подходящих источников с текстом. Не могу подтвердить ответ.',results:[]};
  const parts=rows.slice(0,2).map(row=>row.title+'. '+row.snippet+' Источник: '+row.domain+(row.publishedAt?', дата публикации '+row.publishedAt:'')+'.');
  return {status:'answer',message:'Вот что нашла в результатах поиска. '+parts.join(' ')+' Это выдержки из источников, не независимая проверка фактов.',results:rows};
 }
 async function searchVoice(raw,{signal}={}){
  const parsed=voiceQuery(raw);
  if(!parsed)return null;
  if(parsed.status!=='ready')return {...parsed,results:[]};
  if(signal?.aborted)return {status:'cancelled',message:'Поиск остановлен.',results:[]};
  if(!userAllowedSearch('публичный интернет-поиск'))return {status:'unavailable',message:'Интернет-поиск не запущен без разрешения.',results:[]};
  const controller=new AbortController(),abort=()=>controller.abort();
  signal?.addEventListener('abort',abort,{once:true});
  if(signal?.aborted)abort();
  const timer=setTimeout(abort,18000);
  try{
   let payload;
   if(window.SEYVEO_SEARCH_HUB?.searchPublic)payload=await window.SEYVEO_SEARCH_HUB.searchPublic(parsed.query,{signal:controller.signal});
   else{
    const check=await fetch('/api/seyveo-live-search-status',{credentials:'same-origin',signal:controller.signal});
    if(!check.ok||!(await check.json()).configured)throw Error('search-unavailable');
    const response=await fetch('/api/seyveo-live-search',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({message:parsed.query}),signal:controller.signal});
    if(!response.ok)throw Error('search-unavailable');
    payload=await response.json();
   }
   if(controller.signal.aborted)throw Error('search-aborted');
   return summarizeVoice(payload);
  }catch{
   return {status:signal?.aborted?'cancelled':'unavailable',message:signal?.aborted?'Поиск остановлен.':'Поисковый сервер сейчас недоступен. Не могу проверить информацию.',results:[]};
  }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
 }
 window.SEYVEO_LIVE_SEARCH_REQUEST=Object.freeze({start,isSearchQuestion,voiceQuery,searchVoice,summarizeVoice});
})();
