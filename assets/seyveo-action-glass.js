/* SEYVEO · semantic glass for explicit text actions.
 * No geometry, click handlers, icons, menus, dock, or segmented controls. */
(()=>{
 'use strict';
 if(window.SEYVEO_ACTION_GLASS)return;
 window.SEYVEO_ACTION_GLASS=true;
 const labels={
  'сохранить':'primary','сохранить график':'primary','сохранить перерыв':'primary',
  'сохранить контакт':'primary','сохранить здесь':'primary','сохранить ссылку':'primary',
  'сохранить изменения':'primary','подтвердить и сохранить сведения':'primary',
  'сбросить':'neutral','сброс':'neutral','сбросить фильтры':'neutral',
  'сбросить настройки':'neutral','отмена':'neutral','отменить':'neutral',
  'удалить':'danger','удалить контакт':'danger','удалить выбранное':'danger',
  'удалить выбранные':'danger','удалить запись':'danger'
 };
 const excluded='#calendarSpaceDialog[data-space="health"] #calendarBpQuickForm,#svCabinetDialog,.sv-doc-scanner-exit,.sv-queue-picker-panel,.sv-bulk-selection-capsule,.sv-bulk-selection-head,footer.dock,.sv-newdock-button,[role="menu"],[role="menuitem"],[role="listbox"],[role="tablist"],.svcp-attach-menu,.svcp-bubble,.sv-editor-capsule,.sv-paper-tools,.sv-note-tool-row,.sv-tool-filters,.sv-mail-account-switch,.sv-nav-back,.sv-nav-arrow,.sv-header-material-circle,.svcp-call-actions,.svcp-clean-surface,[class*="context-menu"],[class*="context-actions"],[class*="dropdown-menu"],[class*="popover"],[class*="action-menu"]';
 function mark(b){
  if(!b||!b.matches('button'))return;
  const name=b.textContent.replace(/\s+/g,' ').trim().toLocaleLowerCase('ru-RU');
  const eligible=!b.closest(excluded)&&!b.hasAttribute('aria-pressed')&&!b.hasAttribute('aria-selected')&&!b.hasAttribute('aria-expanded')&&!b.querySelector('svg,img,canvas')&&!b.matches('[role="tab"],[role="menuitem"]');
  const kind=eligible?(b.matches('#svTaskActionCapsule > .sv-task-all')?'neutral':labels[name]||(/^удалить\s*\(\d+\)$/.test(name)?'danger':null)):null;
  if(kind){if(b.dataset.svActionGlass!==kind)b.dataset.svActionGlass=kind}
  else if(b.hasAttribute('data-sv-action-glass'))b.removeAttribute('data-sv-action-glass');
 }
 function scan(root){
  if(root.nodeType===1){mark(root.closest('button'));root.querySelectorAll('button').forEach(mark)}
  else if(root.nodeType===3)mark(root.parentElement?.closest('button'));
 }
 function init(){
  document.querySelectorAll('button').forEach(mark);
  const observer=new MutationObserver(records=>{
   for(const m of records){
    if(m.type==='characterData')scan(m.target);
    else{
     mark(m.target.nodeType===1?m.target.closest('button'):null);
     for(const n of m.addedNodes)scan(n);
    }
   }
  });
  observer.observe(document.body,{childList:true,subtree:true,characterData:true});
 }
 if(document.body)init();else document.addEventListener('DOMContentLoaded',init,{once:true});
})();


/* SEYVEO · Flat adaptive glyph standard. Shared navigation and tool rails only.
   Semantic actions, color swatches, input controls, logos and badges are untouched. */
