/* SEYVEO · One real dock in full-screen workspaces.
 * Modal dialogs are in the browser top layer. The original dock must move
 * into the active workspace to remain accessible. Never duplicate the dock.
 * Compact alerts remain modal and may temporarily obscure navigation.
 */
(()=>{
'use strict';
const dock=document.querySelector('footer.dock');
if(!dock||window.SEYVEO_DOCK_CONTINUITY)return;
const WORKSPACES=new Set([
 'calendarSpaceDialog','seyveoSmartHomeDialog','seyveoContactsDialog','seyveoFamilyDialog',
 // Notebook is a stable non-modal page. Its editors render above the
 // original dock without physically reparenting it during transitions.
 'calendarEventDialog','personalTaskDialog','manageRoadmapDialog',
 'manageConnectionsDialog','manageDataDialog','assistantChatHistoryDialog',
 'homeWidgetsManageDialog','seyveoAccountDemo','seyveoPulseDialog','seyveoStudioDialog',
 'svcpManagerPeople','svStaffProfile','svRecruitDetail','svHrInterview','seyveoCompanyDialog','seyveoQrCardDialog','seyveoAvatarDialog','homeWidgetDetails',
 'pictureBreakdownDialog','assistantQuickSettings','onboardDialog','seyveoPayDialog'
]);
const ROUTES=new Set(['navHome','navTasks','navPicture','navManage','assistantButton']);
// Reuse the canonical four-square glyph on the existing My World button
// when a full-screen phonebook is open. No second button or navigation.
const worldButton=document.getElementById('navPicture');
const gridGlyph=document.querySelector('#navControl>svg')?.cloneNode(true);
if(worldButton&&gridGlyph){gridGlyph.classList.add('sv-contact-grid-glyph');gridGlyph.setAttribute('aria-hidden','true');worldButton.append(gridGlyph);}
const origin=document.createComment('SEYVEO original dock location');
dock.parentNode.insertBefore(origin,dock);
let order=[];
let current=null;
const isWorkspace=el=>el?.tagName==='DIALOG'&&WORKSPACES.has(el.id);
function update(preferred){
 order=order.filter(el=>el.isConnected&&el.open&&isWorkspace(el));
 for(const item of document.querySelectorAll('dialog[open]')){
  if(isWorkspace(item)&&!order.includes(item))order.push(item);
 }
 if(isWorkspace(preferred)&&preferred.isConnected&&preferred.open){order=order.filter(el=>el!==preferred);order.push(preferred);}
 const next=order[order.length-1]||null;
 if(next===current&&dock.parentNode===(next||origin.parentNode))return;
 if(next){
  next.appendChild(dock);
  next.classList.add('seyveo-dock-host');
 }else if(origin.isConnected){
  origin.parentNode.insertBefore(dock,origin.nextSibling);
 }
 if(current&&current!==next)current.classList.remove('seyveo-dock-host');
 current=next;
 dock.toggleAttribute('data-contact-dock',next?.id==='seyveoContactsDialog');
}
const watch=new MutationObserver(records=>{
 for(const record of records){
  const el=record.target;
  if(!isWorkspace(el))continue;
  order=order.filter(x=>x!==el);
  if(el.open)order.push(el);
 }
 update();
});
watch.observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['open']});
// Keep the existing navigation button handlers. Before a destination click,
// close open full-screen dialogs so routing is not blocked by their top layer.
// In music mode the outer four buttons are player controls: leave them alone.
dock.addEventListener('click',event=>{
 const button=event.target.closest?.('button');
 if(!button||!ROUTES.has(button.id))return;
 if(dock.classList.contains('seyveo-music-dock')&&button.dataset.svMusicAction)return;
 // The original smart magnifier can search this real local directory
 // without closing the native top-layer workspace or adding a second bar.
 if(button.id==='navManage'&&current?.id==='seyveoContactsDialog'&&current.open){
  event.preventDefault();event.stopImmediatePropagation();
  const search=window.SEYVEO_GLOBAL_SEARCH;
  if(search?.isOpen?.()){search.close({restoreFocus:true});return;}
  if(window.SEYVEO_CONTACTS?.canSearch?.())search?.open?.({scope:'contacts',studioDialog:current,source:button});
  else window.SEYVEO_CONTACTS?.searchBlocked?.();
  return;
 }
 const visible=order.filter(d=>d.open);
 if(!visible.length)return;
 for(const dialog of [...visible].reverse())if(dialog.open)dialog.close();
 update();
},true);
document.addEventListener('close',event=>{
 if(isWorkspace(event.target))update();
},true);
window.SEYVEO_DOCK_CONTINUITY=Object.freeze({
 refresh:update,
 isPortaled:()=>!!current,
 workspace:()=>current?.id||null
});
update();
})();
