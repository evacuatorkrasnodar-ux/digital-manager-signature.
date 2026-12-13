/* Shared name only; no localStorage writes. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
async function request(body){
 const r=await fetch('/api/seyveo-shared-profile',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
 const data=await r.json();if(!r.ok)throw Error(data.error||'Профиль недоступен.');return data.profile;
}
const form=$('profileForm');
if(form){
 let revision=null,ready=false;
 const input=$('name'),save=$('save'),status=$('status');
 async function load(){
  ready=false;save.disabled=true;
  try{
   const p=await request({action:'read'});revision=p?.revision??null;
   let local='';try{local=JSON.parse(localStorage.getItem('seyveo-first-acquaintance-v1')||'null')?.name||''}catch{}
   input.value=p?.name||String(local).slice(0,32);ready=true;save.disabled=false;
   status.textContent=p?'Общий профиль уже действует.':'Выбери одно имя и сохрани.';
  }catch(e){status.textContent=e.message||'Нет связи с сервером.'}
 }
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(!ready||save.disabled)return;
  save.disabled=true;
  try{const p=await request({action:'save',name:input.value,revision});revision=p.revision;input.value=p.name;status.textContent='Сохранено. Сэйви будет обращаться к тебе: '+p.name+'. Вернись на главную.'}
  catch(e){status.textContent=e.message||'Не удалось сохранить.'}
  finally{save.disabled=false}
 });
 void load();return;
}
// Only the private server loads this script. Keep greeting fresh on resume.
let busy=false;
async function refresh(){
 if(busy||document.hidden)return;busy=true;
 try{
  const p=await request({action:'read'});
  const name=p?.name??null;
  if(window.SEYVEO_SHARED_OWNER_NAME!==name){
   window.SEYVEO_SHARED_OWNER_NAME=name;
   window.dispatchEvent(new Event('seyveo:profile-changed'));
  }
 }catch{}finally{busy=false}
}
window.addEventListener('focus',refresh);
document.addEventListener('visibilitychange',refresh);
void refresh();
})();