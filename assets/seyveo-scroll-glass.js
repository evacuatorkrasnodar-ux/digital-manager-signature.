/* SEYVEO · native scroll-under glass. One visual layer, no scroll interception. */
(()=>{
'use strict';
const ids=['seyveoCompanyDialog','seyveoQrCardDialog','seyveoContactsDialog','picturePage','svcpManagerPeople','svStaffInvitePage','svRecruitDetail','svHrInterview'];
const mounted=new WeakSet();
function register(screen){
 if(!screen||mounted.has(screen))return;
 const body=Array.from(screen.children).find(el=>el.classList.contains('sv-page-scroll'));
 if(!body)return;
 const header=Array.from(screen.children).find(el=>el.matches('header,.seyveo-passport-dialog-head'));
 if(!header)return;
 mounted.add(screen);
 const isActive=()=>screen.tagName==='DIALOG'?screen.open:!screen.hidden;
 const material=document.createElement('span');
 material.className='sv-scroll-glass-material';
 material.setAttribute('aria-hidden','true');
 header.prepend(material);
 header.classList.add('sv-scroll-glass-head');
 let paintFrame=0,measureFrame=0;
 const scheduleMeasure=()=>{
  if(measureFrame)return;
  measureFrame=requestAnimationFrame(()=>{measureFrame=0;measure()});
 };
 const measure=()=>{
  if(!isActive())return;
  const mode=getComputedStyle(body).display;
  if(mode==='contents'||mode==='none'){
   screen.classList.remove('sv-scroll-glass-ready');
   return;
  }
  const style=getComputedStyle(header);
  const gap=Math.max(0,parseFloat(style.marginBottom)||0);
  const height=header.getBoundingClientRect().height;
  if(height<=0)return;
  const overlap=Math.ceil(height+gap);
  const underlap=overlap+'px',tail=Math.max(12,gap+10)+'px';
  if(screen.style.getPropertyValue('--sv-scroll-underlap')!==underlap)screen.style.setProperty('--sv-scroll-underlap',underlap);
  if(screen.style.getPropertyValue('--sv-scroll-glass-tail')!==tail)screen.style.setProperty('--sv-scroll-glass-tail',tail);
  screen.classList.add('sv-scroll-glass-ready');
  paint();
 };
 const paint=()=>{
  if(paintFrame){cancelAnimationFrame(paintFrame);paintFrame=0;}
  if(!isActive())return;
  const progress=String(Math.max(0,Math.min(1,body.scrollTop/12)));
  if(screen.style.getPropertyValue('--sv-scroll-glass-opacity')!==progress)
   screen.style.setProperty('--sv-scroll-glass-opacity',progress);
 };
 body.addEventListener('scroll',()=>{
  if(!paintFrame)paintFrame=requestAnimationFrame(()=>{paintFrame=0;paint()});
 },{passive:true});
 new MutationObserver(()=>{if(isActive())scheduleMeasure()})
  .observe(screen,{attributes:true,attributeFilter:['open','hidden','data-sv-company-mode','data-sv-company-filled']});
 if(typeof ResizeObserver==='function')new ResizeObserver(scheduleMeasure).observe(header);
 window.addEventListener('resize',scheduleMeasure,{passive:true});
 if(isActive())measure();
}
function init(){for(const id of [...ids,'svStaffProfile'])register(document.getElementById(id));}
window.SEYVEO_SCROLL_GLASS=Object.freeze({register});
init();
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
})();

/* Native scrolling: no document-wide wheel interception or scrollport masks.
   The floating dock itself supplies the glass material. */

