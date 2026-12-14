/* SEYVEO Live Search — one existing Feather Chat, no second composer.
   Searches public topics only; never forwards memory, private chat or business data.
   The server keeps the provider API key. */
(()=>{
 'use strict';
 let active=null,lastResearch=null,lastPublicContext=null,turnRevision=0;
 const excludes=/(?:^|[^а-яё])(?:мой|моя|моё|мои|моих|наш|наша|наше|наши)(?=$|[^а-яё])|(?:парол|паспорт|переписк|зарплат|договор|сотрудник|клиент|банковск|медицинск|здоровь|диагноз|личн(?:ый|ые|ая)|секретн|персональн)/iu;
 function rememberResearch(payload,question){
  const r=payload?.researchReceipt;
  lastResearch=payload?.status==='results'&&r&&/^[a-f0-9-]{36}$/iu.test(r.id)&&Number.isInteger(r.sourceCount)&&r.sourceCount>0?{id:r.id,count:r.sourceCount,question:String(question).slice(0,600),until:Date.now()+Math.min(600,Number(r.expiresInSeconds)||0)*1000}:null;
 }
 // V33: short-lived context for explicit follow-ups on the last public result.
 // No conversation history, retrieved text or contextual query is sent outside.
 function followUpKind(raw){
  const q=String(raw||'').trim().toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/^(?:сэйви|сейви|сэйва|сейва|сэй|сей)[,.!:\s]+/u,'').replace(/[.!?]+$/u,'').replace(/^(?:а|и)\s+/u,'').trim();
  if(/^(?:покажи источники|какие источники|откуда информация|откуда ты это знаешь|где ты это нашла|источники|а ссылки|ссылки на источники)$/u.test(q))return 'sources';
  if(/^(?:когда это было опубликовано|когда опубликовано|какие даты публикации|это актуально|насколько это актуально)$/u.test(q))return 'dates';
  if(/^(?:подробнее|расскажи подробнее|можно подробнее|что еще нашла|что еще известно|есть еще сведения)$/u.test(q))return 'details';
  return null;
 }
 function makePublicContext(payload,topic,now=Date.now()){
  const analysis=analyzeEvidence(payload,topic,new Date(now));
  if(!analysis.rows.length)return null;
  return {topic:String(topic||'').slice(0,600),rows:analysis.rows,until:now+180000};
 }
 function contextReply(context,kind,now=Date.now()){
  if(!context||context.until<=now||!context.rows?.length)return null;
  const rows=context.rows;
  if(kind==='sources')return 'Вот источники последнего публичного поиска: '+rows.map(x=>x.title+' — '+x.url).join('; ')+'. Ссылки сами по себе не подтверждают достоверность.';
  if(kind==='dates')return rows.map(x=>x.domain+': '+(validPublished(x.publishedAt,new Date(now))||'дата публикации неизвестна')).join('; ')+'. Дата публикации не доказывает актуальность самого события или факта.';
  if(kind==='details')return 'Дополнительные выдержки из последнего поиска: '+rows.slice(0,4).map(x=>'«'+x.snippet+'» Источник: '+x.domain+'.').join(' ')+' Нового поиска не выполняла, достоверность не подтверждена.';
  return null;
 }
 function contextIntent(raw){
  if(window.SEYVEO_DISCREET_MODE===true)return null;
  const kind=followUpKind(raw);
  return kind&&lastPublicContext&&lastPublicContext.until>Date.now()?{kind:'context',detail:kind}:null;
 }
 function observeTurn(raw){
  turnRevision++;
  if(!contextIntent(raw)&&memoryIntent(raw)?.kind!=='save')lastPublicContext=null;
 }
 function rememberPublicContext(payload,topic,revision){
  if(revision===turnRevision&&window.SEYVEO_DISCREET_MODE!==true)lastPublicContext=makePublicContext(payload,topic);
 }
 function memoryIntent(raw){
  const q=String(raw||'').trim().toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/^(?:сэйви|сейви|сэйва|сейва|сэй|сей)[,.!:\s]+/u,'').replace(/[.!?]+$/u,'');
  if(/^(?:сохрани|запомни|добавь) (?:это|эти материалы|найденное|результаты(?: поиска)?) (?:в (?:библиотеку|знания|библиотеку знаний)|как знания)$/u.test(q))return {kind:'save'};
  const m=q.match(/^(?:найди|поищи|ищи) (?:в )?(?:моей )?(?:локальной )?(?:библиотеке(?: знаний)?|знаниях) (.+)$/u);
  return m?{kind:'search',query:m[1]}:contextIntent(raw);
 }
 function localMemoryAnswer(payload){
  const rows=Array.isArray(payload?.results)?payload.results.slice(0,4):[];
  if(!rows.length)return 'В локальной библиотеке пока нет подходящих материалов.';
  return 'Нашла в локальной библиотеке. '+rows.map(x=>{
   const saved=x.kind==='saved-public-research';
   return String(x.title||'Материал').slice(0,140)+'. '+String(x.excerpt||'').slice(0,220)+' Источник: '+String(x.source||'локальная библиотека').slice(0,200)+(saved?' Получено '+String(x.receivedAt||'').slice(0,10)+(validPublished(x.publishedAt,new Date())?'; опубликовано '+x.publishedAt:'. Дата публикации неизвестна')+'. Не проверено, актуальность нужно уточнить.':'.');
  }).join(' ')+' Интернет для этого ответа не использовала.';
 }
 async function handleMemory(raw,{signal}={}){
  const intent=memoryIntent(raw);if(!intent)return null;
  if(window.SEYVEO_DISCREET_MODE===true)return {status:'unavailable',message:'Открой личное пространство.'};
  if(intent.kind==='context')return {status:'answer',message:contextReply(lastPublicContext,intent.detail)||'Контекст поиска уже закончился. Уточни тему.'};
  const p=lastResearch;
  if(intent.kind==='save'&&(!p||p.until<=Date.now()))return {status:'unavailable',message:'Нет свежих результатов для сохранения. Сначала найди материалы в интернете.'};
  const save=intent.kind==='save',url=save?'/api/seyveo-research-save':'/api/seyveo-index-search';
  try{
   const r=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({message:save?p.id:intent.query}),signal});
   if(!r.ok)throw Error('unavailable');
   const out=await r.json();if(signal?.aborted)return {status:'cancelled',message:'Запрос остановлен.'};
   if(!save)return {status:'answer',message:localMemoryAnswer(out)};
   if(['saved','already','expired'].includes(out.status)&&lastResearch===p)lastResearch=null;
   const messages={saved:'Сохранила материалы в локальной библиотеке знаний вместе с источниками. Они пока не проверены.',already:'Эти материалы уже сохранены.',expired:'Время сохранения истекло. Повтори поиск.',full:'Библиотека заполнена. Старые материалы не удаляю.'};
   return {status:out.status,message:messages[out.status]||'Не удалось сохранить материалы.'};
  }catch{return {status:signal?.aborted?'cancelled':'unavailable',message:signal?.aborted?'Запрос остановлен.':'Локальная библиотека сейчас недоступна.'}}
 }
 function isSearchQuestion(value){
  const q=String(value||'').trim();
  if(q.length<5||q.length>600||excludes.test(q))return false;
  if(/^(?:(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,.!:\s]+)?(?:пожалуйста[,\s]+)?(?:прочитай|изучи)\s+(?:статьи|материалы)\s+(?:о|об|про|по теме)\s+.+$/iu.test(q))return true;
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
    const answer=localMemoryAnswer({results:rows});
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
 // V36: report only observed failure categories; no automatic external fallback.
 function searchFailure(httpStatus){
  return httpStatus===429?'rate-limit':[401,403].includes(httpStatus)?'access-denied':httpStatus===400?'invalid-query':httpStatus===404?'endpoint-missing':httpStatus>=500?'server-error':'request-failed';
 }
 function recoveryMessage(reason){
  const messages={
   'rate-limit':'Достигнут лимит поисковых запросов. Повтори запрос через минуту.',
   'access-denied':'Сервер отклонил доступ. Проверь подключение к своему серверу SEYVEO.',
   'invalid-query':'Сервер отклонил запрос. Попробуй сформулировать короткий публичный вопрос без личных данных.',
   'endpoint-missing':'Поисковый интерфейс сервера недоступен. Проверь версию и запуск локального сервера. При желании открой браузер вручную.',
   'server-error':'Поисковый сервер вернул ошибку. Проверь его состояние и повтори запрос позже.',
   'not-configured':'Интернет-поиск не подключён на сервере. Проверь настройки поиска.',
   'provider-unavailable':'Поисковый сервис не вернул результат. Попробуй позже или найди материалы в локальной библиотеке.',
   'consent-required':'Поиск не запущен без разрешения. Разреши публичный поиск, если хочешь продолжить.',
   'timeout':'Не дождалась ответа поискового сервера. Можно повторить запрос или обратиться к локальной библиотеке.',
   'transport':'Не удалось получить ответ от сервера. Проверь соединение и запуск локального SEYVEO.',
   'request-failed':'Не удалось выполнить поиск. Проверь соединение и повтори запрос вручную.'
  };
  return messages[reason]||messages['request-failed'];
 }
 function unavailableSearch(reason){return {status:'unavailable',reason,message:recoveryMessage(reason),results:[]}}
 function start(question){
  if(['save','context'].includes(memoryIntent(question)?.kind)){
   const conversation=window.SEYVEO_CONVERSATION;if(!conversation?.showRichAnswer)return false;
   handleMemory(question).then(out=>conversation.showRichAnswer({question,answer:out.message}));return true;
  }
  if(isLocalQuestion(question))return startLocal(question);
  const reading=voiceQuery(question);
  if(!isSearchQuestion(question))return false;
  if(reading?.status==='blocked')return false;
  const publicQuery=reading?.deepRead?reading.query:question;
  if(active)return true;
  lastResearch=null;
  const conversation=window.SEYVEO_CONVERSATION;
  if(!conversation?.beginStream||!conversation?.showSearchResults)return false;
  const controller=new AbortController();
  const task={controller},revision=turnRevision;
  let timedOut=false;
  active=task;
  const timer=setTimeout(()=>{timedOut=true;controller.abort()},reading?.deepRead?35000:18000);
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
    if(!check.ok){conversation.showSearchResults({query:question,...unavailableSearch(searchFailure(check.status))});return;}
    const state=await check.json();
    if(controller.signal.aborted)return;
    if(state.configured!==true){
     conversation.showSearchResults({query:question,...unavailableSearch('not-configured')});
     return;
    }
    if(!userAllowedSearch(state.provider)){
     conversation.showSearchResults({query:question,status:'unavailable',results:[],
      message:'Поиск не запущен без разрешения.'});
     return;
    }
    let payload;
    if(window.SEYVEO_SEARCH_HUB?.searchPublic)payload=await window.SEYVEO_SEARCH_HUB.searchPublic(publicQuery,{signal:controller.signal});
    else{
     const response=await fetch('/api/seyveo-live-search',{
      method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},
      body:JSON.stringify({message:publicQuery}),signal:controller.signal});
     payload=response.ok?await response.json():unavailableSearch(searchFailure(response.status));
    }
    if(controller.signal.aborted)return;
    if(!payload||typeof payload!=='object')throw Error('invalid-response');
    rememberResearch(payload,question);
    rememberPublicContext(payload,reading?.topic||publicQuery,revision);
    if(payload.status==='unavailable'||payload.status==='consent-required'){
     conversation.showSearchResults({query:question,status:'unavailable',results:[],
      message:recoveryMessage(payload.status==='consent-required'?'consent-required':payload.reason||'provider-unavailable')});
    }else if(reading?.deepRead){const brief=summarizeDeep(payload,reading.topic);conversation.showSearchResults({...payload,query:question,answer:brief.message,message:brief.message});}else conversation.showSearchResults({...payload,query:question});
   }catch(error){
    if(controller.signal.aborted)return;
    conversation.showSearchResults({query:question,...unavailableSearch('transport')});
   }finally{
    clearTimeout(timer);
    if(active===task){
     if(timedOut)conversation.showSearchResults({query:question,...unavailableSearch('timeout')});
     active=null;conversation.endStream?.();
    }
   }
  })();
  return true;
 }
 // Spoken requests use the same public search endpoint, never a demo answer.
 function voiceQuery(raw){
  const phrase=String(raw||'').trim();
  if(phrase.length<5||phrase.length>600||/[\r\n;]/u.test(phrase))return null;
  const text=phrase.replace(/^(?:(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,.!:\s]+)?(?:пожалуйста[,\s]+)?/iu,'').trim();
  const deep=text.match(/^(?:прочитай|изучи)\s+(?:статьи|материалы)\s+(?:о|об|про|по теме)\s+(.+)$/iu);
  const explicit=/^(?:найди|поищи|посмотри|проверь|узнай|ищи)(?:\s+мне)?\s+(?:в интернете|в сети|в открытых источниках)(?:\s+(.+))?$/iu.exec(text);
  if(!deep&&!explicit&&!isSearchQuestion(text))return null;
  const q=(deep?deep[1]:explicit?explicit[1]||'':text).replace(/[,\s]+(?:и\s+)?(?:расскажи(?:\s+мне)?|прочитай(?:\s+мне)?|озвучь|перескажи)[.!?]*$/iu,'').trim();
  if(!q||q.length<3)return {status:'clarify',message:'Что именно найти в интернете?'};
  // Conservative filter, not a guarantee of anonymization.
  if(excludes.test(text)||/(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|\+?\d[\d ()-]{8,}\d|(?:^|[^а-яё])(?:меня|моему|моей|моего|нашего|нашей|наших|у меня|у нас)(?=$|[^а-яё])|(?:телефон|адрес|контакт|номер)\s+(?:мамы|папы|жены|мужа|ребенка))/iu.test(q)||isLocalQuestion(text))return {status:'blocked',message:'Личные сведения не отправляю в интернет. Сформулируй публичный вопрос.'};
  return {status:'ready',query:deep?'прочитай статьи о '+q:q,topic:q,deepRead:!!deep};
 }
 // Extractive comparison only: search snippets are untrusted quotations, not facts.
 const normEvidence=s=>String(s||'').normalize('NFKC').toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/[\s\u00a0]+/gu,' ').replace(/[.!?]+$/u,'').trim();
 const cleanEvidence=(s,n)=>String(s||'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/gu,' ').replace(/\s+/gu,' ').trim().slice(0,n);
 function validPublished(value,now){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/u.test(value))return '';
  const d=new Date(value+'T00:00:00Z');
  return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value&&value<=now.toISOString().slice(0,10)?value:'';
 }
 // A publication date is not a fact-check or the date of the underlying event.
 function freshnessEvidence(rows,query='',now=new Date()){
  const timeSensitive=/(?:сегодня|вчера|завтра|сейчас|актуальн|свеж|последн|текущ|курс валют|курс доллар|курс евро|погод|прогноз|пробк|цены|стоимость|расписани)/iu.test(query);
  const dated=rows.map(row=>validPublished(row.publishedAt,now)).filter(Boolean).sort();
  const unknown=rows.length-dated.length;
  const ageDays=dated.length?Math.floor((Date.parse(now.toISOString().slice(0,10)+'T00:00:00Z')-Date.parse(dated[dated.length-1]+'T00:00:00Z'))/86400000):null;
  const spreadDays=dated.length>1?Math.round((Date.parse(dated[dated.length-1])-Date.parse(dated[0]))/86400000):0;
  let message='';
  if(timeSensitive&&unknown)message+=' У '+unknown+' из '+rows.length+' материалов нет подтверждённой даты публикации.';
  if(timeSensitive&&ageDays!==null&&ageDays>0)message+=' Самая поздняя известная дата публикации — '+dated[dated.length-1]+'. Это не подтверждает актуальность на сегодня.';
  if(timeSensitive&&ageDays===0)message+=' Есть материал с сегодняшней датой публикации, но это не доказывает актуальность самого факта.';
  if(dated.length>1&&spreadDays>=30)message+=' Даты публикации различаются более чем на месяц; сведения могут относиться к разным периодам.';
  return {timeSensitive,unknown,ageDays,spreadDays,message};
 }
 function analyzeEvidence(payload,query='',now=new Date()){
  if(payload?.status!=='results'||!Array.isArray(payload.results))return {rows:[],selected:[],repeated:[],differences:[],domainCount:0};
  const rows=[],seen=new Set();
  for(const item of payload.results.slice(0,12)){
   try{
    const url=new URL(String(item?.url||''));
    const title=cleanEvidence(item?.title,140),snippet=cleanEvidence(item?.snippet,330);
    if(url.protocol!=='https:'||url.username||url.password||!title||!snippet)continue;
    url.hash='';
    const key=url.href;
    if(seen.has(key))continue;
    seen.add(key);
    rows.push({url:key,title,snippet,domain:url.hostname.toLowerCase().replace(/^www\./u,''),publishedAt:validPublished(item.publishedAt,now)});
    if(rows.length===6)break;
   }catch{}
  }
  const terms=[...new Set(normEvidence(query).match(/[\p{L}\p{N}]{4,}/gu)||[])].filter(x=>!['найди','поищи','интернете','сегодня','расскажи','пожалуйста','проверь','какая','какие','какой','информация','последние','новости'].includes(x)).slice(0,12);
  const score=s=>terms.reduce((n,t)=>n+(normEvidence(s).includes(t)?1:0),0);
  // A single short original sentence per source; no generated or inferred facts.
  const evidence=rows.map(row=>{
   const sentences=row.snippet.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)/gu)||[row.snippet];
   const excerpt=sentences.map(x=>x.trim()).filter(x=>x.length>=25).sort((a,b)=>score(b)-score(a))[0]||row.snippet;
   return {...row,excerpt:excerpt.slice(0,240)};
  }).sort((a,b)=>score(b.title+' '+b.excerpt)-score(a.title+' '+a.excerpt));
  const groups=new Map();
  for(const row of evidence){
   const key=normEvidence(row.excerpt);
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(row);
  }
  const repeated=[...groups.values()].filter(g=>new Set(g.map(r=>r.domain)).size>1&&normEvidence(g[0].excerpt).length>=35);
  // Only flag a narrow possible numeric difference: same sentence with exactly
  // one changed number, same surrounding wording and unit. Do not decide truth.
  const numeric=new Map(),differences=[];
  for(const row of evidence){
   const v=normEvidence(row.excerpt);
   const nums=[...v.matchAll(/\d+(?:[.,]\d+)?/gu)];
   if(nums.length!==1||v.length<30)continue;
   const n=nums[0],after=v.slice(n.index+n[0].length);
   if(!/^\s*(?:%|процент(?:а|ов)?|руб(?:лей|ля)?\.?|доллар(?:ов|а)?|евро|км|кг|градус(?:ов|а)?|млн|млрд)(?:$|[\s,.!?])/iu.test(after))continue;
   const template=v.slice(0,n.index)+'#'+after;
   const prior=numeric.get(template);
   const number=Number(n[0].replace(',','.'));
   if(prior&&prior.row.domain!==row.domain&&prior.number!==number&&differences.length<2)differences.push([prior.row,row]);
   else if(!prior)numeric.set(template,{row,number});
  }
  const selected=[],usedDomains=new Set(),usedText=new Set();
  for(const row of evidence){
   const key=normEvidence(row.excerpt);
   if(usedDomains.has(row.domain)||usedText.has(key))continue;
   selected.push(row);usedDomains.add(row.domain);usedText.add(key);
   if(selected.length===3)break;
  }
  return {rows,selected,repeated,differences,domainCount:new Set(rows.map(r=>r.domain)).size};
 }
 function summarizeVoice(payload,query=''){
  const analysis=analyzeEvidence(payload,query),{rows,selected,repeated,differences,domainCount}=analysis;
  if(!rows.length)return {status:'unavailable',message:'Поиск не вернул подходящих источников с текстом. Не могу подтвердить ответ.',results:[]};
  const cite=row=>'Источник: '+row.domain+(row.publishedAt?', дата публикации '+row.publishedAt:'')+'.';
  const describe=row=>'«'+row.excerpt+'» '+cite(row);
  let message='Нашла '+rows.length+' '+(rows.length===1?'материал':rows.length<5?'материала':'материалов')+' на '+domainCount+' '+(domainCount===1?'сайте':'сайтах')+'. ';
  if(differences.length){
   const [a,b]=differences[0];
   message+='В похожих формулировках различаются цифры. '+describe(a)+' '+describe(b)+' Без проверки оригиналов и дат нельзя выбрать правильное значение.';
  }else if(repeated.length){
   const same=repeated[0];
   message+='На разных сайтах повторяется одна и та же выдержка: '+describe(same[0])+' Также: '+same.find(x=>x.domain!==same[0].domain).domain+'. Это может быть перепечатка, а не независимое подтверждение.';
   const extra=selected.find(x=>normEvidence(x.excerpt)!==normEvidence(same[0].excerpt));
   if(extra)message+=' Ещё одна выдержка: '+describe(extra);
  }else{
   message+=selected.slice(0,2).map(describe).join(' ');
   if(domainCount===1)message+=' Пока есть только один сайт.';
   else message+=' Это разные выдержки; совпадение фактов по ним не установлено.';
  }
  return {status:'answer',message:message+freshnessEvidence(rows,query).message+' Полные статьи не проверяла.',results:rows,analysis:{domainCount,repeated:repeated.length,possibleNumericDifferences:differences.length}};
 }
 // Extract a bounded, relevant part of real provider text; never invent a summary.
 function summarizeDeep(payload,topic=''){
  const base=summarizeVoice(payload,topic);
  const valid=new Map(base.results.map(r=>[r.url,r]));
  const rows=[],used=new Set();
  const terms=[...new Set(normEvidence(topic).match(/[\p{L}\p{N}]{4,}/gu)||[])].slice(0,12);
  for(const item of Array.isArray(payload?.results)?payload.results.slice(0,12):[]){
   try{
    const url=new URL(String(item.url));url.hash='';
    const source=valid.get(url.href);
    if(!source||used.has(source.domain)||!['wikipedia-article','brave-passages'].includes(item.readingKind)||typeof item.context!=='string')continue;
    const context=cleanEvidence(item.context,6000);
    if(context.length<80)continue;
    const sentences=context.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)/gu)||[];
    const ranked=sentences.map((s,i)=>({s:s.trim(),i})).filter(x=>x.s.length>=35&&x.s.length<=400);
    const score=s=>terms.reduce((n,t)=>n+(normEvidence(s).includes(t)?1:0),0);
    ranked.sort((a,b)=>score(b.s)-score(a.s)||a.i-b.i);
    const picked=ranked.slice(0,2).sort((a,b)=>a.i-b.i).map(x=>x.s);
    if(!picked.length)continue;
    used.add(source.domain);rows.push({...source,readingKind:item.readingKind,readingTruncated:item.readingTruncated===true,excerpt:picked.join(' ').slice(0,700)});
    if(rows.length===2)break;
   }catch{}
  }
  if(!rows.length)return {...base,message:'Расширенный текст получить не удалось. '+base.message,reading:{sources:0}};
  const message='Изучила доступный текст по теме. '+rows.map(row=>{
   const type=row.readingKind==='wikipedia-article'?'Текст статьи Wikipedia':'Расширенные выдержки Brave';
   return type+', '+row.domain+': «'+row.excerpt+'».'+(row.readingTruncated?' Текст был ограничен по объёму.':'');
  }).join(' ')+freshnessEvidence(rows,topic).message+(base.analysis?.possibleNumericDifferences?' В поисковых выдержках обнаружены возможные расхождения в цифрах; их причины не установлены.':'')+' Это цитаты из доступного текста. Независимую проверку фактов не выполняла.';
  return {status:'answer',message,results:base.results,reading:{sources:rows.length,types:rows.map(r=>r.readingKind),truncated:rows.some(r=>r.readingTruncated)}};
 }
 async function searchVoice(raw,{signal}={}){
  const follow=contextIntent(raw);
  if(follow)return handleMemory(raw,{signal});
  const parsed=voiceQuery(raw),revision=turnRevision;
  if(!parsed)return null;
  lastResearch=null;
  if(parsed.status!=='ready')return {...parsed,results:[]};
  if(signal?.aborted)return {status:'cancelled',message:'Поиск остановлен.',results:[]};
  if(!userAllowedSearch('публичный интернет-поиск'))return {status:'unavailable',message:'Интернет-поиск не запущен без разрешения.',results:[]};
  const controller=new AbortController(),abort=()=>controller.abort();
  signal?.addEventListener('abort',abort,{once:true});
  if(signal?.aborted)abort();
  let timedOut=false;
  const timer=setTimeout(()=>{timedOut=true;abort()},parsed.deepRead?35000:18000);
  try{
   let payload;
   if(window.SEYVEO_SEARCH_HUB?.searchPublic)payload=await window.SEYVEO_SEARCH_HUB.searchPublic(parsed.query,{signal:controller.signal});
   else{
    const check=await fetch('/api/seyveo-live-search-status',{credentials:'same-origin',signal:controller.signal});
    if(!check.ok)return unavailableSearch(searchFailure(check.status));
    if(!(await check.json()).configured)return unavailableSearch('not-configured');
    const response=await fetch('/api/seyveo-live-search',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({message:parsed.query}),signal:controller.signal});
    payload=response.ok?await response.json():unavailableSearch(searchFailure(response.status));
   }
   if(controller.signal.aborted)throw Error('search-aborted');
   if(payload?.status==='unavailable'||payload?.status==='consent-required')return unavailableSearch(payload.status==='consent-required'?'consent-required':payload.reason||'provider-unavailable');
   rememberResearch(payload,parsed.topic);
   rememberPublicContext(payload,parsed.topic,revision);
   return parsed.deepRead?summarizeDeep(payload,parsed.topic):summarizeVoice(payload,parsed.query);
  }catch{
   return signal?.aborted?{status:'cancelled',message:'Поиск остановлен.',results:[]}:unavailableSearch(timedOut?'timeout':'transport');
  }finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
 }
 window.SEYVEO_LIVE_SEARCH_REQUEST=Object.freeze({start,isSearchQuestion,voiceQuery,searchVoice,summarizeVoice,analyzeEvidence,freshnessEvidence,summarizeDeep,memoryIntent,handleMemory,localMemoryAnswer,observeTurn,followUpKind,makePublicContext,contextReply,recoveryMessage,searchFailure});
})();
