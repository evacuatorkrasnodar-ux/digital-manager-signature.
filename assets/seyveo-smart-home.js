/* SEYVEO Smart Home demo. Virtual controls ONLY. No device connections. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const home=$('seyveoSmartHomeHome'),world=$('seyveoSmartHomeWorld'),
 standalone=$('seyveoSmartHomeStandalone'),standaloneDialog=$('seyveoSmartHomeDialog');
if(!home||!world||!standalone||!standaloneDialog)return;
// The workspace skin defines layered important declarations. Override only this
// destination's approved dark emerald canvas, keeping global theme untouched.
for(const [name,value] of Object.entries({'background':'var(--svh-bg)','background-image':'none','color':'var(--svh-ink)','padding':'0','display':'flex','flex-direction':'column','overflow':'hidden','--bg':'var(--svh-bg)','--wash30':'var(--svh-bg)','--text':'var(--svh-ink)','--text30':'var(--svh-ink)','--sv-chrome-ink':'var(--svh-ink)','--sv-chrome-icon':'var(--svh-ink)','--sv-chrome-stroke':'var(--svh-ink)','--sv-chrome-face':'var(--svh-bg)','--sv-chrome-icon-relief':'none','--sv-chrome-title-relief':'none'}))standaloneDialog.style.setProperty(name,value,'important');
// Flex is active only when open: never override the dialog's native hidden state.
standaloneDialog.style.removeProperty('display');
const heading=$('seyveoSmartHomeDialogTitle');
const settingsButton=document.createElement('button');settingsButton.type='button';settingsButton.id='svhSettingsButton';settingsButton.setAttribute('aria-label','Настройки умного дома'); standaloneDialog.insertBefore(settingsButton,standalone);
for(const [name,value] of Object.entries({'position':'relative','inset':'auto','width':'100%','margin':'0','padding':'0','flex':'0 0 calc(60px + env(safe-area-inset-top,0px))','box-sizing':'border-box','display':'block','text-align':'center','color':'var(--svh-ink)','background':'transparent','text-shadow':'none'}))heading?.style.setProperty(name,value,'important');

const KEY='seyveo-smart-home-demo-v1';
const initial={living:false,kitchen:false,bedroom:false,outlet:false,temp:22,provider:'alice'};
const providers={alice:'Алиса · Яндекс',marusya:'Маруся · VK',salut:'Салют · Сбер',apple:'Apple Home',google:'Google Home',alexa:'Amazon Alexa',smartthings:'SmartThings'};
const has=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
function restore(){try{
 const s=JSON.parse(localStorage.getItem(KEY)||'null');
 if(!s||typeof s!=='object')return {...initial};
 return {living:s.living===true,kitchen:s.kitchen===true,bedroom:s.bedroom===true,outlet:s.outlet===true,
 temp:Number.isFinite(s.temp)?Math.max(16,Math.min(30,Math.round(s.temp))):22,
 provider:has(providers,s.provider)?s.provider:'alice'};
}catch{return {...initial}}}
let state=restore(),message='Виртуальный пульт готов.';
const selectedRoom={home:null,world:null,standalone:null};
let settingsOpen=false;
function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch{message='Демо работает, но не сохраняется на устройстве.'}}
const rooms={living:{name:'Гостиная',label:'Свет в гостиной',bounds:[0,115,125,240],center:[62,218],crop:'18 87 240 180'},kitchen:{name:'Кухня',label:'Свет на кухне',bounds:[125,115,220,240],center:[174,218],crop:'142 151 245 150'},bedroom:{name:'Спальня',label:'Свет в спальне',bounds:[0,0,220,115],center:[112,91],crop:'143 0 270 177'}};
const icons={living:'<path d="M4 13h16l-3-7H7zm8 0v7m-5 0h10"/>',kitchen:'<path d="M12 2v5M5 15h14l-2-5a5 5 0 0 0-10 0zm5 3a2 2 0 0 0 4 0"/>',bedroom:'<path d="M3 19V9m18 10V9M3 15h18M5 9V5h14v4M3 12c0-2 2-3 4-3h10c2 0 4 1 4 3"/>',moon:'<path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z"/>',plug:'<path d="M8 3v6m8-6v6M5 9h14v3a7 7 0 0 1-7 7v3m-7-10a7 7 0 0 0 7 7"/>',chevron:'<path d="m9 6 6 6-6 6"/>',back:'<path d="m15 6-6 6 6 6"/>',gear:'<path d="M10 3h4l.7 2.8 2.4 1.4 2.8-.8 2 3.5-2 2.1v2.7l2 2.1-2 3.5-2.8-.8-2.4 1.4L14 24h-4l-.7-3.1-2.4-1.4-2.8.8-2-3.5 2-2.1V12l-2-2.1 2-3.5 2.8.8 2.4-1.4Z" transform="translate(1 0) scale(.91)"/><circle cx="12" cy="12" r="3"/>'};
function icon(id){return '<svg class="svh-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+icons[id]+'</svg>'}
// Coordinates follow the user's selected, unmodified apartment illustration.
// This is an SVG viewport crop, not a second screenshot-sized UI.
const houseArt='assets/seyveo-2030/smart-home-reference.webp';
const surfaces={
 living:{shape:'28,181 166,130 219,114 218,178 236,205 272,227 274,306 325,316 260,355 185,400 28,277',label:[153,316],crop:'18 122 313 287'},
 kitchen:{shape:'277,214 421,149 482,184 481,298 356,356 273,395 255,350 319,319 276,298',label:[384,275],crop:'263 149 231 248'},
 bedroom:{shape:'209,109 316,70 425,149 289,210 231,178 219,155',label:[321,150],crop:'201 63 232 158'}
};
const houseOutline='M28 181 L224 116 L208 105 L316 70 L484 182 L484 306 L182 418 L27 281 Z';
const sphereArt='assets/seyveo-2030/sayvi-dock-glossy.png?v=20261225-original-shape-v4-mail-glass-v1';
const spherePositions={living:[205,292],kitchen:[401,280],bedroom:[357,176]};
function plan(prefix,room=null){
 const surface=room&&surfaces[room];
 const clipId='svh-house-'+prefix;
 const art=`<defs><clipPath id="${clipId}"><path d="${houseOutline}"/></clipPath></defs><path class="svh-house-silhouette" d="${houseOutline}"/><image class="svh-house-art" style="--svh-mint-clip:url(#${clipId})" href="${houseArt}" x="0" y="0" width="507" height="1027" preserveAspectRatio="none"/>`;
 let svg=art;
 for(const [id,[x,y]] of Object.entries(spherePositions)){
  if(room&&room!==id)continue;
  svg+=`<g class="svh-interior-sayvi" pointer-events="none" aria-hidden="true"><ellipse cx="${x}" cy="${y+2}" rx="15" ry="3.5" fill="#192b20" opacity=".34"/><image href="${sphereArt}" x="${x-13}" y="${y-25}" width="26" height="26"/></g>`;
 }
 if(!surface){for(const [id,r] of Object.entries(surfaces)){
  svg+=`<g class="svh-map-room" role="button" tabindex="0" data-sh="room" data-id="${id}" aria-label="Открыть комнату ${rooms[id].name}"><title>${rooms[id].name}</title><polygon class="svh-map-hit" points="${r.shape}" fill="transparent"/></g>`;
 }}
 return `<svg class="svh-plan ${room?'svh-plan-room':''}" viewBox="${surface?surface.crop:'0 65 507 359'}" ${room?'aria-hidden="true"':'role="group" aria-label="План дома, выберите комнату"'}>${svg}</svg>`;
}
function switchButton(id,label){return `<button class="svh-switch" type="button" data-sh="toggle" data-id="${id}" aria-label="${label}" aria-pressed="${state[id]}"><span></span></button>`}
function sources(){return `<details class="svh-sources"><summary>${icon('gear')}<span>Экосистемы</span><small>${providers[state.provider]}</small></summary><div class="svh-source-list">${Object.entries(providers).map(([id,name])=>`<button type="button" data-sh="provider" data-id="${id}" aria-pressed="${state.provider===id}">${name}</button>`).join('')}</div><small>Выбор источника демонстрационный. Аккаунты не подключены.</small></details>`}
function wave(prefix){const gradient="svh-wave-gradient-"+prefix;return `<svg class="svh-wave" viewBox="0 0 480 80" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${gradient}"><stop offset="0" stop-color="#347966" stop-opacity="0"/><stop offset=".25" stop-color="#47ba8d"/><stop offset=".55" stop-color="#e7d2a0"/><stop offset=".8" stop-color="#9adac0"/><stop offset="1" stop-color="#347966" stop-opacity="0"/></linearGradient></defs><path class="svh-wave-ribbon" d="M0 37Q83 2 175 45T320 36T480 30Q390 18 320 48T175 54T0 48Z" fill="url(#${gradient})" opacity=".17"/><path class="svh-wave-glow" d="M0 37Q83 2 175 45T320 36T480 30" fill="none" stroke="url(#${gradient})" stroke-width="14" opacity=".23"/><path d="M0 37Q83 2 175 45T320 36T480 30" fill="none" stroke="url(#${gradient})" stroke-width="1.5"/><path d="M0 62Q105 28 175 55T320 45T480 50" fill="none" stroke="url(#${gradient})" stroke-width="1.2" opacity=".66"/></svg>`}
function climate(prefix,compact=false){return `<div class="svh-climate">${compact?'': '<small>Температура дома · демо</small>'}<div class="svh-temperature">${compact?`<button class="svh-climate-open" type="button" data-sh="settings" aria-label="Настроить температуру"><output>${state.temp}°</output></button>`:`<button type="button" data-sh="minus" aria-label="Температура ниже" ${state.temp<=16?'disabled':''}>−</button><output>${state.temp}°</output><button type="button" data-sh="plus" aria-label="Температура выше" ${state.temp>=30?'disabled':''}>+</button>`}</div>${wave(prefix||"shared")}</div>`}
function content(inWorld,isStandalone=false,prefix='svh'){
 const selection=selectedRoom[prefix];const room=rooms[selection];
 const header=isStandalone?'':`<header class="svh-top"><div><small>УМНЫЙ ДОМ · ДЕМО</small><h3>Мой дом</h3></div><button type="button" class="svh-text-action" data-sh="${inWorld?'open':'close'}">${inWorld?'Открыть ›':'Свернуть'}</button></header>`;
 const status=`<p class="svh-message" role="status" aria-live="polite">${message}</p><p class="svh-honest">Демо · команды не отправляются реальным устройствам.</p>`;
 if(isStandalone&&settingsOpen)return '<div class="svh-settings"><h3>Настройки дома</h3>'+climate(prefix)+sources()+'<div class="svh-scenes"><button type="button" data-sh="arrival">Я дома</button></div>'+status+'</div>';
 if(room){const names=Object.keys(rooms),index=names.indexOf(selection);return header+`${isStandalone?'<div class="svh-room-demo">Демо</div>':'<div class="svh-room-nav"><button type="button" data-sh="overview" aria-label="Вернуться к плану дома">'+icon('back')+'<span>План дома</span></button><span>Демо</span></div>'}<h3 class="svh-room-title">${room.name}</h3><div class="svh-room-arrows"><button type="button" data-sh="room" data-id="${names[(index+2)%3]}" aria-label="Предыдущая комната">${icon('back')}</button><span>${index+1} из 3</span><button type="button" data-sh="room" data-id="${names[(index+1)%3]}" aria-label="Следующая комната">${icon('chevron')}</button></div>${plan(prefix,selection)}<div class="svh-rows"><div class="svh-row">${icon(selection)}<span>Свет</span>${switchButton(selection,room.label)}</div>${selection==='living'?`<div class="svh-row">${icon('plug')}<span>Розетка</span>${switchButton('outlet','Розетка')}</div>`:''}</div>${climate(prefix)}${status}`}
 return header+(isStandalone?'':'<p class="svh-subtitle">Выберите комнату на плане</p>')+plan(prefix)+climate(prefix,isStandalone)+`<div class="svh-rows" role="group" aria-label="Комнаты и освещение">${Object.entries(rooms).map(([id,r])=>`<div class="svh-row"><button type="button" class="svh-room-link" data-sh="room" data-id="${id}">${icon(id)}<span>${r.name}</span>${isStandalone?'':icon('chevron')}</button>${switchButton(id,r.label)}</div>`).join('')}</div><div class="svh-scenes"><button type="button" data-sh="sleep">${icon('moon')} Спокойной ночи</button>${isStandalone?'':'<button type="button" data-sh="arrival">Я дома</button>'}</div>${isStandalone?'<p class="svh-honest">Демонстрационный режим</p><p class="svh-message svh-screen-reader" role="status" aria-live="polite">'+message+'</p>':sources()+status}`;
}
function paint(){
 for(const [root,inWorld,isStandalone,prefix] of [[home,false,false,"home"],[world,true,false,"world"],[standalone,true,true,"standalone"]]){
  const expanded=root.querySelector('.svh-sources')?.open;
  if(isStandalone){$('seyveoSmartHomeDialogClose')?.setAttribute('aria-label',settingsOpen?'Закрыть настройки':selectedRoom.standalone?'Вернуться к плану дома':'Вернуться из Умного дома');settingsButton.setAttribute('aria-expanded',String(settingsOpen));root.classList.toggle('svh-overview',!settingsOpen&&!selectedRoom.standalone);root.classList.toggle('svh-settings-mode',settingsOpen);}
  const active=root.contains(document.activeElement)?document.activeElement:null;
  const action=active?.dataset.sh,id=active?.dataset.id;
  root.innerHTML=content(inWorld,isStandalone,prefix);
  if(expanded)root.querySelector('.svh-sources')?.setAttribute('open','');
  if(action){
   const match=[...root.querySelectorAll('[data-sh]')].find(b=>b.dataset.sh===action&&b.dataset.id===id);
   match?.focus({preventScroll:true});
  }
 }
}
settingsButton.innerHTML=icon('gear');
function showSettings(){settingsOpen=!settingsOpen;paint();standalone.scrollTop=0;}
settingsButton.addEventListener('click',showSettings);
function close(){home.hidden=true}
function openStandalone(){
 window.SEYVEO_CLOSE_WORLD_MENU?.();
 if($('calendarSpaceDialog')?.open)$('calendarSpaceDialog').close();
 if($('ask')&&!$('ask').hidden)$('hideInput')?.click();
 paint();
 if(!standaloneDialog.open)standaloneDialog.showModal();
 return true;
}
standaloneDialog.addEventListener('click',event=>{if(event.target.closest('#navControl')){standaloneDialog.close();return;}if(event.target.closest('#seyveoSmartHomeDialogClose')&&(selectedRoom.standalone||settingsOpen)){event.preventDefault();event.stopImmediatePropagation();if(settingsOpen)settingsOpen=false;else selectedRoom.standalone=null;paint();$('seyveoSmartHomeDialogClose')?.focus();standalone.scrollTop=0;}},true);
$('seyveoSmartHomeDialogClose')?.addEventListener('click',()=>standaloneDialog.close());
standaloneDialog.addEventListener('close',()=>{selectedRoom.standalone=null;settingsOpen=false;});
standaloneDialog.addEventListener('click',event=>{if(event.target===standaloneDialog)standaloneDialog.close()});
function open(){
 window.SEYVEO_CLOSE_WORLD_MENU?.();
 if($('calendarSpaceDialog')?.open)$('calendarSpaceDialog').close();
 if($('ask')&&!$('ask').hidden)$('hideInput')?.click();
 if($('homePage')?.hidden)$('navHome')?.click();
 home.hidden=false;paint();return true;
}
function change(action,id){
 if(action==='open'){open();return message}
 if(action==='close'){close();return message}
 if(action==='toggle'&&['living','kitchen','bedroom','outlet'].includes(id)){
  state[id]=!state[id];
  message=(rooms[id]?.label||'Розетка')+
  (state[id]?' включён':' выключен')+' · демо.';
 }else if(action==='plus'||action==='minus'){
  state.temp=Math.min(30,Math.max(16,state.temp+(action==='plus'?1:-1)));
  message='Температура '+state.temp+'° · демо.';
 }else if(action==='arrival'){
  Object.assign(state,{living:true,kitchen:false,bedroom:false,temp:23});
  message='«Я дома» · виртуальный сценарий выполнен.';
 }else if(action==='sleep'){
  Object.assign(state,{living:false,kitchen:false,bedroom:false,outlet:false,temp:20});
  message='«Спокойной ночи» · виртуальный сценарий выполнен.';
 }else if(action==='provider'&&has(providers,id)){
  state.provider=id;message=providers[id]+' выбрана. Настоящего подключения нет.';
 }else return '';
 save();paint();return message;
}
for(const [root,key] of [[home,'home'],[world,'world'],[standalone,'standalone']]){
 function activate(btn){if(!btn)return;const {sh,id}=btn.dataset;if(sh==='settings'&&root===standalone){showSettings();}else if(sh==='room'&&has(rooms,id)){selectedRoom[key]=id;paint();(root.querySelector('.svh-room-nav button')||(root===standalone?$('seyveoSmartHomeDialogClose'):null))?.focus({preventScroll:true});if(root===standalone)standalone.scrollTop=0;}else if(sh==='overview'){selectedRoom[key]=null;paint();root.querySelector('.svh-map-room')?.focus({preventScroll:true});if(root===standalone)standalone.scrollTop=0;}else change(sh,id)}
 root.addEventListener('click',event=>activate(event.target.closest('[data-sh]')));
 root.addEventListener('keydown',event=>{if((event.key==='Enter'||event.key===' ')&&event.target.matches('.svh-map-room')){event.preventDefault();activate(event.target)}});
}
function parse(raw){
 if(typeof raw!=='string'||raw.length>220||/[\n\r;]/.test(raw))return null;
 const s=raw.toLocaleLowerCase('ru-RU').replace(/ё/g,'е').trim()
  .replace(/^(?:сейви|сейва|сэйви|seyveo)[\s,!:.-]*/,'').replace(/[!?.]+$/,'').trim();
 if(/^(?:(?:покажи|открой|включи|открыть)\s+)?(?:мой\s+дом|умный\s+дом|пульт\s+(?:дома|умного\s+дома))$/.test(s))return {a:'open'};
 const voice=s.match(/^(?:переключи(?:сь)?|давай переключимся|перейди)\s+(?:меня\s+)?(?:на\s+)?(алису|марусю|салют)$/);
 if(voice)return {a:'provider',id:voice[1]==='алису'?'alice':voice[1]==='марусю'?'marusya':'salut'};
 if(/^(?:я дома|я приехал|я вернулся|запусти сценарий я дома)$/.test(s))return {a:'arrival'};
 if(/^(?:спокойной ночи|запусти сценарий спокойной ночи)$/.test(s))return {a:'sleep'};
 const light=s.match(/^(включи|выключи)\s+(?:свет|освещение)(?:\s+(?:в|на)\s+(гостиной|спальне|кухне))?$/);
 if(light)return {a:'light',id:light[2]==='спальне'?'bedroom':light[2]==='кухне'?'kitchen':'living',on:light[1]==='включи'};
 const temp=s.match(/^(?:установи|поставь|сделай)\s+температуру\s+(?:в\s+доме\s+)?(?:на\s+)?(\d{2})\s*(?:градусов|градуса|градус|°)?$/);
 if(temp&&+temp[1]>=16&&+temp[1]<=30)return {a:'temperature',temp:+temp[1]};
 return null;
}
function handle(text){
 const p=parse(text);if(!p)return null;
 if(p.a==='light'){state[p.id]=p.on;message=rooms[p.id].name+(p.on?' · свет включён':' · свет выключен')+' в демо.';save();paint()}
 else if(p.a==='temperature'){state.temp=p.temp;message='Климат · '+p.temp+'° в демо.';save();paint()}
 else if(p.a==='open')message='Показываю виртуальный пульт дома.';
 else change(p.a,p.id);
 open();return {message,kind:'smart-home-demo'};
}
window.SEYVEO_SMART_HOME=Object.freeze({open,openStandalone,close,handle,understand:parse,state:()=>({...state})});
window.addEventListener('hashchange',()=>{if($('homePage')?.hidden)close();if(standaloneDialog.open)standaloneDialog.close()});
paint();
})();