/* Approved Avatar header: one measured glass surface for existing native
   scrollports, without moving controls, replacing handlers, or intercepting
   touch/wheel. Reuse the layout at rest; extend only the existing scrollport. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const light=()=>document.documentElement.dataset.theme==='light'&&!window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
 const number=value=>parseFloat(value)||0;
 const visible=el=>!!el&&!el.hidden&&el.getClientRects().length>0;
 const configs=[
  ['svWorkShell',root=>{
   const mode=root.dataset.active;
   if(root.dataset.sharedWork!=='true')return null;
   // All Tasks uses the same approved Avatar pinned header. Keep the live
   // search input above the glass and the existing results list underneath.
   if(mode==='personal'&&root.dataset.taskToolMode==='all'){
    return {port:root.querySelector('#svAllTasksView:not([hidden]) > .sv-tool-results'),controls:[root.querySelector('seyveo-work-head'),$('svAllTasksTabs'),root.querySelector('#svAllTasksView > .sv-tool-input:not([hidden])'),$('svTaskSelectionHead')]};
   }
   if(!['notes','wallet','business'].includes(mode))return null;
   const port=mode==='notes'?root.querySelector('#notesDialog[open] > #notesList.sv-note-clean-list:not(.is-empty)'):mode==='wallet'?root.querySelector('#seyveoPayDialog[open]'):root.querySelector('#unifiedBusinessTasksView:not([hidden])');
   const controls=[root.querySelector('seyveo-work-head'),$('svWorkTabs'),mode==='notes'?$('svNotebookCreateTiles'):mode==='wallet'?root.querySelector('.syp-view-switch'):null,mode==='notes'?$('svNotebookCategories'):null,mode==='notes'?$('svNotebookListTools'):null];
   return {port,controls};
  }],
  ['svcpWorkChatScreen',root=>{
   if(root.dataset.view!=='inbox'||root.classList.contains('svcp-history-screen-open'))return null;
   return {port:$('svcpConversationList'),controls:[root.querySelector('.svcp-work-chat-header'),$('svcpChatFilters'),$('svcpDirectorySearchBar')]};
  }],
  ['sayviSurfacePage',root=>{
   if(root.dataset.svSubject!=='contract'||!['archive','flow'].includes(root.dataset.svDocView))return null;
   const scope=root.querySelector(':scope > #svDocArchiveScope');
   const head=root.querySelector(':scope > .sv-deep-top');
   if(!scope||!head)return null;
   return {port:$('sayviSurfaceBody'),controls:[head,scope],documentArchive:true};
  }],
  ['svcpManagerPeople',root=>{
   if(!root.open)return null;
   const sticky=root.querySelector('.sv-staff-pinned-tabs');
   if(!sticky)return null;
   return {port:$('svcpManagerPeopleScroll'),controls:[root.querySelector('.sv-staff-head'),sticky],sticky};
  }]
 ];
 const mounted=new WeakSet();
 function mount(root,config){
  if(!root||mounted.has(root))return;
  mounted.add(root);
  const glass=document.createElement('span');
  glass.className='sv-full-header-material';glass.setAttribute('aria-hidden','true');root.prepend(glass);
  let frame=0,lastPort=null,lastControls=[],lastPass=[],lastSticky=null;
  const observed=new WeakSet();
  const resize=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
  function watch(el){if(el&&resize&&!observed.has(el)){observed.add(el);resize.observe(el)}}
  function clear(){
   root.classList.remove('sv-full-glass-ready','sv-full-glass-static-root');
   lastPort?.removeAttribute('data-sv-full-glass-port');
   lastSticky?.removeAttribute('data-sv-full-glass-sticky');
   lastControls.forEach(el=>el.removeAttribute('data-sv-full-glass-control'));
   lastPass.forEach(el=>el.removeAttribute('data-sv-full-glass-pass'));
   lastPort=null;lastControls=[];lastPass=[];lastSticky=null;
  }
  function schedule(){if(document.hidden||frame)return;if(!lastPort&&!visible(root))return;frame=requestAnimationFrame(()=>{frame=0;if(!document.hidden)measure()})}
  document.addEventListener('visibilitychange',()=>{if(document.hidden){if(frame)cancelAnimationFrame(frame);frame=0}else schedule()});
  function measure(){
   const oldPort=lastPort,oldTop=oldPort?.scrollTop||0;
   clear();
   if(!light()||!visible(root))return;
   const target=config(root);
   const port=target?.port,sticky=target?.sticky;
   if(!port||!root.contains(port)||!visible(port))return;
   const style=getComputedStyle(port);
   if(!/^(auto|scroll|overlay)$/.test(style.overflowY)||port.clientHeight<=0)return;
   const controls=target.controls.filter(el=>visible(el)&&root.contains(el));
   if(!controls.length||(target.documentArchive&&controls.length!==2))return;
   const rect=root.getBoundingClientRect(),scroll=port.getBoundingClientRect();
   // Work lives inside an app with a real top/safe-area inset. Extend the
   // material AND the existing scrollport through that strip, without
   // moving controls or deleting the safe-area spacing.
   const app=(root.id==='svWorkShell'||target.documentArchive)&&root.parentElement?.classList.contains('app')?root.parentElement:null;
   const topGap=app?Math.max(0,Math.min(Math.round(rect.top-app.getBoundingClientRect().top),Math.ceil(number(getComputedStyle(app).paddingTop)))):0;
   const overlap=Math.max(0,Math.round(scroll.top-rect.top))+topGap;
   root.style.setProperty('--sv-full-glass-top-gap',topGap+'px');
   const pinnedTop=sticky?number(getComputedStyle(sticky).top):0;
   const bottom=Math.max(scroll.top,...controls.map(el=>el.getBoundingClientRect().bottom),sticky?scroll.top+pinnedTop+sticky.offsetHeight:0);
   if(target.documentArchive){
    const capsule=controls[1].querySelector('.sv-doc-switch');
    root.style.setProperty('--sv-doc-glass-edge',Math.max(0,(capsule||controls[1]).getBoundingClientRect().bottom-rect.top)+'px');
   }
   if(bottom<=rect.top||overlap>rect.height*.8||bottom-rect.top>rect.height*.8)return;
   root.style.setProperty('--sv-full-glass-overlap',overlap+'px');
   root.style.setProperty('--sv-full-glass-margin',(number(style.marginTop)-overlap)+'px');
   root.style.setProperty('--sv-full-glass-padding',(number(style.paddingTop)+overlap)+'px');
   root.style.setProperty('--sv-full-glass-scroll-padding',(number(style.scrollPaddingTop)+overlap)+'px');
   root.style.setProperty('--sv-full-glass-height',Math.ceil(bottom-rect.top)+'px');
   // Wallet material ends at the actual shared capsule, not the scrollport
   // start or its lower decorative fade. Recompute on existing resize events.
   const walletTabs=root.id==='svWorkShell'&&root.dataset.active==='wallet'?controls.find(el=>el.id==='svWorkTabs'):null;
   if(walletTabs)root.style.setProperty('--sv-wallet-glass-edge',Math.max(0,walletTabs.getBoundingClientRect().bottom-rect.top)+'px');
   else root.style.removeProperty('--sv-wallet-glass-edge');
   // All Tasks: the optical edge is the real capsule's lower border,
   // not the scrollport start, its padding or the optional search field.
   const allTasksTabs=root.id==='svWorkShell'&&root.dataset.taskToolMode==='all'?(controls.find(el=>el.id==='svTaskSelectionHead')||controls.find(el=>el.id==='svAllTasksTabs')):null;
   if(allTasksTabs)root.style.setProperty('--sv-all-tasks-glass-edge',Math.max(0,allTasksTabs.getBoundingClientRect().bottom-rect.top)+'px');
   else root.style.removeProperty('--sv-all-tasks-glass-edge');
   root.style.setProperty('--sv-full-glass-sticky-top',(pinnedTop+overlap)+'px');
   if(getComputedStyle(root).position==='static')root.classList.add('sv-full-glass-static-root');
   port.setAttribute('data-sv-full-glass-port',sticky?'sticky':'plain');lastPort=port;
   for(let el=port.parentElement;el&&el!==root;el=el.parentElement){el.setAttribute('data-sv-full-glass-pass','');lastPass.push(el)}
   controls.forEach(el=>{el.setAttribute('data-sv-full-glass-control','');watch(el)});lastControls=controls;
   if(sticky){sticky.setAttribute('data-sv-full-glass-sticky','');lastSticky=sticky}
   root.classList.add('sv-full-glass-ready');
   if(oldPort===port&&port.scrollTop!==oldTop)port.scrollTop=oldTop;
   paintFull();
  }
  // At the original scroll offset there is no separate coloured strip.
  // Fade in the existing measured material only when content enters it.
  function paintFull(){if(lastPort)root.style.setProperty('--sv-full-glass-opacity',String(Math.max(0,Math.min(1,lastPort.scrollTop/12))))}
  root.addEventListener('scroll',e=>{if(e.target===lastPort)paintFull()},{capture:true,passive:true});
  watch(root);
  new MutationObserver(schedule).observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','open','data-active','data-shared-work','data-task-tool-mode','data-view','data-sv-subject','data-sv-doc-view']});
  new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  window.addEventListener('resize',schedule,{passive:true});
  const media=window.matchMedia('(prefers-reduced-transparency: reduce)');if(media.addEventListener)media.addEventListener('change',schedule);
  schedule();
 }
 function init(){configs.forEach(([id,config])=>mount($(id),config))}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
 window.addEventListener('load',init,{once:true});
})();

/* Seamless shared headers: the existing title stays in its native flow.
   Only its decorative frost layer responds to the actual scroll offset.
   Separate scrollports do not paint glass over empty canvas. */