(()=>{
'use strict';
function init(){
 if(document.getElementById('svFlatGlyphStandard'))return;
 const style=document.createElement('style');style.id='svFlatGlyphStandard';
 const dock='html:root[data-theme] body footer.dock.sv-shared-dock';
 const nav=dock+' > :is(#navHome,#navTasks,#navPicture,#navManage)';
 const music=dock+'.seyveo-music-dock.sv-music-navigation-only > .sv-music-nav-only > button';
 const health='html:root[data-theme] body dialog#calendarSpaceDialog.cal-space-dialog[open][data-space="health"] > footer.dock.sv-shared-dock .sv-health-dock-tab';
 const notes='html:root[data-theme] body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open]:not(.sv-note-keyboard-open) .sv-note-bottom .sv-note-tool-row.sv-shared-dock > .sv-note-tools-compact > button';
 const ink='html:root[data-theme] body #notePaperDialog.sv-paper-studio[open] .sv-paper-top #svPaperNewDock > button.sv-newdock-button';
 const editor='html:root[data-theme] body :is(.sv-pdf-markup,.sv-doc-studio) .sv-editor-capsule > button';
 const player='html:root.sv-music-player-open[data-theme] body #sayviMusicPage[data-music-view="player"]';
 const rules=[
 ':root{--sv-dock-master-ink:#34495a;--sv-flat-glyph:#34495a;--sv-flat-active:#1265b8}',
 ':root[data-theme="dark"]{--sv-dock-master-ink:#fff;--sv-flat-glyph:#fff;--sv-flat-active:#8ed0ff}',
 dock+'.sv-dock-selection-ready > .sv-dock-active-indicator,'+dock+' > .sv-dock-active-indicator{opacity:0!important;visibility:hidden!important;box-shadow:none!important}',
 nav+':not(:disabled):is(.active,.sv-dock-nav-press,.sv-nav-feedback,:active),'+[music,health,notes,ink,editor].map(x=>x+':not(:disabled):is([aria-pressed="true"],[aria-expanded="true"],[data-sv-active="true"],:active)').join(',')+'{background:transparent!important;background-image:none!important;box-shadow:none!important;border-color:transparent!important;transform:none!important}',
 [music,health,editor].map(x=>x+':is([aria-pressed="true"],[aria-expanded="true"],:active)::before').join(',')+'{background:none!important;box-shadow:none!important;border:0!important;opacity:0!important}',
 [nav,music,health,notes,ink].map(x=>x+':not(:disabled):not([aria-disabled="true"]) > svg').join(',')+'{opacity:1!important;filter:none!important;color:var(--sv-flat-glyph)!important}',
 dock+' > :is(#navHome#navHome,#navTasks#navTasks,#navPicture#navPicture):is(.active,.sv-dock-nav-press) > svg,'+dock+' > :is(#navHome#navHome,#navTasks#navTasks,#navPicture#navPicture):is(.active,.sv-dock-nav-press) > svg [stroke]:not([stroke="none"]){color:var(--sv-flat-active)!important;stroke:var(--sv-flat-active)!important}',
 [music,health,notes,ink,editor].map(x=>x+':not(:disabled):is([aria-pressed="true"],[aria-expanded="true"],[data-sv-active="true"]) > svg').join(',')+'{color:var(--sv-flat-active)!important}',
 player+'{--sv-player-flat-ink:#fff;--sv-player-flat-active:#8ed0ff}',
 player+' :is(.sv-music-controls,.sv-now-tools) > button:not(:disabled),'+player+' .sv-music-track-bar > :is(#sayviMusicFavorite,#svNowMore):not(:disabled){background:transparent!important;background-image:none!important;box-shadow:none!important;border-color:transparent!important;transform:none!important;color:var(--sv-player-flat-ink)!important}',
 player+' :is(.sv-music-controls,.sv-now-tools) > button:not(:disabled) > svg,'+player+' .sv-music-track-bar > :is(#sayviMusicFavorite,#svNowMore):not(:disabled) > svg{color:inherit!important;opacity:1!important;filter:none!important}',
 player+' .sv-now-tools > button[aria-pressed="true"],'+player+' #sayviMusicFavorite[aria-pressed="true"]{color:var(--sv-player-flat-active)!important}',
 '@media(prefers-reduced-motion:reduce){'+nav+' > svg,'+music+' > svg{transition:none!important}}'
 ];
 style.textContent=rules.join('\n');document.head.append(style);
 // Reuse the already computed album palette; no continuous image sampling.
 const page=document.getElementById('sayviMusicPage');
 if(!page)return;
 const linear=c=>{c/=255;return c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)};
 let last='';
 function syncPalette(){
  const raw=page.classList.contains('sv-music-cover-palette')?page.style.getPropertyValue('--sv-cover-tint-bottom'):'';
  if(raw===last)return;last=raw;
  const rgb=raw.match(/[\d.]+/g)?.slice(0,3).map(Number);
  const light=rgb?.length===3&&(.2126*linear(rgb[0])+.7152*linear(rgb[1])+.0722*linear(rgb[2]))>.34;
  page.style.setProperty('--sv-player-flat-ink',light?'#34495a':'#ffffff');
  page.style.setProperty('--sv-player-flat-active',light?'#1265b8':'#8ed0ff');
 }
 new MutationObserver(syncPalette).observe(page,{attributes:true,attributeFilter:['class','style']});syncPalette();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
