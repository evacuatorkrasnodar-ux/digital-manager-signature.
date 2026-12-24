/* SEYVEO · Home favourites / review badge. Does not move Sayvi or the dock. */
(()=>{'use strict';
const home=document.getElementById('homePage'),stage=document.getElementById('stage');
if(!home||!stage||document.getElementById('svHomeFavorites'))return;
const root=document.documentElement;
const STORAGE='seyveo.home.favorites.v1',USAGE='seyveo.home.favorite-usage.v1';
const privateHome=window.SEYVEO_PRIVATE_HOME===true,sharedCacheKey='seyveo.home.shared-cache.v1',sharedPendingKey='seyveo.home.shared-pending.v1',sharedBackupKey='seyveo.home.before-shared.v1';
/* SEYVEO Atelier: bespoke, gentle ink drawings, made for 24x24 Retina marks.
   A little illustrated detail makes each symbol memorable without adding noise.
   All glyphs are pure vector and share the Notebook's fine graphite stroke. */
const primaryApps=[
 {id:'music',name:'Музыка',selector:'[data-calendar-space="music"]'},
 {id:'documents',name:'Документы',selector:'[data-calendar-space="documents"]'},
 {id:'notebook',name:'Блокнот',action:()=>window.SEYVEO_NOTES_API?.openNotes?.()},
 {id:'wallet',name:'Кошелёк',selector:'[data-calendar-space="wallet"]'},
 {id:'calendar',name:'Календарь',action:()=>{location.hash='#agenda'}},
 {id:'health',name:'Здоровье',selector:'[data-calendar-space="health"]'},
 {id:'browser',name:'Браузер',selector:'[data-calendar-space="browser"]'},
 {id:'mail',name:'Почта',selector:'[data-calendar-space="mail"]'},
 {id:'contacts',name:'Контакты',selector:'[data-calendar-space="contacts"]'},
 {id:'care',name:'Забота',selector:'[data-calendar-space="care"]'},
 {id:'family',name:'Семья',selector:'[data-calendar-space="family"]'},
 {id:'smart-home',name:'Умный дом',selector:'[data-calendar-space="smart-home"]'},
 {id:'management',name:'Управление',action:()=>{location.hash='#manage'}}
];
// Sub-applications are direct shortcuts, not extra default Home slots.
const walletTools=[
 ['card','Карты'],['finances','Финансы'],['currency','Валюты'],['goals','Копилка'],
 ['receipts','Чеки',true],['payments','Платежи',true],['family','Семейный бюджет',true],
 ['debts','Долги',true],['calculator','Расчёты',true],['analytics','Аналитика',true]
].map(([tab,name,planned=false])=>({id:'wallet-'+tab,name,shortName:tab==='family'?'Бюджет':name,planned,action:()=>{
 const api=window.SEYVEO_PAY;if(!api?.open)return false;void api.open(tab);return true;
}}));
const noteTools=[
 ['note-create','Заметка','noteModeText','noteReviewDialog'],
 ['note-scan','Сканировать','noteModeScan','noteScanDialog'],
 ['note-draw','Рисовать','noteModeDraw','notePaperDialog']
].map(([id,name,mode,destination])=>({id,name,action:()=>{
 const api=window.SEYVEO_NOTE_LAUNCH;if(!api?.launch)return false;api.launch(mode);return !!document.getElementById(destination)?.open;
}}));
const taskApp={id:'tasks',name:'Мои дела',shortName:'Дела',action:()=>{
 const api=window.SEYVEO_WORK_SHELL;if(!api?.openPersonalList)return false;api.openPersonalList();return true;
}};
const apps=[...primaryApps,taskApp,...noteTools,...walletTools];
const automaticApps=apps.filter(a=>!a.planned);
const businessApps=[
 {id:'business-pulse',name:'Пульс бизнеса',shortName:'Пульс',hub:'pulse'},
 {id:'business-chats',name:'Чаты команды',shortName:'Чаты',hub:'chats'},
 {id:'business-mail',name:'Рабочая почта',shortName:'Почта',hub:'mail'},
 {id:'business-documents',name:'Документы бизнеса',shortName:'Бизнес-док.',hub:'documents'},
 {id:'business-company',name:'Моя компания',shortName:'Компания',hub:'company'},
 {id:'business-people',name:'Сотрудники и кадры',shortName:'Команда',hub:'people'}
].map(app=>({...app,action:()=>{
  const api=window.SEYVEO_UNIFIED_TASKS;
  if(!api?.openBusiness)return false;
  api.openBusiness('home');
  const row=document.querySelector('[data-business-hub="'+app.hub+'"]');
  if(row)row.click();
  return !!row;
}}));
const allApps=[...apps,...businessApps];
/* Real entitlement in production, subscription preview only in this prototype. */
function businessEnabled(){
 const access=window.SEYVEO_ENTITLEMENTS;
 if(typeof access?.business==='boolean')return access.business;
 if(access?.plan)return ['business','business-start','business-pro','business-max','business-empire','start','pro','max','empire','rise','autonom','enterprise'].includes(String(access.plan).toLowerCase());
 // Demo mode is a preview only, not an entitlement or authorization.
 return ['rise','autonom','large','employee'].includes(window.SEYVEO_PREVIEW?.getMode?.()||document.getElementById('seyveoDemoModeSelect')?.value||'');
}
const byId=Object.fromEntries(allApps.map(a=>[a.id,a]));
const defaultIds=['music','notebook','health','calendar','browser'];
const AUTO_COUNT=3,MAX_COUNT=4,MAX_TOTAL=8;
const ROW_HEIGHT=66,ROW_GAP=10;
const RESERVED_HEIGHT=ROW_HEIGHT*2+ROW_GAP;
function stored(key){try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}}
function save(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}
let preference=stored(STORAGE);
if(!preference||!Array.isArray(preference.items))preference={items:defaultIds.slice(),custom:false,showSmart:true};
if(typeof preference.showSmart!=='boolean')preference.showSmart=true;
if(typeof preference.showLabels!=='boolean')preference.showLabels=true;
if(typeof preference.autoSelect!=='boolean')preference.autoSelect=false;
if(!preference.custom&&preference.items.join(',')==='music,documents,notebook,wallet,calendar')preference.items=defaultIds.slice();
// Only users who never customized the original three shortcuts receive the new defaults.
if(!preference.custom&&preference.items.join(',')==='music,documents,wallet')preference.items=defaultIds.slice();
// Migrate the previous mixed row without losing either category.
const isBusiness=id=>typeof id==='string'&&id.startsWith('business-')&&!!byId[id];
const uniqueIds=(ids,predicate)=>[...new Set(Array.isArray(ids)?ids:[])].filter(predicate);
preference.businessItems=uniqueIds([...(Array.isArray(preference.businessItems)?preference.businessItems:[]),...preference.items],isBusiness).slice(0,MAX_COUNT);
preference.businessAutoSelect=preference.businessAutoSelect===true;
function normalize(ids){
 const unique=uniqueIds(ids,id=>!!byId[id]&&!isBusiness(id));
 const selected=preference.custom||unique.length>=3?unique:[...unique,...defaultIds.filter(id=>!unique.includes(id))];
 return selected.slice(0,MAX_TOTAL-(preference.showSmart?1:0));
}
preference.items=normalize(preference.items);
let usage=stored(USAGE)||{},cardCount=Number(window.SEYVEO_REVIEW_CARDS?.count?.())||0;
if(!privateHome&&!preference.custom){
 const candidates=automaticApps.slice().sort((a,b)=>(usage[b.id]||0)-(usage[a.id]||0));
 if(candidates.filter(a=>(usage[a.id]||0)>0).length>=AUTO_COUNT&&
  candidates[AUTO_COUNT-1]&&((usage[candidates[AUTO_COUNT-1].id]||0)>=3)){
  preference.items=normalize(candidates.slice(0,AUTO_COUNT).map(a=>a.id));
  save(STORAGE,preference);
 }
}
function autoFavorites(smartEnabled=preference.showSmart,businessCount=businessEnabled()?preference.businessItems.length:0){
 const ranked=automaticApps.filter(a=>Number(usage[a.id])>0).sort((a,b)=>(Number(usage[b.id])||0)-(Number(usage[a.id])||0));
 const existing=preference.items.length+(smartEnabled?1:0);
 const target=Math.min(MAX_TOTAL,Math.max(existing,Math.min(MAX_COUNT,MAX_TOTAL-businessCount)));
 return uniqueIds([...ranked.map(a=>a.id),...preference.items,...defaultIds,...automaticApps.map(a=>a.id)],id=>!!byId[id]&&!isBusiness(id)).slice(0,Math.max(0,target-(smartEnabled?1:0)));
}
function autoBusinessFavorites(personalCount=preference.items.length+(preference.showSmart?1:0)){
 const ranked=businessApps.filter(a=>Number(usage[a.id])>0).sort((a,b)=>(Number(usage[b.id])||0)-(Number(usage[a.id])||0));
 return uniqueIds([...ranked.map(a=>a.id),...preference.businessItems,...businessApps.map(a=>a.id)],isBusiness).slice(0,Math.max(0,Math.min(MAX_COUNT,MAX_TOTAL-personalCount)));
}
if(!privateHome&&preference.autoSelect)preference.items=autoFavorites();
if(!privateHome&&businessEnabled()&&preference.businessAutoSelect)preference.businessItems=autoBusinessFavorites();
if(privateHome){preference.autoSelect=false;preference.businessAutoSelect=false;}
save(STORAGE,preference);
/* One smart slot: pending decisions when present, otherwise a useful Life app.
   Selection is stable during the session and ignores the three pinned apps. */
const fallbackOrder=['browser','music','notebook','calendar','health','mail','documents','wallet','contacts','family','smart-home','care'];
function chooseFallback(){
 const pinned=new Set(preference.items);
 if(!preference.custom&&!pinned.has('tasks'))return 'tasks';
 return automaticApps.filter(a=>!pinned.has(a.id))
  .sort((a,b)=>(privateHome?0:(Number(usage[b.id])||0)-(Number(usage[a.id])||0))||
    (fallbackOrder.includes(a.id)?fallbackOrder.indexOf(a.id):999)-(fallbackOrder.includes(b.id)?fallbackOrder.indexOf(b.id):999))[0]?.id||'browser';
}
let fallbackId=chooseFallback();
const rail=document.createElement('nav');rail.id='svHomeFavorites';rail.className='sv-home-favorites';rail.setAttribute('aria-label','Быстрый доступ SEYVEO');rail.hidden=true;
const personalRow=document.createElement('div');personalRow.className='sv-home-favorites-row';personalRow.setAttribute('role','group');personalRow.setAttribute('aria-label','Первые приложения');rail.append(personalRow);
const smartTile=document.createElement('div');smartTile.className='sv-home-favorite-tile';smartTile.dataset.favoriteId='smart';
const card=document.createElement('button');card.type='button';card.className='sv-home-favorite sv-home-review-entry';
card.setAttribute('aria-label','Открыть карточки Сэйви');card.setAttribute('title','Входящие карточки');card.dataset.icon='cards';
const symbol=document.createElement('span');symbol.className='sv-home-favorite-icon';
symbol.innerHTML=icon('cards');
const badge=document.createElement('span');badge.className='sv-home-review-badge';badge.hidden=true;badge.setAttribute('aria-hidden','true');
const caption=document.createElement('span');caption.className='sv-home-favorite-label';caption.textContent='Дела';
symbol.append(badge);card.append(symbol,caption);smartTile.append(card);personalRow.append(smartTile);
const list=document.createElement('div');list.className='sv-home-favorite-items';personalRow.append(list);
const add=document.createElement('button');add.type='button';add.className='sv-home-favorite sv-home-add-entry';add.hidden=true;
add.setAttribute('aria-label','Добавить приложение на главную');
// A plain plus by design: no tile surface or visible caption, even with older CSS.
add.innerHTML='<svg class="sv-home-plain-plus" style="width:27px;height:27px;flex:none;margin-top:11.5px;fill:none;stroke:#141417;stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
personalRow.append(add);
const businessRow=document.createElement('div');businessRow.className='sv-home-favorites-row sv-home-favorites-business-row';businessRow.setAttribute('role','group');businessRow.setAttribute('aria-label','Дополнительные приложения');businessRow.hidden=true;
const businessList=document.createElement('div');businessList.className='sv-home-favorite-items';businessRow.append(businessList);rail.append(businessRow);
stage.append(rail);
card.addEventListener('click',e=>{
 if(editing||suppressClick){e.preventDefault();suppressClick=false;return}
 if(smartShowsCards())window.dispatchEvent(new Event('seyveo:open-card-review'));
 else launch(fallbackId);
});
function icon(id){const lib=window.SEYVEO_APP_ICONS;return (lib.launcherSvg?.(id)||lib.svg(lib.has(id)?id:'generic')).outerHTML;}
function launch(id){
 const item=byId[id];if(!item||(id.startsWith('business-')&&!businessEnabled()))return;
 // Only the Home shortcut opens the inline Care circle. World settings keep their original route.
 if(id==='music'&&(!root.classList.contains('s30-home')||(window.SEYVEO_MUSIC?.state?.().trackIndex??-1)>=0)&&window.SEYVEO_HOME_MUSIC_WHEEL?.quickPlay?.()){usage[id]=Math.min(10000,(Number(usage[id])||0)+1);save(USAGE,usage);refreshAutomaticFavorites();return;}
 // With no selected track, fall through to the normal Music library route.
 if(id==='care')window.SEYVEO_HOME_MUSIC_WHEEL?.close?.();
 if(id==='care'&&window.SEYVEO_HOME_CARE?.toggle?.()){usage[id]=Math.min(10000,(Number(usage[id])||0)+1);save(USAGE,usage);return;}
 const result=item.action?.();
 if(!item.action){
  const source=document.querySelector(item.selector);
  if(source)source.click();else return;
 }else if(result===false)return;
 if(item.action){usage[id]=Math.min(10000,(Number(usage[id])||0)+1);save(USAGE,usage);}
 refreshAutomaticFavorites();
}
function refreshAutomaticFavorites(){
 if(privateHome)return;
 let changed=false;
 if(preference.autoSelect){const next=autoFavorites();if(next.join(',')!==preference.items.join(',')){preference.items=next;changed=true;}}
 if(businessEnabled()&&preference.businessAutoSelect){const next=autoBusinessFavorites();if(next.join(',')!==preference.businessItems.join(',')){preference.businessItems=next;changed=true;}}
 if(changed){save(STORAGE,preference);renderItems();show();}
}
let longTimer=0,suppressClick=false,holding=false,editing=false,ignoreOutsideUntil=0;
// The two city scenes and Home share one editable list and one preference.
function allowsShortcuts(){
 return !root.classList.contains('s30-home')||['hello','day','night'].includes(root.dataset.s30Scene);
}
function persist(){
 preference.custom=true;save(STORAGE,preference);queueSharedHome();
}
function totalSlots(){return preference.items.length+(preference.showSmart?1:0)}
function visibleBusiness(){return businessEnabled()?preference.businessItems.slice(0,Math.max(0,MAX_TOTAL-totalSlots())):[];}
// Do not let the inbox replace the task entrance or overwrite pinned apps.
// With a full Home, keep Tasks on Home and Cards on its existing dock.
function separateTaskShortcut(){
 return preference.showSmart&&!editing&&cardCount>0&&!preference.items.includes('tasks')&&
  totalSlots()+visibleBusiness().length<MAX_TOTAL;
}
function smartShowsCards(){
 return cardCount>0&&(preference.items.includes('tasks')||separateTaskShortcut());
}
function visiblePersonal(){
 return separateTaskShortcut()?[...preference.items,'tasks']:preference.items;
}

function columnsFor(slots){return slots>MAX_COUNT?Math.ceil(slots/2):Math.max(1,slots)}
function syncEditControls(){
 smartTile.hidden=!preference.showSmart;
 rail.classList.toggle('is-editing',editing);
 const appSlots=visiblePersonal().length+visibleBusiness().length;
 const usedSlots=appSlots+(smartTile.hidden?0:1);
 add.hidden=!editing||usedSlots>=MAX_TOTAL;
 const cols=columnsFor(usedSlots+(add.hidden?0:1));
 // Selected apps keep priority; put the smart tile and add button in free slots.
 (appSlots>=cols?businessRow:personalRow).append(smartTile);
 (usedSlots>=cols?businessRow:personalRow).append(add);
 personalRow.hidden=list.childElementCount===0&&(smartTile.hidden||smartTile.parentElement!==personalRow)&&(add.hidden||add.parentElement!==personalRow);
 businessRow.hidden=businessList.childElementCount===0&&(smartTile.hidden||smartTile.parentElement!==businessRow)&&(add.hidden||add.parentElement!==businessRow);
 rail.dataset.twoRows=String(!businessRow.hidden&&!personalRow.hidden);
 rail.style.setProperty('--homeCols',String(cols));
}
function enterEdit(openPicker=false){
 if(home.hidden||!allowsShortcuts()||!root.classList.contains('sv-home-empty-arrived'))return;
 if(!editing){
  editing=true;suppressClick=true;ignoreOutsideUntil=Date.now()+550;
  syncEditControls();renderItems();show();
 }
 // With four selected apps there is no add tile. Holding an icon must
 // still open the chooser, not strand the user in the jiggling state.
 if(openPicker)openCustomize();
}
function exitEdit(){
 if(!editing)return;
 editing=false;suppressClick=false;syncEditControls();renderItems();show();
}
add.addEventListener('click',()=>openCustomize());
function removeSlot(id){
 if(!editing)return;
 if(id==='smart')preference.showSmart=false;
 else if(isBusiness(id))preference.businessItems=preference.businessItems.filter(x=>x!==id);
 else preference.items=preference.items.filter(x=>x!==id);
 persist();
 if(totalSlots()===0&&(!businessEnabled()||!preference.businessItems.length)){exitEdit();updateCount();return;}
 renderItems();updateCount();show();
}
function minusButton(id,label){
 const b=document.createElement('button');b.type='button';b.className='sv-home-edit-minus';
 b.setAttribute('aria-label','Убрать с главной: '+label);
 b.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg>';
 b.addEventListener('click',e=>{e.stopPropagation();removeSlot(id)});
 return b;
}
smartTile.append(minusButton('smart','Умная кнопка'));
function bindHold(button){
 button.addEventListener('pointerdown',e=>{
  if(editing||!allowsShortcuts()||e.pointerType==='mouse'&&e.button!==0)return;
  holding=true;clearTimeout(longTimer);
  longTimer=setTimeout(()=>{if(holding){suppressClick=true;enterEdit(true)}},620);
 });
 for(const type of ['pointerup','pointercancel','pointerleave'])button.addEventListener(type,()=>{
  holding=false;clearTimeout(longTimer);
 });
 button.addEventListener('contextmenu',e=>{e.preventDefault();suppressClick=true;enterEdit(true)});
}
bindHold(card);
let dragged=null;
function bindReorder(button,tile,id){
 button.addEventListener('pointerdown',e=>{
  if(!editing||e.button!==0)return;
  dragged={id,x:e.clientX,y:e.clientY,moved:false};
  try{button.setPointerCapture(e.pointerId)}catch{}
 });
 button.addEventListener('pointermove',e=>{
  if(!editing||dragged?.id!==id)return;
  if(Math.hypot(e.clientX-dragged.x,e.clientY-dragged.y)>9){
   dragged.moved=true;tile.classList.add('is-dragging');
  }
 });
 button.addEventListener('pointerup',e=>{
  if(!dragged||dragged.id!==id)return;
  const wasMoved=dragged.moved;dragged=null;tile.classList.remove('is-dragging');
  if(!wasMoved)return;
  const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.sv-home-favorite-tile');
  const to=target?.dataset.favoriteId;
  suppressClick=true;
  if(!to||to==='smart'||to===id)return;
  if(isBusiness(id)!==isBusiness(to))return;
  const key=isBusiness(id)?'businessItems':'items';
  const a=preference[key].slice(),from=a.indexOf(id),where=a.indexOf(to);
  if(from<0||where<0)return;
  a.splice(from,1);a.splice(where,0,id);
  preference[key]=a;persist();renderItems();show();
 });
 button.addEventListener('pointercancel',()=>{dragged=null;tile.classList.remove('is-dragging')});
}
// The pressed state follows the real Home wheel, never shortcut usage history.
function syncHomeModeButtons(){
 const cluster=document.getElementById('orbCluster'),care=cluster?.getAttribute('data-home-care'),music=cluster?.getAttribute('data-home-music-wheel');
 const activeCare=care!=null&&!['folding','releasing','released'].includes(care);
 const activeMusic=!activeCare&&music!=null&&music!=='folding';
 for(const [id,active] of [['music',activeMusic],['care',activeCare]]){
  const button=rail.querySelector('[data-favorite-id="'+id+'"] > .sv-home-favorite');
  if(button&&button.getAttribute('aria-pressed')!==String(active))button.setAttribute('aria-pressed',String(active));
 }
}
function renderItems(){
 rail.dataset.showLabels=String(preference.showLabels!==false);
 const oldHeight=rail.hidden?0:rail.getBoundingClientRect().height;
 list.replaceChildren();businessList.replaceChildren();
 const selectedIds=[...visiblePersonal(),...visibleBusiness()];
 const usedSlots=selectedIds.length+Number(preference.showSmart);
 const cols=columnsFor(usedSlots+Number(editing&&usedSlots<MAX_TOTAL));
 const firstIds=selectedIds.slice(0,cols);
 const secondIds=selectedIds.slice(cols);
 for(const id of [...firstIds,...secondIds]){
  const app=byId[id];if(!app)continue;
  const tile=document.createElement('div');tile.className='sv-home-favorite-tile';tile.dataset.favoriteId=id;
  const button=document.createElement('button');button.className='sv-home-favorite';button.type='button';
  button.setAttribute('aria-label','Открыть '+app.name);
  button.title=app.name+' · удерживай, чтобы изменить главную';
  const surface=document.createElement('span');surface.className='sv-home-favorite-icon';surface.innerHTML=icon(id);
  const label=document.createElement('span');label.className='sv-home-favorite-label';label.textContent=(firstIds.includes('documents')&&secondIds.includes('business-documents')&&id==='documents')?'Личные док.':(app.shortName||app.name);
  button.append(surface,label);button.addEventListener('click',e=>{
   if(editing||suppressClick){suppressClick=false;e.preventDefault();return}
   launch(id);
  });
  tile.append(button);bindHold(button);
  if(id!=='tasks'||preference.items.includes('tasks')){
   tile.append(minusButton(id,app.name));bindReorder(button,tile,id);
  }
  (firstIds.includes(id)?list:businessList).append(tile);
 }
 syncEditControls();syncHomeModeButtons();updateCount();
 if(!rail.hidden&&Math.abs(rail.getBoundingClientRect().height-oldHeight)>1){
  homeShortcutTopLocked=false;
 }
}
let activeCurtainPosition=null;
function openCustomize(){
 if(document.getElementById('svHomeFavoritesEditor'))return;
 const before={...preference,items:preference.items.slice(),businessItems:preference.businessItems.slice()};
 const dialog=document.createElement('dialog');dialog.id='svHomeFavoritesEditor';dialog.className='sv-home-favorites-editor';
 dialog.setAttribute('aria-label','Настроить главную');
 const shell=document.createElement('div');shell.className='sv-home-favorites-editor-shell';
 const head=document.createElement('div');head.className='sv-home-favorites-editor-head';
 const title=document.createElement('strong');title.textContent='Настроить главную';
 const done=document.createElement('button');done.type='button';done.className='sv-confirm-circle';done.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"/></svg>';done.setAttribute('aria-label','Готово');done.title='Готово';
 head.append(title,done);
 const help=document.createElement('p');help.className='sv-home-favorites-editor-help';help.setAttribute('role','status');
 const options=document.createElement('div');options.className='sv-home-favorites-options';
 const labelsButton=document.createElement('button');labelsButton.type='button';labelsButton.className='sv-home-labels-switch';
 labelsButton.setAttribute('role','switch');labelsButton.setAttribute('aria-label','Подписи значков на главной');
 labelsButton.innerHTML='<span>Подписи значков</span><span class="sv-home-labels-track" aria-hidden="true"></span>';
 options.append(help,labelsButton);
 const grid=document.createElement('div');grid.className='sv-home-favorites-editor-grid';
 grid.setAttribute('role','group');grid.setAttribute('aria-label','Приложения на главной');
 let selection=preference.items.slice(),businessSelection=preference.businessItems.slice(),smart=preference.showSmart,showLabels=preference.showLabels!==false,auto=preference.autoSelect,businessAuto=preference.businessAutoSelect,activeTab='personal';
 const tabbar=document.createElement('div');tabbar.className='sv-home-favorites-tabs';tabbar.setAttribute('role','tablist');tabbar.setAttribute('aria-label','Разделы главной');
 const personalTab=document.createElement('button'),cabinetTab=document.createElement('button');
 for(const [button,name,mode] of [[personalTab,'Личное','personal'],[cabinetTab,'Кабинет','business']]){
  button.type='button';button.textContent=name;button.setAttribute('role','tab');
  button.addEventListener('click',()=>{activeTab=mode;redraw();views.scrollTop=0;});tabbar.append(button);
 }
 let curtainBottom=null;
 const positionCurtain=(force=false)=>{
  if(curtainBottom!==null&&!force)return;
  const dock=document.getElementById('navPicture')?.getBoundingClientRect();
  // Always reserve two rows in the editor, even before a second row exists.
  // Selection changes cannot resize the curtain; only viewport resizing can.
  const reservedTop=(dock?.top||window.innerHeight-70)-32-RESERVED_HEIGHT;
  // The actual 2030 rail can be taller than the legacy row estimate.
  // Reserve its real two-row envelope once so the curtain never cuts the
  // first shortcut row on normal phone and desktop viewports.
  const railBox=rail.getBoundingClientRect();
  const actualTop=!rail.hidden&&railBox.height>0
   ?railBox.top-(rail.dataset.twoRows==='true'?0:Math.max(ROW_HEIGHT,railBox.height)+ROW_GAP)
   :Infinity;
  const safeRowTop=Math.min(reservedTop,actualTop);
  const bottom=Math.max(78,Math.min(window.innerHeight-180,
   Math.round(window.innerHeight-safeRowTop+20)));
  curtainBottom=bottom;
  dialog.style.setProperty('--sv-home-editor-bottom',bottom+'px');
 };
 activeCurtainPosition=positionCurtain;
 const preview=()=>{
  preference={...preference,items:selection.slice(),businessItems:businessSelection.slice(),showSmart:smart,showLabels,autoSelect:auto,businessAutoSelect:businessAuto,custom:true};
  renderItems();updateCount();show();
 };
 labelsButton.addEventListener('click',()=>{showLabels=!showLabels;labelsButton.setAttribute('aria-checked',String(showLabels));preview();});
 const redraw=()=>{
  labelsButton.setAttribute('aria-checked',String(showLabels));
  const enabled=businessEnabled();
  tabbar.hidden=!enabled;
  if(!enabled)activeTab='personal';
  for(const [button,mode] of [[personalTab,'personal'],[cabinetTab,'business']]){
   button.setAttribute('aria-selected',String(activeTab===mode));button.tabIndex=activeTab===mode?0:-1;
  }
  const cabinet=activeTab==='business';
  const personalCount=selection.length+(smart?1:0);
  const businessLimit=Math.min(MAX_COUNT,Math.max(0,MAX_TOTAL-personalCount));
  const personalLimit=Math.max(personalCount,MAX_TOTAL-(enabled?businessSelection.length:0));
  const effectiveBusinessLimit=Math.max(businessLimit,businessSelection.length);
  const picked=cabinet?businessSelection:selection;
  const autoActive=cabinet?businessAuto:auto;
  help.textContent=autoActive&&!privateHome?'Сэйви выбирает часто используемые кнопки':'Выбрано '+(picked.length+(!cabinet&&smart?1:0))+' из '+(cabinet?effectiveBusinessLimit:personalLimit)+(cabinet&&businessSelection.length>businessLimit?' · освободите место':'');
  autoButton.setAttribute('aria-pressed',String(autoActive));
  autoButton.title=privateHome?'Подобрать кнопки по использованию на этом устройстве':autoActive?'Автовыбор включён':'Автовыбор: Сэйви подбирает частые кнопки';
  grid.dataset.section=activeTab;
  const scrollTop=views.scrollTop,focusId=document.activeElement?.dataset.shortcutId;
  grid.replaceChildren();
  const groups=cabinet?[[null,businessApps]]:[
   ['Приложения',[{id:'smart',name:'Умная кнопка'},...['tasks','calendar','notebook','music','browser','mail','health','care','family','smart-home','contacts','wallet','documents','management'].map(id=>byId[id]).filter(Boolean)]],
   ['Блокнот',noteTools],
   ['Кошелёк',walletTools.filter(a=>!a.planned)],
   ['Кошелёк · в разработке',walletTools.filter(a=>a.planned)]
  ];
  for(const [heading,options] of groups){
   if(heading){const label=document.createElement('h3');label.className='sv-home-favorites-group-label';label.textContent=heading;grid.append(label);}
   for(const app of options){
   const b=document.createElement('button');b.type='button';b.dataset.shortcutId=app.id;
   const chosen=app.id==='smart'?smart:picked.includes(app.id);
   const available=chosen||(cabinet?businessSelection.length<businessLimit:selection.length+(smart?1:0)<personalLimit);
   b.setAttribute('aria-pressed',String(chosen));
   b.setAttribute('aria-disabled',String(!available));
   b.innerHTML=app.id==='smart'?icon('cards'):icon(app.id);
   const t=document.createElement('span');
   t.textContent=app.id==='business-people'?'Сотрудники':app.id==='tasks'?'Дела':app.name;
   b.setAttribute('aria-label',app.name+(app.planned?' — в разработке':''));b.title=app.name+(app.planned?' · в разработке':'');
   if(!available)b.title=app.name+' · Освободите место';
   const mark=document.createElement('small');mark.setAttribute('aria-hidden','true');mark.dataset.selectionMark=chosen?'check':'plus';
   mark.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="'+(chosen?'m5 12 4.5 4.5L19 7':'M6 12h12m-6-6v12')+'"/></svg>';
   b.append(t,mark);
   b.addEventListener('click',()=>{
    if(!available)return;
    if(cabinet){
     businessAuto=false;
     if(chosen)businessSelection=businessSelection.filter(x=>x!==app.id);
     else if(businessSelection.length<businessLimit)businessSelection.push(app.id);
    }else{
     auto=false;
     if(app.id==='smart'){
      if(smart)smart=false;else if(selection.length<personalLimit)smart=true;
     }else if(chosen)selection=selection.filter(x=>x!==app.id);
     else if(selection.length+(smart?1:0)<personalLimit)selection.push(app.id);
    }
    redraw();preview();
   });
   grid.append(b);
   }
  }
  if(focusId){const next=[...grid.querySelectorAll('button[data-shortcut-id]')].find(button=>button.dataset.shortcutId===focusId);next?.focus({preventScroll:true});}
  views.scrollTop=scrollTop;
 };
 const autoButton=document.createElement('button');
 autoButton.type='button';autoButton.className='sv-home-favorites-auto';
 autoButton.setAttribute('aria-label','Автовыбор часто используемых кнопок');
 autoButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 8.2A8.8 8.8 0 1 0 20.8 12"/><path d="M19.5 3.7v4.5H15"/><path d="m9.2 15.8 2.8-7 2.8 7M10.2 13.4h3.6"/></svg>';
 autoButton.addEventListener('click',()=>{
  if(privateHome){
   if(activeTab==='business')businessSelection=autoBusinessFavorites(selection.length+(smart?1:0));
   else selection=autoFavorites(smart,businessEnabled()?businessSelection.length:0);
   auto=false;businessAuto=false;redraw();preview();return;
  }
  if(activeTab==='business'){
   businessAuto=!businessAuto;
   if(businessAuto)businessSelection=autoBusinessFavorites(selection.length+(smart?1:0));
  }else{
   auto=!auto;
   if(auto)selection=autoFavorites(smart,businessEnabled()?businessSelection.length:0);
  }
  redraw();preview();
 });
 head.insertBefore(autoButton,title);
 const pinned=document.createElement('div');pinned.className='sv-home-favorites-pinned';pinned.tabIndex=-1;
 const views=document.createElement('div');views.className='sv-home-favorites-views';
 redraw();pinned.append(head,tabbar,options);views.append(grid);shell.append(pinned,views);dialog.append(shell);document.body.append(dialog);
 const syncHeaderGlass=()=>pinned.classList.toggle('is-scrolled',views.scrollTop>0);
 views.addEventListener('scroll',syncHeaderGlass,{passive:true});
 let closed=false;
 function close(saveChanges,animate=false){
  if(closed)return;closed=true;
  views.removeEventListener('scroll',syncHeaderGlass);
  window.removeEventListener('resize',onCurtainResize);
  document.removeEventListener('click',onDockNavigation,true);
  window.removeEventListener('seyveo:route-changed',onRouteChange);
  window.removeEventListener('hashchange',onRouteChange);
  activeCurtainPosition=null;
  if(saveChanges){
   save(STORAGE,preference);
   editing=false;queueSharedHome();
  }else{
   preference=before;
  }
  renderItems();updateCount();show();
  suppressClick=false;
  const finish=()=>{dialog.close();dialog.remove();homeShortcutTopLocked=false;show();};
  if(animate){
   dialog.classList.add('is-leaving');
   window.setTimeout(finish,300);
  }else finish();
 }
 const onDockNavigation=e=>{
  if(e.target.closest?.('#navControl,#navTasks,#navPicture,#navManage,.s30-nav button'))close(true,true);
 };
 const onRouteChange=()=>close(true,true);
 done.addEventListener('click',()=>close(true,true));
 dialog.addEventListener('cancel',e=>{e.preventDefault();close(false,true)});
 positionCurtain(); // establish final geometry before the opening animation
 dialog.show();pinned.focus({preventScroll:true});
 homeShortcutTopLocked=false;
 const onCurtainResize=()=>{positionCurtain(true);homeShortcutTopLocked=false;show();};
 window.addEventListener('resize',onCurtainResize);
 document.addEventListener('click',onDockNavigation,true);
 window.addEventListener('seyveo:route-changed',onRouteChange);
 window.addEventListener('hashchange',onRouteChange);
 show();
}
let backgroundTimer=0,backgroundPoint=null;
home.addEventListener('pointerdown',e=>{
 if(editing||!allowsShortcuts()||e.button!==0||e.target.closest('button,a,input,textarea,select,[role="button"]'))return;
 backgroundPoint={x:e.clientX,y:e.clientY};clearTimeout(backgroundTimer);
 backgroundTimer=setTimeout(()=>{backgroundPoint=null;enterEdit()},650);
});
home.addEventListener('pointermove',e=>{
 if(backgroundPoint&&Math.hypot(e.clientX-backgroundPoint.x,e.clientY-backgroundPoint.y)>10){
  clearTimeout(backgroundTimer);backgroundPoint=null;
 }
});
for(const type of ['pointerup','pointercancel','pointerleave']){
 home.addEventListener(type,()=>{clearTimeout(backgroundTimer);backgroundPoint=null});
}
home.addEventListener('click',e=>{
 if(!editing||document.getElementById('svHomeFavoritesEditor')||e.target.closest('#svHomeFavorites'))return;
 e.preventDefault();e.stopImmediatePropagation();
 if(Date.now()>=ignoreOutsideUntil)exitEdit();
},true);
let homeShortcutTopLocked=false;
renderItems();
function place(force=false){
 if(rail.hidden||homeShortcutTopLocked&&!force)return;
 const r=rail.getBoundingClientRect();
 if(!r.height)return;
 const dock=document.getElementById('navPicture')?.getBoundingClientRect();
 const editorOpen=!!document.getElementById('svHomeFavoritesEditor')?.open;
 const reserved=editorOpen?Math.max(RESERVED_HEIGHT,r.height):r.height;
 // Anchor the rail to the dock. Weather measures its position on the
 // next animation frame and can still have the previous viewport's top.
 const next=(dock?.top||window.innerHeight-64)-reserved-32;
 rail.style.top=Math.round(next-stage.getBoundingClientRect().top)+'px';
 if(activeCurtainPosition)activeCurtainPosition();
 window.dispatchEvent(new Event('seyveo:home-shortcuts-layout'));
}
let firstHomeEntrancePlayed=false;
let launchPreviewActive=false;
const show=()=>{
 const curtainOpen=!!document.getElementById('svHomeFavoritesEditor')?.open;
 const homeUsable=!home.hidden&&!document.hidden&&(!location.hash||location.hash==='#home');
 // During first launch the full-size sphere shows its brand logo before
 // the ordinary "arrived" state. Let shortcuts gently enter at that moment.
 const launchLogoVisible=!root.classList.contains('sv-home-launch-pending')&&root.classList.contains('sv-home-launch-logo-visible')&&
  !root.classList.contains('sv-cinema-boot')&&
  !root.classList.contains('sv-home-prelayout');
 if(!firstHomeEntrancePlayed&&launchLogoVisible)launchPreviewActive=true;
 if(root.classList.contains('sv-home-empty-arrived')&&
    !root.classList.contains('sv-home-empty-arriving'))launchPreviewActive=false;
 const allowed=allowsShortcuts();
 if(!allowed){
  clearTimeout(backgroundTimer);backgroundPoint=null;
  clearTimeout(longTimer);holding=false;suppressClick=false;dragged=null;
 }
 const visible=curtainOpen?homeUsable:homeUsable&&allowed&&
 !root.classList.contains('sv-home-launch-pending')&&
 !root.classList.contains('seyveo-conversation')&&
 (root.classList.contains('sv-home-empty-arrived')||launchPreviewActive)&&
 (!root.classList.contains('sv-home-empty-arriving')||launchPreviewActive)&&
 !root.classList.contains('sv-home-empty-sphere-leaving')&&
 !root.classList.contains('sv-review-open')&&
 !document.querySelector('dialog[open]:not(#svHomeFavoritesEditor)')&&
 !(document.getElementById('svSmartStartHome')?.hidden===false);
 if(!visible&&editing&&(!allowed||!document.querySelector('dialog[open]'))){
  editing=false;syncEditControls();renderItems();
 }
 const shouldShow=visible&&(editing||totalSlots()>0||(businessEnabled()&&preference.businessItems.length>0));
 const entering=shouldShow&&rail.hidden;
 const leaving=!shouldShow&&!rail.hidden;
 if(entering)rail.style.visibility='hidden';
 if(entering||leaving)rail.hidden=!shouldShow;
 if(shouldShow){
  if(entering){
   // Measure while visually hidden, place synchronously, then fade the
   // individual tiles at their FINAL coordinates on the following frame.
   homeShortcutTopLocked=false;
   place(true);
   homeShortcutTopLocked=true;
   requestAnimationFrame(()=>{
    if(rail.hidden)return;
    if(!firstHomeEntrancePlayed&&!editing&&!curtainOpen&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
     firstHomeEntrancePlayed=true;
     // One sequence across both rows, starting only after the sphere lands.
     // Hidden smart/Business slots never consume a beat.
     const tiles=Array.from(rail.querySelectorAll('.sv-home-favorite-tile')).filter(tile=>!tile.closest('[hidden]'));
     tiles.forEach((tile,index)=>tile.style.setProperty('--sv-shortcut-enter-delay',index*40+'ms'));
     rail.classList.add('sv-home-favorites-enter');
     const duration=300+Math.max(0,tiles.length-1)*40;
     setTimeout(()=>{
      rail.classList.remove('sv-home-favorites-enter');
      tiles.forEach(tile=>tile.style.removeProperty('--sv-shortcut-enter-delay'));
     },duration+80);
    }
    rail.style.visibility='';
   });
  }else if(!homeShortcutTopLocked){
   place(true);homeShortcutTopLocked=true;
  }
 }else{
  homeShortcutTopLocked=false;
  if(leaving&&rail.dataset.twoRows==='true')window.dispatchEvent(new Event('seyveo:home-shortcuts-layout'));
 }
};
function updateCount(){
 const pending=smartShowsCards();
 badge.hidden=!pending;
 badge.textContent=cardCount>99?'99+':String(cardCount);
 card.classList.toggle('sv-home-review-entry',pending);
 if(pending){
  if(card.dataset.icon!=='cards'){
   symbol.innerHTML=icon('cards');
   symbol.append(badge);card.dataset.icon='cards';
  }
  caption.textContent='Карточки';
  card.setAttribute('aria-label','Открыть карточки Сэйви: '+cardCount);
  card.title='Входящие карточки: '+cardCount;
 }else{
  fallbackId=cardCount>0&&!preference.items.includes('tasks')?'tasks':chooseFallback();
  const item=byId[fallbackId];
  if(card.dataset.icon!==fallbackId){
   symbol.innerHTML=icon(fallbackId);
   symbol.append(badge);card.dataset.icon=fallbackId;
  }
  caption.textContent=fallbackId==='tasks'?'Дела':item.name;
  card.setAttribute('aria-label','Открыть '+item.name);
  card.title=item.name+' · умный быстрый доступ';
 }
}
window.addEventListener('seyveo:review-count',event=>{
 const hadSeparateTasks=separateTaskShortcut();
 cardCount=Math.max(0,Number(event.detail?.count)||0);
 if(hadSeparateTasks!==separateTaskShortcut())renderItems();else updateCount();
 show();
});
for(const name of ['seyveo:home-sayvi-arrived','seyveo:route-changed','seyveo:cinema-finished','hashchange','focus'])
 window.addEventListener(name,show);
window.addEventListener('seyveo:preview-role-changed',()=>{renderItems();show();});
window.addEventListener('seyveo:entitlements-changed',()=>{renderItems();show();});
document.addEventListener('visibilitychange',show);
window.addEventListener('resize',()=>{homeShortcutTopLocked=false;show()});
const weather=document.getElementById('svSayviHomeWeather');
if(weather){new ResizeObserver(show).observe(weather);new MutationObserver(show).observe(weather,{attributes:true,attributeFilter:['hidden','class','style']});}
// Ignore unrelated root changes (voice, palette and status animations).
const visibilityClasses=['sv-home-launch-pending','sv-home-launch-logo-visible','sv-cinema-boot','sv-home-prelayout','sv-home-empty-arrived','sv-home-empty-arriving','seyveo-conversation','sv-home-empty-sphere-leaving','sv-review-open'];
const visibilityKey=()=>visibilityClasses.reduce((mask,key,i)=>root.classList.contains(key)?mask|(1<<i):mask,allowsShortcuts()?1<<visibilityClasses.length:0);
let lastVisibility=visibilityKey();
new MutationObserver(()=>{
 const next=visibilityKey();
 if(next===lastVisibility)return;
 lastVisibility=next;show();
}).observe(root,{attributes:true,attributeFilter:['class','data-s30-scene']});
const overlays=new MutationObserver(show);
overlays.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
const smartStart=document.getElementById('svSmartStartHome');
if(smartStart)overlays.observe(smartStart,{attributes:true,attributeFilter:['hidden']});
new MutationObserver(show).observe(home,{attributes:true,attributeFilter:['hidden']});
const modeCluster=document.getElementById('orbCluster');if(modeCluster)new MutationObserver(syncHomeModeButtons).observe(modeCluster,{attributes:true,attributeFilter:['data-home-care','data-home-music-wheel']});
syncHomeModeButtons();
document.addEventListener('click',e=>{
 const target=e.target.closest?.('[data-world-space],[data-calendar-space],[data-syp-tab],#noteModeText,#noteModeScan,#noteModeDraw');if(!target)return;
 const noteKey={noteModeText:'note-create',noteModeScan:'note-scan',noteModeDraw:'note-draw'}[target.id];
 const key=target.dataset.sypTab?'wallet-'+target.dataset.sypTab:noteKey||target.getAttribute('data-world-space')||target.getAttribute('data-calendar-space');
 const entry=key==='notes'?'notebook':byId[key]?key:null;
 if(entry){usage[entry]=Math.min(10000,(Number(usage[entry])||0)+1);save(USAGE,usage);
  refreshAutomaticFavorites();
 }
},{capture:true,passive:true});
updateCount();show();
/* Shared shortcuts: first seed only after a deliberate edit/Done. */
let sharedBusy=false,sharedTimer=null,sharedConflict=null;
function sharedValue(){
 return {items:preference.items.slice(),businessItems:preference.businessItems.slice(),showSmart:preference.showSmart,showLabels:preference.showLabels!==false,custom:true,autoSelect:false,businessAutoSelect:false};
}
function sharedEditable(){
 return !editing&&!document.getElementById('svHomeFavoritesEditor')&&!document.hidden;
}
function sharedNotice(message,remote=null){
 let el=document.getElementById('svSharedHomeNotice');
 if(!message){el?.remove();return}
 if(!el){
  el=document.createElement('div');el.id='svSharedHomeNotice';el.setAttribute('role','status');
  el.style.cssText='position:fixed;z-index:2147482000;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom, 0px) + 145px);max-width:400px;margin:auto;background:#fff;color:#354746;border:1px solid #d5dddd;border-radius:16px;padding:12px 14px;font:14px/1.4 -apple-system,BlinkMacSystemFont,Arial,sans-serif;box-shadow:0 4px 16px #0001';
  document.body.append(el);
 }
 el.replaceChildren(document.createTextNode(message));
 if(remote){
  const row=document.createElement('div');row.style.cssText='display:flex;gap:12px;margin-top:8px;flex-wrap:wrap';
  for(const [label,keep] of [['Принять общий набор',false],['Сохранить мой набор',true]]){
   const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='font:inherit;color:#216d68;background:transparent;border:0;padding:8px 0;cursor:pointer';
   b.onclick=()=>{
    if(!sharedEditable()||sharedBusy)return;
    const pending=stored(sharedPendingKey);
    if(!pending)return;
    if(keep){
     if(!save(sharedPendingKey,{revision:remote.revision,preference:pending.preference})){sharedNotice('Не удалось сохранить выбор локально.');return}
     sharedConflict=null;sharedNotice('');scheduleSharedHome(0);
    }else{
     if(!applySharedHome(remote)){sharedNotice('Не удалось сохранить общий набор.');return}
     try{localStorage.removeItem(sharedPendingKey)}catch{return}
     sharedConflict=null;sharedNotice('');scheduleSharedHome(0);
    }
   };row.append(b);
  }el.append(row);
 }
}
function queueSharedHome(){
 if(!privateHome)return;
 const existing=stored(sharedPendingKey),cached=stored(sharedCacheKey);
 const pending={revision:existing?existing.revision:(cached?.revision??null),preference:sharedValue()};
 if(!save(sharedPendingKey,pending)){sharedNotice('Не удалось сохранить изменения для синхронизации.');return}
 if(sharedConflict){sharedNotice('Главная изменена на другом устройстве. Выбери, какой набор сохранить.',sharedConflict);return}
 scheduleSharedHome(300);
}
function applySharedHome(record){
 if(!record||typeof record.revision!=='string'||!Array.isArray(record.preference?.items)||!Array.isArray(record.preference?.businessItems)||typeof record.preference.showSmart!=='boolean')return false;
 const next={items:record.preference.items.slice(),businessItems:record.preference.businessItems.slice(),showSmart:record.preference.showSmart,showLabels:typeof record.preference.showLabels==='boolean'?record.preference.showLabels:preference.showLabels!==false,custom:true,autoSelect:false,businessAutoSelect:false};
 // Preserve the original per-browser arrangement before the first merge.
 if(!stored(sharedBackupKey)&&!save(sharedBackupKey,preference))return false;
 if(!save(STORAGE,next))return false;
 if(!save(sharedCacheKey,record))return false;
 const changed=JSON.stringify(sharedValue())!==JSON.stringify(next);
 preference=next;
 if(changed){renderItems();updateCount();homeShortcutTopLocked=false;show()}
 return true;
}
function scheduleSharedHome(delay=500){
 if(!privateHome||document.hidden)return;
 clearTimeout(sharedTimer);sharedTimer=setTimeout(()=>void syncSharedHome(),delay);
}
async function syncSharedHome(){
 if(!privateHome||sharedBusy||!sharedEditable())return;
 sharedBusy=true;let repeat=false;
 try{
  const pending=stored(sharedPendingKey),raw=localStorage.getItem(sharedPendingKey);
  const request=pending?{action:'home-save',revision:pending.revision,preference:pending.preference}:{action:'home-read'};
  const r=await fetch('/api/seyveo-shared-profile',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'content-type':'application/json'},body:JSON.stringify(request)});
  const result=await r.json();if(!r.ok||!Object.prototype.hasOwnProperty.call(result,'home'))return;
  if(localStorage.getItem(sharedPendingKey)!==raw||!sharedEditable()){repeat=true;return}
  if(result.conflict){
   sharedConflict=result.home;
   if(sharedConflict)sharedNotice('Главная изменена на другом устройстве. Выбери, какой набор сохранить.',sharedConflict);
   else sharedNotice('Общая настройка была сброшена. Локальный набор сохранён.');
   return;
  }
  if(!result.home){if(!pending&&stored(sharedCacheKey))sharedNotice('Общий набор пока недоступен. Локальная настройка сохранена.');return}
  if(!applySharedHome(result.home)){sharedNotice('Не удалось применить общий набор. Повторим при следующем обмене.');return}
  if(pending)localStorage.removeItem(sharedPendingKey);
  sharedConflict=null;sharedNotice('');
 }catch{}finally{sharedBusy=false;if(repeat)scheduleSharedHome(1000)}
}
if(privateHome){
 window.addEventListener('focus',()=>scheduleSharedHome(200));
 document.addEventListener('visibilitychange',()=>scheduleSharedHome(200));
 window.addEventListener('storage',e=>{if([sharedPendingKey,sharedCacheKey].includes(e.key))scheduleSharedHome(300)});
 window.setInterval(()=>{if(!document.hidden)void syncSharedHome()},20000);
 scheduleSharedHome(500);
}
window.SEYVEO_HOME_FAVORITES=Object.freeze({openCustomize,enterEdit,getItems:()=>[...preference.items,...visibleBusiness()],getPersonalItems:()=>preference.items.slice(),getBusinessItems:()=>visibleBusiness(),isEditing:()=>editing});
})();
