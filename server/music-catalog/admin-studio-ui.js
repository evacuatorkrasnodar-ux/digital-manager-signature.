(()=>{
 'use strict';
 const $=id=>document.getElementById(id),month=$('month'),notice=$('notice');
 const statuses={submitted:'На проверке',changes_requested:'На доработке',approved:'Одобрено',catalogued:'Передано в каталог',draft:'Черновик',published:'Опубликовано',withdrawn:'Снято'};
 let token='',busy=false,data=null;
 month.value=new Date().toISOString().slice(0,7);
 function message(text,error=false){notice.textContent=text;notice.classList.toggle('error',error)}
 function el(tag,text='',cls=''){const node=document.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node}
 function input(type,name,placeholder='',value=''){const node=el('input');node.type=type;node.name=name;node.placeholder=placeholder;node.value=value;return node}
 function field(label,control){const node=el('label',label);node.append(control);return node}
 function button(text,primary=true,type='button'){const b=el('button',text,primary?'primary':'quiet');b.type=type;return b}
 function check(label){const box=input('checkbox','verified');box.required=true;const row=el('label','','check');row.append(box,el('span',label));return {row,box}}
 function status(value){return el('span',statuses[value]||value,'status')}
 function line(text){return el('p',text,'record-summary')}
 const dateText=n=>new Date(n).toISOString().slice(0,10);
 const money=micros=>{const n=BigInt(micros);return (n/1000000n).toString()+'.'+(n%1000000n).toString().padStart(6,'0').replace(/0+$/,'').padEnd(2,'0')};
 function rateMicros(value){const s=value.trim().replace(',','.');if(!/^\d+(?:\.\d{1,6})?$/.test(s))throw Error('Ставка: не более шести знаков после запятой');const [whole,fraction='']=s.split('.');const n=BigInt(whole)*1000000n+BigInt(fraction.padEnd(6,'0'));if(n>BigInt(Number.MAX_SAFE_INTEGER))throw Error('Ставка слишком большая');return Number(n)}
 async function request(path,method='GET',body=null){
  const headers={Authorization:'Bearer '+token};if(body!==null)headers['Content-Type']='application/json';
  const r=await fetch(path,{method,headers,cache:'no-store',body:body===null?undefined:JSON.stringify(body)});
  if(!r.ok){const v=await r.json();throw Error(v.error||'Ошибка запроса')};return r;
 }
 async function api(path,method='GET',body=null){return (await request(path,method,body)).json()}
 async function refresh(){data=await api('/api/admin/dashboard?month='+encodeURIComponent(month.value));render()}
 async function run(action,success){
  if(busy)return;busy=true;message('Выполняем…');try{await action();await refresh();message(success)}
  catch(e){message(e.message||'Ошибка операции',true)}finally{busy=false}
 }
 function choose(t){
  for(const name of ['review','catalog','rights','reports'])$(name).hidden=name!==t;
  for(const b of $('tabs').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.tab===t));
 }
 $('tabs').addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');if(b)choose(b.dataset.tab)});
 $('login-form').addEventListener('submit',async e=>{e.preventDefault();token=$('token').value.trim();try{await refresh();$('token').value='';$('login').hidden=true;$('studio').hidden=false;message('Кабинет владельца открыт')}catch(err){token='';message(err.message,true)}});
 month.addEventListener('change',()=>{if(token)refresh().catch(e=>message(e.message,true))});
 $('refresh').addEventListener('click',()=>refresh().then(()=>message('Список обновлён')).catch(e=>message(e.message,true)));
 function contractFields(label,right,reference){
  const group=el('fieldset','','contract');group.append(el('legend',label));
  const payee=input('text',right+'-payee','demo-payee','demo-payee');payee.required=true;
  const seconds=input('number',right+'-threshold','Например, 30');seconds.min='0.001';seconds.step='0.001';seconds.required=true;
  const rate=input('text',right+'-rate','Без ставки — только учёт');rate.inputMode='decimal';
  const currency=input('text',right+'-currency','AMD');currency.maxLength=3;
  const grid=el('div','','field-grid');grid.append(field('Правообладатель (ID)',payee),field('Порог учёта, сек',seconds),field('Ставка за поток (необязательно)',rate),field('Валюта (если есть ставка)',currency));
  group.append(line('Договор: '+reference),grid);
  return {group,read:()=>{
   const micros=rate.value.trim()?rateMicros(rate.value):null,minListenMs=Math.round(Number(seconds.value)*1000);
   if(!Number.isSafeInteger(minListenMs)||minListenMs<1)throw Error('Укажите порог из договора');
   return {right,agreementRef:reference,payeeRef:payee.value.trim(),royalty:micros===null?{model:'usage-only',minListenMs}:{model:'per-qualified-stream',minListenMs,rateMicros:micros,currency:currency.value.trim().toUpperCase()}};
  }};
 }
 function releaseCard(r){
  const card=el('article','','panel'),head=el('div','','release-head'),copy=el('div','','row-title');
  copy.append(el('h3',r.title),line(r.displayArtist+' · '+r.tracks.length+' трек(ов)'));head.append(copy,status(r.status));card.append(head);
  for(const track of r.tracks)card.append(line(track.title+' · '+(track.uploaded?'WAV '+Math.round(track.durationMs/1000)+' сек':'нет аудио')));
  if(r.notes)card.append(line('Комментарий: '+r.notes));
  const base='/api/admin/releases/'+r.id;
  if(r.evidenceAttached){
   const evidence=button('Скачать тестовый PDF',false);evidence.addEventListener('click',async()=>{
    try{const response=await request(base+'/evidence'),url=URL.createObjectURL(await response.blob()),a=el('a');a.href=url;a.download='demo-rights-document.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);message('Документ получен. Не открывай непроверенные реальные PDF.')}
    catch(e){message(e.message,true)}
   });card.append(line('Документ прикреплён · '+(r.evidenceBytes||0)+' байт'),evidence);
  }
  if(r.status==='submitted'){
   if(data.sampleId===r.id){
    const sample=button('Проверить и опубликовать тестовый образец');
    sample.addEventListener('click',()=>run(()=>api('/api/admin/publish-sample','POST',{}),'Синтетический трек опубликован в локальном тестовом каталоге'));
    card.append(line('Синтетическая запись SEYVEO, без реальных договоров. Разрешена только для теста AM.'),sample);
   }
   const actions=el('div','','review-actions'),changes=el('form'),notes=el('textarea');notes.required=true;notes.maxLength=1000;notes.placeholder='Что нужно исправить?';changes.append(field('Комментарий артисту',notes),button('Вернуть на доработку',false,'submit'));
   changes.addEventListener('submit',e=>{e.preventDefault();run(()=>api(base+'/changes','POST',{notes:notes.value}),'Релиз возвращён на доработку')});actions.append(changes);
   const form=el('form'),master=input('text','master','test-master-agreement'),composition=input('text','composition','test-composition-agreement');master.required=composition.required=true;
   const grid=el('div','','field-grid');grid.append(field('Договор на запись (ID)',master),field('Договор на произведение (ID)',composition));
   const confirmation=check('Проверил тестовые документы на запись и произведение. Это не настоящее заключение о правах.');
   form.append(grid,confirmation.row,button('Подтвердить проверку',true,'submit'));
   form.addEventListener('submit',e=>{e.preventDefault();run(()=>api(base+'/approve','POST',{masterAgreement:master.value.trim(),compositionAgreement:composition.value.trim(),evidenceReviewed:confirmation.box.checked}),'Релиз проверен. Теперь внеси условия лицензий.')});actions.append(form);card.append(actions);
  }
  if(r.status==='approved'){
   const actions=el('div','','review-actions'),form=el('form'),grid=el('div','','field-grid');
   const countries=input('text','countries','AM, RU','AM'),plan=input('text','plan','subscription','subscription'),start=input('date','start'),end=input('date','end');countries.required=plan.required=start.required=end.required=true;
   start.value=new Date().toISOString().slice(0,10);grid.append(field('Страны (через запятую)',countries),field('Тариф',plan),field('Начало действия (UTC)',start),field('Окончание, не включая дату',end));form.append(grid);
   const refs=r.agreementRefs||[],master=contractFields('Права на запись','master',refs[0]||''),composition=contractFields('Права на произведение','composition',refs[1]||refs[0]||'');
   const confirmation=check('В тесте подтверждены обе лицензии на все треки и указанные страны.');
   form.append(master.group,composition.group,confirmation.row,button('Передать в каталог',true,'submit'));
   form.addEventListener('submit',e=>{e.preventDefault();try{
    const body={countries:countries.value.split(',').map(x=>x.trim().toUpperCase()).filter(Boolean),plans:[plan.value.trim()],startMs:Date.parse(start.value+'T00:00:00Z'),endMs:Date.parse(end.value+'T00:00:00Z'),contracts:[master.read(),composition.read()],fullScopeVerified:confirmation.box.checked};
    run(()=>api(base+'/import','POST',body),'Релиз добавлен в каталог как черновик')
   }catch(err){message(err.message,true)}});actions.append(form);card.append(actions);
  }
  if(r.status==='catalogued')card.append(line('Передан в каталог. Доступ слушателям управляется отдельно во вкладке «Каталог».'));
  return card;
 }
 function render(){
  $('submitted-count').textContent=data.counts.submitted;$('approved-count').textContent=data.counts.approved;$('published-count').textContent=data.counts.available;
  const review=$('review-list');review.replaceChildren();if(!data.releases.length)review.append(el('p','Новых релизов пока нет. Отправь тестовый релиз через кабинет артиста и нажми «Обновить».','empty'));
  for(const r of data.releases)review.append(releaseCard(r));
  const list=$('catalog-list');list.replaceChildren();if(!data.tracks.length)list.append(el('p','После проверки договоров здесь появятся черновики треков.','empty'));
  const rights=$('rights-list');rights.replaceChildren();if(!data.tracks.length)rights.append(el('p','Лицензий пока нет.','empty'));
  for(const t of data.tracks){
   const card=el('article','','panel'),head=el('div','','release-head');head.append(el('h3',t.title,'row-title'),status(t.status));card.append(head,line(t.artists.join(', ')+' · '+Math.round(t.durationMs/1000)+' сек'));
   card.append(line(t.markets.length?'Разрешено: '+t.markets.map(m=>m.country+' / '+m.plan).join(' · '):'Действующих прав на стриминг нет'));
   const actions=el('div','','record-actions');
   if(t.status==='draft'){const publish=button('Опубликовать');publish.disabled=!t.canPublish;publish.addEventListener('click',()=>run(()=>api('/api/admin/tracks/'+t.id+'/publish','POST',{}),'Тестовый трек опубликован в локальном каталоге'));actions.append(publish)}
   if(t.status==='published'){const stop=button('Снять с публикации',false);stop.classList.add('danger');stop.addEventListener('click',()=>{if(confirm('Снять тестовый трек с публикации? В этом прототипе обратного действия нет.'))run(()=>api('/api/admin/tracks/'+t.id+'/withdraw','POST',{}),'Трек снят с публикации')});actions.append(stop)}
   card.append(actions);list.append(card);
   for(const g of t.grants){
    const grantCard=el('article','','panel'),title=el('div','','release-head');title.append(el('h3',t.title+' · '+(g.right==='master'?'Запись':g.right==='composition'?'Произведение':'Обложка'),'row-title'),el('span',g.revokedAt!==null?'Отозвана':'Учтена','status'));grantCard.append(title,line(g.agreementRef+' · '+g.countries.join(', ')),line(dateText(g.startMs)+' — '+dateText(g.endMs)+' (не включая)'),line(g.payeeRef+' · '+(g.royalty.currency?money(g.royalty.rateMicros)+' '+g.royalty.currency+' / поток':'учёт без ставки')));
    if(g.revokedAt===null){const stop=button('Отозвать лицензию',false);stop.classList.add('danger');stop.addEventListener('click',()=>{if(confirm('Отозвать тестовую лицензию? Доступ к музыке может быть закрыт.'))run(()=>api('/api/admin/grants/'+g.id+'/revoke','POST',{}),'Лицензия отозвана')});grantCard.append(stop)}rights.append(grantCard);
   }
  }
  $('minutes').textContent=(data.report.usage.reduce((a,x)=>a+x.observedMs,0)/60000).toLocaleString('ru-RU',{maximumFractionDigits:1})+' мин';
  $('sessions').textContent=data.report.usage.reduce((a,x)=>a+x.sessions,0).toLocaleString('ru-RU');
  const reports=$('report-list');reports.replaceChildren();if(!data.report.royalties.length)reports.append(el('p','Нет квалифицированных воспроизведений за период.','empty'));
  for(const row of data.report.royalties){const card=el('article','','panel');card.append(el('h3',row.payeeRef),line((data.tracks.find(t=>t.id===row.trackId)?.title||row.trackId)+' · '+row.country+' · '+row.right),line(row.qualifiedStreams+' поток(ов)'),line(row.estimatedOwedMicros===null?'Ставка рассчитывается отдельно':money(row.estimatedOwedMicros)+' '+row.currency));reports.append(card)}
 }
 choose('review');
})();
