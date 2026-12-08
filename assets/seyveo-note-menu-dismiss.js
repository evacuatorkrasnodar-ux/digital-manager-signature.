/* SEYVEO Notebook · dismissible menus, 2026-11-09.
 * Existing toolbar click actions remain the single owner of opening/toggling.
 * This controller only dismisses open popovers and mirrors ARIA state.
 */
(()=>{
  'use strict';
  if(window.SEYVEO_NOTE_MENU_DISMISS)return;
  const dialog=document.getElementById('noteReviewDialog');
  if(!dialog)return;
  const items=[
    {menu:document.getElementById('svNoteAttachmentMenu'),trigger:dialog.querySelector('[data-note-tool="attachment"]')},
    {menu:document.getElementById('svNoteFormatMenu'),trigger:dialog.querySelector('[data-note-tool="heading"]')}
  ].filter(x=>x.menu&&x.trigger);
  if(!items.length)return;
  const IDLE_MS=6000;
  let timer=null;
  const openItems=()=>items.filter(x=>!x.menu.hidden);
  const aa=()=>dialog.querySelector('[data-sv-smart-tool="text"]');
  const formatOpen=()=>openItems().some(x=>x.menu.id==='svNoteFormatMenu');
  const restartTimer=()=>{clearTimer();if(!formatOpen()&&openItems().length)timer=window.setTimeout(closeMenus,IDLE_MS);};
  function clearTimer(){
    if(timer!==null){clearTimeout(timer);timer=null;}
  }
  function closeMenus(){
    clearTimer();
    for(const {menu,trigger} of items){
      if(!menu.hidden)menu.hidden=true;
      if(trigger.getAttribute('aria-expanded')!=='false')trigger.setAttribute('aria-expanded','false');
    }
    aa()?.setAttribute('aria-expanded','false');
  }
  function synchronize(){
    clearTimer();
    if(!dialog.open){closeMenus();return;}
    for(const {menu,trigger} of items){
      trigger.setAttribute('aria-expanded',String(!menu.hidden));
    }
    aa()?.setAttribute('aria-expanded',String(formatOpen()));
    restartTimer();
  }
  // The original click listeners toggle .hidden. Observe their final state
  // instead of adding competing click handlers to buttons or popover items.
  const observer=new MutationObserver(synchronize);
  for(const {menu} of items){
    observer.observe(menu,{attributes:true,attributeFilter:['hidden']});
  }
  observer.observe(dialog,{attributes:true,attributeFilter:['open']});

  // Touch/click outside closes immediately, without preventing the actual tap.
  document.addEventListener('pointerdown',event=>{
    if(!dialog.open||!openItems().length)return;
    const target=event.target;
    const inside=items.some(({menu,trigger})=>menu.contains(target)||trigger.contains(target))||aa()?.contains(target);
    if(!inside)closeMenus();
    else{
      restartTimer();
    }
  },true);

  // Keyboard users get the same behavior, without closing the entire editor.
  document.addEventListener('keydown',event=>{
    if(!dialog.open||!openItems().length)return;
    if(event.key==='Escape'){
      closeMenus();
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if(items.some(({menu})=>menu.contains(document.activeElement))){
      restartTimer();
    }
  },true);
  dialog.addEventListener('close',closeMenus);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)closeMenus();
  });
  window.SEYVEO_NOTE_MENU_DISMISS=Object.freeze({close:closeMenus,idleMs:IDLE_MS});
  synchronize();
})();


/* SEYVEO Notebook · clean summaries and dismissible list actions.
 * Keep the actual action labels: SVG-only buttons were enlarged by legacy CSS
 * and obscured other notes on iPhone. */
(()=>{
  'use strict';
  if(window.SEYVEO_NOTE_LIST_ICONS)return;
  const list=document.getElementById('notesList');
  if(!list)return;
  function upgrade(){
    for(const row of list.querySelectorAll('.sv-nb4-note')){
      // The source note retains its text, including checklist characters.
      // Only the 2-line summary in the list hides stray square glyphs.
      const summary=row.querySelector('.sv-nb4-details > p');
      if(summary&&!summary.dataset.svCleanSummary){
        const before=summary.textContent||'';
        const after=before.replace(/^[\s]*[☐☑☒□■][\s]*/gm,'').trim();
        if(after!==before)summary.textContent=after||'Список';
        summary.dataset.svCleanSummary='true';
      }
    }
  }
  function closeActions(){
    for(const row of list.querySelectorAll('.sv-nb4-note')){
      const menu=row.querySelector('.sv-nb4-actions');
      const toggle=row.querySelector('.sv-nb4-dots');
      const swipeToggle=row.querySelector('.sv-nb4-more');
      if(menu)menu.hidden=true;
      if(toggle)toggle.setAttribute('aria-expanded','false');
      if(swipeToggle)swipeToggle.setAttribute('aria-expanded','false');
    }
  }
  document.addEventListener('pointerdown',event=>{
    if(!list.contains(event.target)||!event.target.closest('.sv-nb4-actions,.sv-nb4-dots,.sv-nb4-more'))closeActions();
  },true);
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape')closeActions();
  });
  const observer=new MutationObserver(upgrade);
  observer.observe(list,{childList:true});
  window.addEventListener('seyveo:notes-open',upgrade);
  window.SEYVEO_NOTE_LIST_ICONS=Object.freeze({refresh:upgrade,close:closeActions});
  upgrade();
})();
