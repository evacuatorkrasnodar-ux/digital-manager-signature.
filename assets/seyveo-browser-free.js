// V176: conservative address recognition. No DNS, fetch or navigation here.
function seyveoClassifyAddress(value, archiveMode=false){
 const q=String(value??'').trim();
 if(!q||q.length>400)return {kind:'invalid'};
 if(archiveMode)return {kind:'search',query:q};
 // Explicit question mark allows searching a domain name rather than opening it.
 if(q.startsWith('?')&&q.slice(1).trim())return {kind:'search',query:q.slice(1).trim()};
 const explicit=/^https:\/\//i.test(q);
 const bare=/^(?:[a-z0-9\u0400-\u04ff-]+\.)+[a-z\u0400-\u04ff][a-z0-9\u0400-\u04ff-]*(?:[/?#][^\s]*)?$/i.test(q);
 const scheme=/^[a-z][a-z0-9+.-]*:/i.test(q);
 if(!explicit&&!bare){
  if(/^\/\//.test(q)||/^(?:https?|javascript|data|file|ftp|blob|about|vbscript|intent|chrome|edge):/i.test(q)||(scheme&&!/\s/.test(q)))return {kind:'blocked'};
  return {kind:'search',query:q};
 }
 if(/[\s\\\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/.test(q))return {kind:'blocked'};
 const raw=explicit?q:'https://'+q;
 const authority=/^https:\/\/([^/?#]+)/i.exec(raw)?.[1];
 if(!authority||/[@%]/.test(authority))return {kind:'blocked'};
 try{
  const u=new URL(raw);
  const host=u.hostname.toLowerCase(),labels=host.split('.');
  if(u.protocol!=='https:'||u.username||u.password||u.port||labels.length<2||
     !labels.every(s=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(s))||
     !/^(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/.test(labels[labels.length-1])||
     /(?:^|\.)(?:localhost|local|internal|onion|invalid|test)$/.test(host))return {kind:'blocked'};
  return {kind:'address',href:u.href,host};
 }catch{return {kind:'blocked'}}
}

// V177: bounded, local-only navigation library. Never persist credentials, URL query or fragment.
const SEYVEO_LIBRARY_KEY='seyveo.browser.library.v177';
function seyveoSavedAddress(value){
 const action=seyveoClassifyAddress(value);
 if(action.kind!=='address')return null;
 const u=new URL(action.href);
 u.search='';u.hash='';
 return u.href.length<=400?u.href:null;
}
function seyveoLibraryState(value){
 const state={enabled:false,bookmarks:[],history:[]};
 if(!value||typeof value!=='object')return state;
 state.enabled=value.enabled===true;
 for(const raw of (Array.isArray(value.bookmarks)?value.bookmarks:[]).slice(0,100)){
  const url=typeof raw==='string'?seyveoSavedAddress(raw):null;
  if(url&&!state.bookmarks.includes(url))state.bookmarks.push(url);
 }
 if(state.enabled)for(const row of (Array.isArray(value.history)?value.history:[]).slice(0,100)){
  if(!row||typeof row.value!=='string'||row.value.length>400||!row.value.trim())continue;
  if(row.kind==='site'){
   const url=seyveoSavedAddress(row.value);
   if(url)state.history.push({kind:'site',value:new URL(url).origin});
  }else if(row.kind==='search')state.history.push({kind:'search',value:row.value,archive:row.archive===true});
 }
 return state;
}

if(typeof document!=='undefined')(()=>{
 'use strict';
 const form=document.querySelector('#search'),query=document.querySelector('#query'),status=document.querySelector('#status'),results=document.querySelector('#results'),button=form.querySelector('button');
 // V131: only the independent loopback server may receive live prefixes.
 const localSuggestions=location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname)&&location.port==='8791';
 const suggestions=document.createElement('div');suggestions.id='query-suggestions';suggestions.hidden=true;
 suggestions.setAttribute('role','group');suggestions.setAttribute('aria-label','Поисковые подсказки');
 form.append(suggestions);
 let suggestionTimer=null,suggestionRequest=null,suggestionVersion=0,canSuggest=false,suggestionsOptIn=false;
 const privacyToggle=document.querySelector('#local-suggestions-toggle'),archiveToggle=document.querySelector('#archive-toggle');
 let archiveMode=false;
 function syncPrivacy(){if(!privacyToggle)return;privacyToggle.hidden=!canSuggest||archiveMode;privacyToggle.setAttribute('aria-pressed',String(suggestionsOptIn&&canSuggest));privacyToggle.textContent=suggestionsOptIn&&canSuggest?'Локальные подсказки: вкл.':'Локальные подсказки: выкл.';}
 privacyToggle?.addEventListener('click',()=>{if(!canSuggest||archiveMode)return;suggestionsOptIn=!suggestionsOptIn;hideSuggestions();syncPrivacy();});
 let searchRequest=null,capabilityRequest=null,aiRequest=null,capabilityDirty=true;
 // V141: suspend only speculative work; explicit search/AI can finish in a hidden tab.
 function pauseCapabilities(){
  if(capabilityRequest){capabilityDirty=true;capabilityRequest.abort();capabilityRequest=null}
 }
 // V134: use a slower suggestion cadence on constrained connections, not battery polling.
 let lastSuggestionAt=-Infinity,suggestionBackoffUntil=0;
 function suggestionDelay(){
  const conserving=navigator.connection?.saveData===true||['slow-2g','2g','3g'].includes(navigator.connection?.effectiveType);
  return Math.max(conserving?700:320,(conserving?1400:650)-(performance.now()-lastSuggestionAt),suggestionBackoffUntil-performance.now());
 }
 function hideSuggestions(){
  suggestionVersion++;clearTimeout(suggestionTimer);suggestionRequest?.abort();suggestionRequest=null;
  suggestions.hidden=true;suggestions.replaceChildren();
 }
 function requestSuggestions(){
  hideSuggestions();
  const q=query.value.trim(),last=q.split(' ').pop();
  if(seyveoClassifyAddress(q,archiveMode).kind!=='search')return;
  if(document.hidden||archiveMode||!canSuggest||!suggestionsOptIn||button.disabled||aiRequest||q.length>120||!last||last.length<3||! /^[a-zа-яё]+(?: [a-zа-яё]+){0,3}$/i.test(q))return;
  const version=suggestionVersion;
  suggestionTimer=setTimeout(async()=>{
   suggestionTimer=null;
   if(document.hidden||archiveMode||!canSuggest||!suggestionsOptIn||version!==suggestionVersion||document.activeElement!==query||query.value.trim()!==q||button.disabled||aiRequest)return;
   lastSuggestionAt=performance.now();
   const controller=new AbortController();suggestionRequest=controller;
   let timedOut=false;
   const timeout=setTimeout(()=>{timedOut=true;controller.abort()},1900);
   try{
    const response=await fetch('/api/seyveo-web-index-suggestions',{method:'POST',headers:{'content-type':'application/json'},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal,body:JSON.stringify({message:q})});
    if(!response.ok){if(version===suggestionVersion)suggestionBackoffUntil=performance.now()+5000;return}
    const data=await response.json();
    if(document.hidden||archiveMode||!canSuggest||!suggestionsOptIn||aiRequest||version!==suggestionVersion||controller.signal.aborted||query.value.trim()!==q||document.activeElement!==query||button.disabled||!Array.isArray(data.suggestions))return;
    const rows=[...new Set(data.suggestions)].filter(x=>typeof x==='string'&&x.length<=160&&x.toLowerCase()!==q.toLowerCase()).slice(0,5);
    for(const word of rows){
     const choice=document.createElement('button');choice.type='button';choice.textContent=word;
     choice.addEventListener('pointerdown',e=>e.preventDefault());
     choice.addEventListener('click',()=>{query.value=word;hideSuggestions();query.focus();form.requestSubmit()});
     suggestions.append(choice);
    }
    suggestions.hidden=!rows.length;
   }catch{if(version===suggestionVersion&&(timedOut||!controller.signal.aborted))suggestionBackoffUntil=performance.now()+5000}finally{clearTimeout(timeout);if(suggestionRequest===controller)suggestionRequest=null}
  },suggestionDelay());
 }
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){hideSuggestions();pauseCapabilities()}
  else if(capabilityDirty)capabilities();
 });
 window.addEventListener('pagehide',()=>{
  suggestionsOptIn=false;syncPrivacy();hideSuggestions();
  // V145: detach old owners before abort so late replies cannot update a restored page.
  if(searchRequest){const old=searchRequest;searchRequest=null;old.abort();button.disabled=false;if(homeButton)homeButton.disabled=false;status.textContent='Поиск прерван. Повторите запрос.'}
  capabilityDirty=true;pauseCapabilities();
  if(aiRequest){const old=aiRequest;aiRequest=null;old.abort();aiAnswer.textContent='Запрос прерван. Проверьте доступный лимит.';budgetKnown=false;syncAiButton()}
 });
 query.addEventListener('input',e=>{if(e.isComposing)hideSuggestions();else requestSuggestions()});
 query.addEventListener('compositionend',requestSuggestions);
 query.addEventListener('focus',requestSuggestions);
 form.addEventListener('focusout',e=>{if(!form.contains(e.relatedTarget))hideSuggestions()});
 form.addEventListener('keydown',e=>{
  if(e.key==='Escape'){query.focus();hideSuggestions();return}
  if(suggestions.hidden||!['ArrowDown','ArrowUp'].includes(e.key))return;
  const items=[...suggestions.querySelectorAll('button')],i=items.indexOf(document.activeElement);
  if(!items.length)return;
  e.preventDefault();
  if(e.key==='ArrowUp'&&i<=0){query.focus();return}
  items[Math.min(items.length-1,Math.max(0,i+(e.key==='ArrowDown'?1:-1)))].focus();
 });
 const messages={timeout:'Сервер не ответил вовремя. Повторите поиск.',offline:'Нет сетевого соединения. Повторите поиск после подключения.',invalid:'Поисковый сервер вернул неожиданный ответ.',unconfigured:'Поисковая база ещё не подключена.',unavailable:'Поиск сейчас недоступен.',busy:'Поиск занят. Попробуйте ещё раз.',empty:'По вашему запросу ничего не найдено.'};
 // V135: transport failures must not be reported as zero search results.
 function searchFailure(httpStatus,payloadStatus,{timedOut=false,offline=false}={}){
  if(timedOut)return 'timeout';
  if(httpStatus===429||payloadStatus==='busy')return 'busy';
  if(payloadStatus==='unconfigured')return 'unconfigured';
  if(offline&&httpStatus===0)return 'offline';
  if(httpStatus===0||httpStatus>=500||payloadStatus==='unavailable')return 'unavailable';
  return 'invalid';
 }
 function showSearchFailure(key){
  status.textContent=(messages[key]||messages.unavailable)+(results.childElementCount?' Показаны предыдущие результаты.':'');
 }
 // V142: retain unchanged result DOM, including focused links.
 // The snapshot includes only bounded, validated display fields.
 const shell=document.querySelector('.shell'),homeButton=document.querySelector('#search-home');
 let renderedKey=null;
 function setSearchLayout(active){
  shell?.classList.toggle('is-searching',active);
 }
 function render(rows,archivedMode=false){
  const view=[];
  for(const row of rows.slice(0,20)){
   if(!row||typeof row.url!=='string'||row.url.length>8192)continue;
   let url;try{url=new URL(row.url)}catch{continue}
   if(url.username||url.password)continue;
   if(archivedMode){
    const kind=row.archive_kind;
    if(kind==='registered'){
     if(row.archive!==false||row.registration_source!=='curated_directory'||url.protocol!=='https:')continue;
     view.push([url.href,String(row.label||url.hostname).slice(0,300),'Зарегистрированный адрес · не архив · доступность не проверена',url.href]);
     continue;
    }
    if(!row.archive||!['metadata','article'].includes(kind))continue;
    if(url.protocol!=='https:'&&!(kind==='metadata'&&url.protocol==='http:'))continue;
    const stamp=kind==='article'?'2023-11-01':(Number.isFinite(row.fetched_at)&&row.fetched_at>0&&row.fetched_at<=Date.now()/1000?new Date(row.fetched_at*1000).toISOString().slice(0,10):'');
    const details=(kind==='article'?'Wikipedia · Полнотекстовый архив · снимок базы':'FineWeb2 · Архивный адрес · текст не сохранён')+(stamp?' · '+stamp:'')+(row.partial?' · Частичное совпадение':'')+' · Доступность не проверена';
    view.push([url.protocol==='https:'?url.href:null,String(row.label||url.hostname).slice(0,300),details,kind==='metadata'?url.href:String(row.snippet||'').slice(0,600)]);
   }else{
    if(url.protocol!=='https:')continue;
    view.push([url.href,String(row.label||url.hostname).slice(0,300),
     url.hostname+(row.archive?' · Архивная копия':'')+(row.partial?' · Частичное совпадение':''),
     String(row.snippet||'').slice(0,600)]);
   }
  }
  const key=JSON.stringify(view);
  if(key===renderedKey)return results.childElementCount;
  const fragment=document.createDocumentFragment();
  for(const [href,label,details,snippet] of view){
   const article=document.createElement('article'),link=document.createElement(href?'a':'strong'),meta=document.createElement('small'),excerpt=document.createElement('p');
   if(href){link.href=href;link.target='_blank';link.rel='noopener noreferrer';
    link.addEventListener('click',()=>{const address=seyveoSavedAddress(href);if(address)remember({kind:'site',value:new URL(address).origin})});
   }
   link.textContent=label;meta.textContent=details;excerpt.textContent=snippet;
   article.append(link,meta,excerpt);
   if(href&&localSuggestions&&library&&seyveoSavedAddress(href)){
    const star=document.createElement('button');star.type='button';star.className='result-bookmark';star.textContent='☆';
    star.setAttribute('aria-label','Добавить в закладки: '+label);
    star.dataset.bookmark=seyveoSavedAddress(href);
    star.addEventListener('click',()=>toggleBookmark(href));
    article.classList.add('has-bookmark');article.append(star);
   }
   fragment.append(article);
  }
  results.replaceChildren(fragment);results.hidden=!results.childElementCount;
  renderedKey=key;refreshLibrary();
  return results.childElementCount;
 }
 // V177: only the local shell offers this library; no server or sync requests.
 const library=document.querySelector('#browser-library'),libraryMessage=document.querySelector('#library-message'),
  historyToggle=document.querySelector('#history-toggle'),bookmarkList=document.querySelector('#bookmark-list'),
  historyList=document.querySelector('#history-list'),saveBookmark=document.querySelector('#save-bookmark'),
  clearHistory=document.querySelector('#clear-history');
 function readLibrary(){
  const raw=localStorage.getItem(SEYVEO_LIBRARY_KEY);
  return seyveoLibraryState(raw?JSON.parse(raw):null);
 }
 function writeLibrary(state){
  localStorage.setItem(SEYVEO_LIBRARY_KEY,JSON.stringify(seyveoLibraryState(state)));
 }
 function libraryNotice(text){if(libraryMessage)libraryMessage.textContent=text}
 function refreshLibrary(){
  if(!library||!localSuggestions)return;
  try{
   const state=readLibrary();
   historyToggle.setAttribute('aria-pressed',String(state.enabled));
   historyToggle.textContent=state.enabled?'История: вкл.':'История: выкл.';
   clearHistory.disabled=!state.history.length;
   for(const star of results.querySelectorAll('.result-bookmark')){
    const saved=state.bookmarks.includes(star.dataset.bookmark);
    star.textContent=saved?'★':'☆';star.setAttribute('aria-pressed',String(saved));
    star.setAttribute('aria-label',(saved?'Удалить закладку: ':'Добавить закладку: ')+star.dataset.bookmark);
   }
   if(!library.open)return;
   bookmarkList.replaceChildren();historyList.replaceChildren();
   function line(parent,label,open,remove){
    const row=document.createElement('li'),item=document.createElement('button'),del=document.createElement('button');
    item.type=del.type='button';item.textContent=label;item.className='library-item';item.addEventListener('click',open);
    del.textContent='×';del.setAttribute('aria-label','Удалить '+label);del.addEventListener('click',remove);
    row.append(item,del);parent.append(row);
   }
   function remove(type,entry){
    try{
     const fresh=readLibrary();
     fresh[type]=fresh[type].filter(x=>JSON.stringify(x)!==JSON.stringify(entry));
     writeLibrary(fresh);refreshLibrary();libraryNotice('Удалено.');
    }catch{libraryNotice('Не удалось изменить локальное хранилище.')}
   }
   function openSite(address){
    const href=seyveoSavedAddress(address);if(!href)return;
    const a=document.createElement('a');a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.click();
    remember({kind:'site',value:new URL(href).origin});
   }
   for(const address of state.bookmarks)line(bookmarkList,address,()=>openSite(address),()=>remove('bookmarks',address));
   for(const entry of state.history)line(historyList,entry.value+(entry.archive?' · архив':''),()=>{
    if(entry.kind==='site'){openSite(entry.value);return}
    if(button.disabled||aiRequest)return;
    if(archiveMode!==entry.archive){
     if(!archiveToggle||archiveToggle.hidden){libraryNotice('Нужный режим поиска недоступен.');return}
     archiveToggle.click();
    }
    const value=entry.archive?entry.value:'?'+entry.value;
    if(value.length>400){libraryNotice('Запрос слишком длинный для повторного ввода.');return}
    query.value=value;library.open=false;query.focus();hideSuggestions();
   },()=>remove('history',entry));
   if(!state.bookmarks.length)bookmarkList.textContent='Нет закладок.';
   if(!state.history.length)historyList.textContent=state.enabled?'Нет записей.':'Сохранение истории отключено.';
  }catch{libraryNotice('Локальное хранилище недоступно.')}
 }
 function remember(entry){
  if(!localSuggestions||!library)return;
  try{
   const state=readLibrary();if(!state.enabled)return;
   state.history=[entry,...state.history.filter(x=>JSON.stringify(x)!==JSON.stringify(entry))].slice(0,100);
   writeLibrary(state);if(library.open)refreshLibrary();
  }catch{libraryNotice('История не сохранена: хранилище недоступно.')}
 }
 function toggleBookmark(value){
  const href=seyveoSavedAddress(value);if(!href)return;
  try{
   const state=readLibrary();
   if(state.bookmarks.includes(href)){state.bookmarks=state.bookmarks.filter(x=>x!==href);writeLibrary(state);refreshLibrary();libraryNotice('Закладка удалена.');}
   else addBookmark(href);
  }catch{library.open=true;libraryNotice('Не удалось изменить закладку.');}
 }
 function addBookmark(value){
  const href=seyveoSavedAddress(value);
  if(!href){libraryNotice('Введите обычный HTTPS-адрес.');return}
  try{
   const state=readLibrary();
   state.bookmarks=[href,...state.bookmarks.filter(x=>x!==href)].slice(0,100);
   writeLibrary(state);refreshLibrary();libraryNotice('Закладка сохранена без параметров и фрагмента.');
  }catch{library.open=true;libraryNotice('Не удалось сохранить закладку.')}
 }
 if(library&&localSuggestions){
  library.hidden=false;
  library.addEventListener('toggle',()=>{if(library.open)refreshLibrary()});
  historyToggle.addEventListener('click',()=>{
   try{const state=readLibrary();state.enabled=!state.enabled;if(!state.enabled)state.history=[];writeLibrary(state);refreshLibrary();libraryNotice(state.enabled?'История включена на этом устройстве.':'История выключена и очищена.')}
   catch{libraryNotice('Не удалось изменить настройку.')}
  });
  clearHistory.addEventListener('click',()=>{
   try{const state=readLibrary();state.history=[];writeLibrary(state);refreshLibrary();libraryNotice('История очищена.')}
   catch{libraryNotice('Не удалось очистить историю.')}
  });
  saveBookmark.addEventListener('click',()=>addBookmark(query.value));
  window.addEventListener('storage',e=>{if(e.key===SEYVEO_LIBRARY_KEY||e.key===null)refreshLibrary()});
 }

 function syncArchive(){
  if(!archiveToggle)return;
  archiveToggle.setAttribute('aria-pressed',String(archiveMode));
  archiveToggle.textContent=archiveMode?'Архив: вкл.':'Архив: выкл.';
 }
 archiveToggle?.addEventListener('click',()=>{
  if(button.disabled||aiRequest||archiveToggle.hidden)return;
  archiveMode=!archiveMode;syncArchive();hideSuggestions();syncPrivacy();render([]);
  status.textContent=archiveMode?'Архив: каталог адресов и сохранённые статьи.':'Введите поисковый запрос.';
  if(archiveMode){aiPanel.hidden=true;aiAnswer.textContent='';aiSources.replaceChildren()}
  else{capabilityDirty=true;capabilities()}
 });
 homeButton?.addEventListener('click',()=>{
  if(button.disabled||aiRequest)return;
  hideSuggestions();query.value='';render([]);setSearchLayout(false);
  aiAnswer.textContent='';aiSources.replaceChildren();
  status.textContent=archiveMode?'Архив: каталог адресов и сохранённые статьи.':'Поиск по собственной базе SEYVEO. Предварительная версия.';
  window.scrollTo(0,0);query.focus();
 });
 form.addEventListener('submit',async e=>{
  e.preventDefault();hideSuggestions();if(button.disabled)return;
  const action=seyveoClassifyAddress(query.value,archiveMode);
  if(action.kind==='invalid')return;
  if(action.kind==='blocked'){
   status.textContent='Адрес не поддерживается. Используйте обычный HTTPS-адрес или поисковый запрос.';
   return;
  }
  if(action.kind==='address'){
   // No privileged API, proxy or iframe. Browser handles external navigation.
   const link=document.createElement('a');
   link.href=action.href;link.target='_blank';link.rel='noopener noreferrer';
   link.textContent=action.host;
   status.replaceChildren(document.createTextNode('Открыть сайт в новой вкладке: '),link);
   link.click();
   remember({kind:'site',value:new URL(action.href).origin});
   return;
  }
  const q=action.query;
  const wasSearching=shell?.classList.contains('is-searching');
  setSearchLayout(true);
  if(!wasSearching)window.scrollTo(0,0);
  button.disabled=true;if(homeButton)homeButton.disabled=true;status.textContent='Поиск…'+(results.childElementCount?' Пока показаны предыдущие результаты.':'');
  let timedOut=false;
  const controller=new AbortController(),timer=setTimeout(()=>{timedOut=true;controller.abort()},8000);
  searchRequest=controller;
  try{
   const response=await fetch(archiveMode?'/api/seyveo-archive-search':'/api/seyveo-web-index-search',{method:'POST',headers:{'content-type':'application/json'},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal,body:JSON.stringify({message:q})});
   let data=null;
   try{data=await response.json()}catch(error){if(controller.signal.aborted)throw error}
   if(searchRequest!==controller)return;
   if(controller.signal.aborted){if(timedOut)showSearchFailure('timeout');return}
   if(data?.status==='ok'&&response.ok&&Array.isArray(data.results)){
    remember({kind:'search',value:q,archive:archiveMode});
    const count=render(data.results,archiveMode),corrected=data.results.find(row=>typeof row?.corrected_query==='string')?.corrected_query?.slice(0,400);status.textContent=count?(corrected?'Показаны результаты для «'+corrected+'» · ':'')+'Результатов: '+count+(archiveMode?' · локальный архив':' · локальный индекс'):messages.empty;
   }else if(response.ok&&data?.status==='empty'){remember({kind:'search',value:q,archive:archiveMode});render([]);status.textContent=messages.empty}
   else showSearchFailure(searchFailure(response.status,data?.status));
  }catch{if(searchRequest===controller&&(!controller.signal.aborted||timedOut))showSearchFailure(searchFailure(0,null,{timedOut,offline:!localSuggestions&&navigator.onLine===false}))}
  finally{clearTimeout(timer);if(searchRequest===controller){searchRequest=null;button.disabled=false;if(homeButton)homeButton.disabled=false}}
 });
 const aiPanel=document.querySelector('#free-ai'),aiButton=document.querySelector('#ask-ai'),aiBudget=document.querySelector('#ai-budget'),aiAnswer=document.querySelector('#ai-answer'),aiSources=document.querySelector('#ai-sources');
 let budgetKnown=false,budgetRemaining=0;
 function syncAiButton(){aiButton.disabled=!!aiRequest||!budgetKnown||budgetRemaining<=0}
 function updateBudget(budget){
  if(!budget||!Number.isInteger(budget.remaining)||!Number.isInteger(budget.limit)||budget.remaining<0||budget.remaining>budget.limit)return;
  budgetKnown=true;budgetRemaining=budget.remaining;
  aiBudget.textContent='Осталось сегодня: '+budget.remaining+' из '+budget.limit;
  syncAiButton();
 }
 syncAiButton();
 // AbortSignal.timeout is not available in older Safari; keep a bounded fallback.
 function deadline(ms){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);
  return {controller,signal:controller.signal,dispose:()=>clearTimeout(timer)};
 }
 async function capabilities(){
  if(document.hidden||aiRequest){capabilityDirty=true;return}
  if(capabilityRequest)return;
  capabilityDirty=false;
  const limit=deadline(3000);capabilityRequest=limit.controller;
  try{
   const response=await fetch('/api/free-capabilities',{credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:limit.signal});
   if(!response.ok)return;
   const data=await response.json();
   if(limit.signal.aborted||document.hidden||capabilityRequest!==limit.controller)return;
   if(archiveToggle){archiveToggle.hidden=!(localSuggestions&&data.archive===true);if(archiveToggle.hidden&&archiveMode&&!searchRequest){archiveMode=false;render([]);status.textContent='Архивный режим недоступен.'}syncArchive()}
   canSuggest=localSuggestions&&data.suggestions===true;
   if(!canSuggest){suggestionsOptIn=false;hideSuggestions()}syncPrivacy();
   if(!archiveMode&&data.ai===true&&data.budget){aiPanel.hidden=false;updateBudget(data.budget)}
   else{aiPanel.hidden=true;budgetKnown=false;syncAiButton()}
  }catch{}finally{limit.dispose();if(capabilityRequest===limit.controller)capabilityRequest=null}
 }
 aiButton.addEventListener('click',async()=>{
  const q=query.value.trim();
  if(archiveMode||!q||aiButton.disabled||aiRequest||!budgetKnown||budgetRemaining<=0)return;
  hideSuggestions();pauseCapabilities();
  const limit=deadline(120000);aiRequest=limit.controller;
  budgetKnown=false;syncAiButton();aiAnswer.textContent='Сэйви изучает материалы…';aiSources.replaceChildren();
  try{
   const response=await fetch('/api/seyveo-web-index-answer',{method:'POST',headers:{'content-type':'application/json'},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:limit.signal,body:JSON.stringify({message:q})});
   const data=await response.json();
   if(aiRequest!==limit.controller)return;
   if(limit.signal.aborted){aiAnswer.textContent='Время ожидания истекло. Проверьте доступный лимит.';return}
   aiAnswer.textContent=data.status==='limit'?'Лимит ИИ исчерпан. Обычный поиск доступен.':String(data.text||messages[data.status]||messages.unavailable).slice(0,16000);
   for(const source of (Array.isArray(data.sources)?data.sources:[]).slice(0,3)){
    let url;try{url=new URL(source.url)}catch{continue}
    if(url.protocol!=='https:'||url.username||url.password)continue;
    const link=document.createElement('a');link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';
    link.textContent='['+source.id+'] '+String(source.title||url.hostname).slice(0,160);
    aiSources.append(link);
   }
   updateBudget(data.budget);
  }catch{if(aiRequest===limit.controller)aiAnswer.textContent='Интеллект сейчас недоступен. Обычный поиск работает.'}
  finally{limit.dispose();if(aiRequest===limit.controller){aiRequest=null;syncAiButton();await capabilities()}}
 });
 window.addEventListener('online',()=>{suggestionBackoffUntil=0;capabilityDirty=true;capabilities()});
 window.addEventListener('pageshow',e=>{if(e.persisted){capabilityDirty=true;capabilities()}});
 capabilities();
})();
