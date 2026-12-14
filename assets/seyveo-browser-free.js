(()=>{
 'use strict';
 const form=document.querySelector('#search'),query=document.querySelector('#query'),status=document.querySelector('#status'),results=document.querySelector('#results'),button=form.querySelector('button');
 const messages={unconfigured:'Поисковая база ещё не подключена.',unavailable:'Поиск сейчас недоступен.',busy:'Поиск занят. Попробуйте ещё раз.',empty:'По вашему запросу ничего не найдено.'};
 function render(rows){
  const fragment=document.createDocumentFragment();
  for(const row of rows.slice(0,20)){
   if(!row||typeof row.url!=='string'||row.url.length>8192)continue;
   let url;try{url=new URL(row.url)}catch{continue}
   if(url.protocol!=='https:'||url.username||url.password)continue;
   const article=document.createElement('article'),link=document.createElement('a'),meta=document.createElement('small'),excerpt=document.createElement('p');
   link.href=url.href;link.target='_blank';link.rel='noopener noreferrer';
   link.textContent=String(row.label||url.hostname).slice(0,300);
   meta.textContent=url.hostname+(row.archive?' · Архивная копия':'')+(row.partial?' · Частичное совпадение':'');
   excerpt.textContent=String(row.snippet||'').slice(0,600);
   article.append(link,meta,excerpt);fragment.append(article);
  }
  results.replaceChildren(fragment);results.hidden=!results.childElementCount;
  return results.childElementCount;
 }
 form.addEventListener('submit',async e=>{
  e.preventDefault();const q=query.value.trim();if(!q||button.disabled)return;
  button.disabled=true;results.replaceChildren();results.hidden=true;status.textContent='Поиск…';
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  try{
   const response=await fetch('/api/seyveo-web-index-search',{method:'POST',headers:{'content-type':'application/json'},credentials:'omit',cache:'no-store',signal:controller.signal,body:JSON.stringify({message:q})});
   const data=await response.json();
   if(data.status==='ok'&&response.ok&&Array.isArray(data.results)){
    const count=render(data.results);status.textContent=count?'Результатов: '+count+' · локальный индекс':messages.empty;
   }else status.textContent=messages[data.status]||messages.unavailable;
  }catch{status.textContent='Поисковый сервер недоступен. Это предварительная версия.'}
  finally{clearTimeout(timer);button.disabled=false}
 });
})();