(()=>{
 'use strict';
 const selectors=[
  '#sayviMusicPage.sv-vinyl-ready:not([data-music-view=home],[data-music-view=player],.sv-pl-editor-open)>header.sv-music-head',
  '#sayviMusicCollection:is([data-vq=page],[data-vq=favorites]):not([hidden])>.sv-collection-head',
  '#svGlobalSearch.sv-search-jade .sv-jade-head',
  '#lifePage>.life-heading','#managePage>.manage-heading','#manageOverview>.manage-heading','#calendarPage>.calendar-header','#manageThemeScreen>.manage-theme-head',
  '#sayviVideoPage>.sv-video-header','#svMusicSourcesPanel>.sv-sources-head','#svWatchHub>header',
  '#seyveoAccountDialog>.seyveo-account-head','#svStaffInvitePage>.sv-recruit-head','#svRecruitDetail>.sv-recruit-head','#svHrInterview>.sv-recruit-head',
  '#sypCurrencyScreen>.syp-fx-head','#sypGoalsScreen>.syp-goals-head','#sypReceiptsScreen>.syp-module-head','#sypPaymentsScreen>.syp-module-head','#sypFamilyBudgetScreen>.syp-module-head','#sypDebtsScreen>.syp-module-head','#sypCalculatorScreen>.syp-module-head','#sypAnalyticsScreen>.syp-module-head',
  '#picturePage:not(.sv-scroll-glass-ready)>.picture-head',
  '#svWorkShell:not(.sv-full-glass-ready)>seyveo-work-head',
  '#sayviSurfacePage:not(.sv-full-glass-ready):not([data-sv-subject=mail])>.sv-deep-top',
  '#svcpWorkChatScreen:not(.sv-full-glass-ready)>.svcp-work-chat-header',
  '#svcpManagerPeople:not(.sv-full-glass-ready,.sv-scroll-glass-ready)>.sv-staff-head',
  '#svTaskPlaceViewer .sv-place-map-header','#sayviMusicSourcesDialog .sv-sources-head',
  '#seyveoContactsDialog:not(.sv-scroll-glass-ready)>.sv-phonebook-toolbar',
  '.sv-note-reader-header','.sv-paper-top'
 ].join(',');
 const pickerSelector='#sayviMusicCollection[data-vq=picker]:not([hidden])>.sv-queue-picker-panel[data-sv-shared-library-picker="1"]';
 const records=new Map();
 let frame=0;
 const visible=el=>!!el&&el.isConnected&&el.getClientRects().length>0&&!el.closest('[hidden],dialog:not([open])');
 const portLike=el=>el instanceof HTMLElement&&/^(auto|scroll|overlay)$/.test(getComputedStyle(el).overflowY);
 const phase=top=>String(Math.max(0,Math.min(1,top/12)));
 function paint(record,top){const value=phase(top);if(record.head.style.getPropertyValue('--sv-header-opacity')!==value)record.head.style.setProperty('--sv-header-opacity',value)}
 function rootFor(head){return head.closest('#sayviMusicPage,#sayviMusicCollection,#svGlobalSearch,#lifePage,#managePage,#calendarPage,#manageThemeScreen,#picturePage,#svWorkShell,#sayviSurfacePage,#svcpWorkChatScreen,#svcpManagerPeople,#svTaskPlaceViewer,#sayviMusicSourcesDialog,#seyveoContactsDialog,dialog')||head.parentElement}
 function overlapping(record,port){
  if(!portLike(port)||port.scrollHeight<=port.clientHeight+1||!visible(port))return false;
  if(port.contains(record.head))return ['sticky','fixed'].includes(getComputedStyle(record.head).position);
  if(!record.root.contains(port))return false;
  const h=record.head.getBoundingClientRect(),p=port.getBoundingClientRect();
  return p.top<h.bottom-6&&p.bottom>h.top+6&&p.right>h.left&&p.left<h.right&&p.width>=h.width*.55;
 }
 function findPort(record){
  for(let el=record.head.parentElement;el;el=el.parentElement){
   if(overlapping(record,el))return el;
   if(el===record.root)break;
  }
  if(record.port&&overlapping(record,record.port))return record.port;
  // Documents deliberately retired its duplicate scope capsule. Its existing
  // content port now scrolls under the canonical header, just as in Mail.
  if(record.root.id==='sayviSurfacePage'&&record.root.dataset.svSubject==='contract'){
   const documentsPort=record.root.querySelector(':scope > #sayviSurfaceBody');
   if(overlapping(record,documentsPort))return documentsPort;
  }
  // Only inspect native measured/scroller nodes, not every artwork tile.
  for(const port of record.root.querySelectorAll('.sv-page-scroll,[data-sv-full-glass-port],.sv-queue-picker-results,#svMusicLibraryTracks,#svMusicHistoryTracks,#svMusicReplayResults,#svMusicPodcasts')){
   if(overlapping(record,port))return port;
  }
  return null;
 }
 function remove(record){
  record.material?.remove();record.head.removeAttribute('data-sv-blended-header');record.head.removeAttribute('data-sv-blend-static');
  record.head.style.removeProperty('--sv-header-opacity');records.delete(record.head)
 }
 function scan(){
  frame=0;
  if(document.hidden)return;
  const heads=[...document.querySelectorAll(selectors)].filter(visible);
  for(const [head,record] of records)if(!heads.includes(head))remove(record);
  for(const head of heads){
   let record=records.get(head);
   if(!record){
    const position=getComputedStyle(head).position;
    const material=position==='static'?null:document.createElement('span');
    head.setAttribute('data-sv-blended-header','');
    if(material){material.className='sv-seamless-header-material';material.setAttribute('aria-hidden','true');head.append(material)}
    record={head,material,root:rootFor(head),port:null};records.set(head,record);
   }
   record.root=rootFor(head);record.port=findPort(record);paint(record,record.port?.scrollTop||0);
  }
  for(const picker of document.querySelectorAll(pickerSelector)){
   const result=picker.querySelector(':scope > .sv-queue-picker-results');
   if(result)picker.style.setProperty('--sv-header-opacity',phase(result.scrollTop));
  }
 }
 function schedule(){if(!frame&&!document.hidden)frame=requestAnimationFrame(scan)}
 document.addEventListener('scroll',e=>{
  const port=e.target;if(!(port instanceof HTMLElement))return;
  const picker=port.closest(pickerSelector);
  if(picker&&port.classList.contains('sv-queue-picker-results'))picker.style.setProperty('--sv-header-opacity',phase(port.scrollTop));
  for(const record of records.values()){
   if(record.port===port||overlapping(record,port)){record.port=port;paint(record,port.scrollTop)}
  }
 },{capture:true,passive:true});
 function init(){
  scan();new MutationObserver(changes=>{
   if(changes.some(change=>change.type==='attributes'||[...change.addedNodes,...change.removedNodes].some(node=>node instanceof Element&&(node.matches(selectors)||node.matches(pickerSelector)||node.querySelector(selectors)||node.querySelector(pickerSelector)))))schedule();
  }).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','open','data-music-view','data-vq','data-active','data-view','data-sv-subject','data-sv-doc-view']});
  // Measured controllers can claim a header on their next animation frame.
  // Observe only their roots so a legacy and a new material never coexist.
  const ownership=new MutationObserver(schedule);
  for(const root of document.querySelectorAll('#sayviMusicPage,#svWorkShell,#svcpWorkChatScreen,#sayviSurfacePage,#svcpManagerPeople,#picturePage,#seyveoContactsDialog,#svGlobalSearch'))ownership.observe(root,{attributes:true,attributeFilter:['class']});
 }
 document.addEventListener('seyveo:music-view',schedule);
 document.addEventListener('visibilitychange',schedule);
 window.addEventListener('hashchange',schedule,{passive:true});window.addEventListener('resize',schedule,{passive:true});window.addEventListener('pageshow',schedule,{passive:true});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

/* Existing settings pages with a direct Back and title used to have no
   shared titlebar at all. Move only those two original nodes into a single
   native sticky header; listeners and accessibility labels stay intact. */
(()=>{
 const pairs=[['seyveoCleanDetail','seyveoCleanTitle'],['manageConnectionsDialog','manageConnectionsTitle'],['manageDataDialog','manageDataTitle'],['manageRoadmapDialog','manageRoadmapTitle'],['seyveoStudioDialog','seyveoStudioTitle'],['seyveoSmartHomeDialog','seyveoSmartHomeDialogTitle']];
 function init(){
  for(const [id,titleId] of pairs){
   const root=document.getElementById(id),title=document.getElementById(titleId);
   if(!root||!title||title.parentElement!==root||root.querySelector(':scope>.sv-chrome-direct-head'))continue;
   const back=root.querySelector(':scope>.seyveo-dialog-close,:scope>#seyveoCleanBack');
   if(!back)continue;
   const row=document.createElement('header');row.className='sv-chrome-direct-head';
   root.insertBefore(row,back);row.append(back,title);
  }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

/* Native second-level list navigation. The music count/sort row uses the
   same scroll-under behavior as the mail inbox. No wheel/touch interception. */
(()=>{
 function init(){
  const page=document.getElementById('sayviMusicPage');if(!page)return;
  const primary=page.querySelector(':scope>.sv-music-head'),library=page.querySelector('#svMusicLibrary');
  const controls=library?.querySelector(':scope>.sv-library-collection');if(!primary||!controls)return;
  let frame=0;
  function paint(){
   frame=0;
   // Same actual scroll threshold as Mail: the primary navigation glass
   // belongs to the Music scroller, not the last detected inner shelf.
   const deep=!page.hidden&&!['home','player'].includes(page.dataset.musicView)&&!page.classList.contains('sv-pl-editor-open');
   page.classList.toggle('sv-music-chrome-scrolled',deep&&page.scrollTop>2);
   const enabled=!page.hidden&&page.dataset.musicView==='library'&&!page.matches('.sv-music-bulk,.sv-bulk-entry,.sv-pl-detail-open,.sv-pl-editor-open,.sv-pl-picker-open')&&!library.matches('.sv-library-overview-active,.sv-library-playlists-active')&&controls.getClientRects().length;
   if(!enabled){page.classList.remove('sv-library-controls-pinned');return;}
   const top=primary.offsetHeight||60,offset=top+'px';
   if(page.style.getPropertyValue('--sv-list-nav-top')!==offset)page.style.setProperty('--sv-list-nav-top',offset);
   const p=page.getBoundingClientRect(),c=controls.getBoundingClientRect();
   page.classList.toggle('sv-library-controls-pinned',page.scrollTop>1&&c.top<=p.top+top+1.5);
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(paint)}
  page.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule,{passive:true});
  document.addEventListener('seyveo:music-view',schedule);
  const state=new MutationObserver(schedule);
  state.observe(page,{attributes:true,attributeFilter:['hidden','class','data-music-view']});
  state.observe(library,{attributes:true,attributeFilter:['hidden','class']});
  if(typeof ResizeObserver==='function'){const dimensions=new ResizeObserver(schedule);dimensions.observe(primary);dimensions.observe(controls);}
  schedule();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
