(()=>{
 'use strict';
 const $=id=>document.getElementById(id),month=$('month'),notice=$('notice');
 const statuses={draft:'Черновик',submitted:'На проверке',changes_requested:'Нужны изменения',approved:'Одобрено',catalogued:'Передано в каталог',published:'Опубликовано',partially_published:'Часть опубликована',rights_blocked:'Доступ ограничен',withdrawn:'Снято'};
 let token='',tab='releases',data=null,busy=false;
 month.value=new Date().toISOString().slice(0,7);
 function message(value,error=false){notice.textContent=value;notice.classList.toggle('error',error)}
 function el(tag,text='',cls=''){const node=document.createElement(tag);if(text)node.textContent=text;if(cls)node.className=cls;return node}
 function input(type,name,placeholder=''){const node=el('input');node.type=type;node.name=name;node.placeholder=placeholder;return node}
 function field(label,control){const node=el('label',label);node.append(control);return node}
 function button(text,primary=true){const node=el('button',text,primary?'primary':'quiet');node.type='submit';return node}
 async function api(path,method='GET',body=null,mime='application/json'){
  const headers={Authorization:'Bearer '+token};if(body!==null)headers['Content-Type']=mime;
  const response=await fetch(path,{method,headers,cache:'no-store',body:body===null?undefined:mime==='application/json'?JSON.stringify(body):body});
  const result=await response.json();if(!response.ok)throw Error(result.error||'Ошибка запроса');return result;
 }
 async function run(action,success){
  if(busy)return;busy=true;message('Сохраняем…');
  try{await action();await refresh();message(success||'Готово')}
  catch(e){message(e.message||'Ошибка',true)}
  finally{busy=false}
 }
 function choose(t){
  tab=t;for(const section of ['releases','stats','rights','earnings'])$(section).hidden=section!==tab;
  for(const b of $('tabs').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.tab===tab));
 }
 $('tabs').addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');if(b)choose(b.dataset.tab)});
 $('new-release').addEventListener('click',()=>{$('release-form').hidden=false;$('release-form').querySelector('input').focus()});
 $('cancel-release').addEventListener('click',()=>{$('release-form').hidden=true;$('release-form').reset()});
 $('release-form').addEventListener('submit',e=>{e.preventDefault();const f=e.currentTarget,fields=new FormData(f);
  run(async()=>{await api('/api/releases','POST',{title:fields.get('title'),displayArtist:fields.get('displayArtist')});f.reset();f.hidden=true},'Черновик создан');
 });
 $('login-form').addEventListener('submit',async e=>{e.preventDefault();token=$('token').value.trim();try{await refresh();$('token').value='';$('login').hidden=true;$('studio').hidden=false;message('Тестовый кабинет открыт')}catch(err){token='';message(err.message,true)}});
 month.addEventListener('change',()=>{if(token)refresh().catch(e=>message(e.message,true))});
 async function refresh(){data=await api('/api/dashboard?month='+encodeURIComponent(month.value));render()}
 function editable(r){return ['draft','changes_requested'].includes(r.status)}
 function uploadForm(label,accept,onUpload){
  const form=el('form'),file=input('file','file');file.accept=accept;file.required=true;file.setAttribute('aria-label',label==='Загрузить WAV'?'Аудиофайл WAV':'Документ PDF');
  const submit=button(label,false);form.append(file,submit);
  form.addEventListener('submit',e=>{e.preventDefault();const f=file.files[0];if(f)run(()=>onUpload(f),label==='Загрузить WAV'?'Запись загружена в закрытое хранилище':'Документ прикреплён для проверки')});return form;
 }
 function render(){
  $('artist-name').textContent=data.artist.displayName;
  const list=$('release-list');list.replaceChildren();
  if(!data.releases.length)list.append(el('p','Пока нет релизов. Создай первый черновик.','empty'));
  for(const r of data.releases){
   const base='/api/releases/'+r.id,card=el('article','','panel'),head=el('div','','release-head'),copy=el('div');
   copy.append(el('h3',r.title),el('small',r.displayArtist+' · '+r.tracks.length+' трек(ов)','muted'));head.append(copy,el('span',statuses[r.status]||r.status,'status'));card.append(head);
   if(r.notes)card.append(el('p','Комментарий модератора: '+r.notes,'muted'));
   for(const t of r.tracks){
    const row=el('div','','track-line');row.append(el('strong',t.title),el('small',t.uploaded?'WAV · '+Math.round(t.durationMs/1000)+' сек':'Нет аудио','muted'));
    if(editable(r))row.append(uploadForm('Загрузить WAV','.wav,audio/wav',file=>api(base+'/tracks/'+t.id+'/audio','PUT',file,'audio/wav')));card.append(row);
   }
   if(editable(r)){
    const form=el('form','','add-track'),name=input('text','title','Название песни'),isrc=input('text','isrc','ISRC, если есть');name.required=true;name.maxLength=160;isrc.maxLength=20;
    form.append(field('Новый трек',name),field('ISRC',isrc),button('＋ Добавить',false));form.addEventListener('submit',e=>{e.preventDefault();run(()=>api(base+'/tracks','POST',{title:name.value,isrc:isrc.value}),'Трек добавлен')});card.append(form);
    const evidence=uploadForm('Прикрепить PDF','.pdf,application/pdf',file=>api(base+'/evidence','PUT',file,'application/pdf'));evidence.className='evidence-form';card.append(el('p',r.evidenceAttached?'Документ о правах прикреплён':'Прикрепи документ, подтверждающий права на записи и произведения.','muted'),evidence);
    const submit=el('form'),check=input('checkbox','declare'),confirmation=el('label','','check');check.required=true;confirmation.append(check,el('span','Подтверждаю, что имею разрешение передать музыку на рассмотрение. Понимаю, что публикация требует отдельной проверки.'));submit.append(confirmation,button('Отправить на проверку'));
    submit.querySelector('button').disabled=!r.evidenceAttached||!r.tracks.length||r.tracks.some(t=>!t.uploaded);
    submit.addEventListener('submit',e=>{e.preventDefault();run(()=>api(base+'/submit','POST',{rightsDeclared:check.checked}),'Релиз передан на проверку')});card.append(submit);
   }else card.append(el('p',r.status==='submitted'?'Материалы закрыты для редактирования на время проверки.':r.status==='catalogued'?'Черновик каталога создан. Публикация ещё требует проверки лицензий.':r.status==='published'?'Релиз доступен в разрешённых странах.':r.status==='partially_published'?'Часть треков доступна в разрешённых странах.':r.status==='rights_blocked'?'Прослушивание закрыто: действующие права отсутствуют.':r.status==='withdrawn'?'Релиз снят с публикации.':'Релиз прошёл проверку.','muted'));
   list.append(card);
  }
  $('minutes').textContent=(data.usage.reduce((a,x)=>a+x.observedMs,0)/60000).toLocaleString('ru-RU',{maximumFractionDigits:1})+' мин';
  $('sessions').textContent=data.usage.reduce((a,x)=>a+x.sessions,0).toLocaleString('ru-RU');
  const rights=$('rights-list');rights.replaceChildren();
  if(!data.releases.length)rights.append(el('p','Договоров пока нет.','empty'));
  for(const r of data.releases){const card=el('article','','panel');card.append(el('h3',r.title),el('p',r.evidenceAttached?'Документы прикреплены · '+statuses[r.status]:'Документы ещё не предоставлены','muted'));rights.append(card)}
  const earnings=$('earnings-list');earnings.replaceChildren();
  if(!data.estimatedTotals.length)earnings.append(el('article','Нет рассчитанных вознаграждений за выбранный период.','panel'));
  for(const total of data.estimatedTotals){
   const micros=BigInt(total.amountMicros),amount=(micros/1000000n).toString()+'.'+(micros%1000000n).toString().padStart(6,'0').replace(/0+$/,'').padEnd(2,'0');
   const card=el('article','','panel');card.append(el('small',total.currency),el('h2',amount+' '+total.currency));earnings.append(card);
  }
  if(data.royalties.some(r=>r.estimatedOwedMicros===null))earnings.append(el('p','Есть прослушивания, ставка по этим договорам рассчитывается отдельно.','muted'));
 }
 choose('releases');
})();
