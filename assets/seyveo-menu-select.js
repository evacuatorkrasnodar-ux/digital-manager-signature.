/* Opt-in listbox using the shared SEYVEO popup material.
   The original select remains the only source of form state and serialization. */
(()=>{
'use strict';
let serial=0,active=null;
function mount(select,{host=select?.closest('dialog')||document.body}={}){
 if(!select||select.multiple||select.size>1||!host)return null;
 const uid='sv-select-menu-'+(++serial);
 const make=(tag,cls)=>Object.assign(document.createElement(tag),{className:cls});
 const name=select.getAttribute('aria-label')||select.labels?.[0]?.textContent.trim()||'Выбор';
 const trigger=make('button','sv-menu-select-trigger');trigger.type='button';
 const value=make('span','sv-menu-select-value');
 const arrow=document.createElementNS('http://www.w3.org/2000/svg','svg');
 arrow.setAttribute('viewBox','0 0 16 16');arrow.setAttribute('aria-hidden','true');
 arrow.innerHTML='<path d="m3.5 6 4.5 4.5L12.5 6"/>';
 trigger.append(value,arrow);
 trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-controls',uid);
 select.after(trigger);select.hidden=true;
 const popup=make('div','sv-menu-surface sv-menu-select-popup');popup.hidden=true;
 if(host!==document.body)popup.dataset.local='true';
 const title=make('strong','sv-menu-select-heading');title.textContent=name;
 const list=make('div','sv-menu-select-list');list.id=uid;list.setAttribute('role','listbox');list.setAttribute('aria-label',name);
 popup.append(title,list);host.append(popup);
 let rows=[],focusIndex=0;
 function refresh(){
  value.textContent=select.selectedOptions[0]?.label||'';
  trigger.setAttribute('aria-label',value.textContent?name+': '+value.textContent:name);
  trigger.disabled=select.disabled;trigger.setAttribute('aria-expanded',String(!popup.hidden));
  if(trigger.disabled&&!popup.hidden)close();
 }
 function position(){
  if(popup.hidden)return;
  if(!trigger.getClientRects().length||(host.tagName==='DIALOG'&&!host.open)){close();return}
  const v=window.visualViewport;
  const left=v?.offsetLeft||0,top=v?.offsetTop||0;
  const right=left+(v?.width||window.innerWidth),end=top+(v?.height||window.innerHeight);
  const local=host!==document.body?host.getBoundingClientRect():{left:0,top:0,right,end};
  const bounds={left:Math.max(left,local.left)+12,right:Math.min(right,local.right)-12,
   top:Math.max(top,local.top)+8,bottom:Math.min(end,local.bottom??end)-8};
  const t=trigger.getBoundingClientRect();
  if(t.bottom<=bounds.top||t.top>=bounds.bottom||bounds.right<=bounds.left){close();return}
  const below=bounds.bottom-t.bottom-6,above=t.top-bounds.top-6;
  const available=Math.floor(bounds.right-bounds.left);
  popup.style.width='max-content';
  popup.style.maxWidth=available+'px';
  // Leave two pixels for rounding across the flex row and its checkmark.
  const width=Math.min(available,Math.ceil(popup.getBoundingClientRect().width)+2);
  popup.style.width=width+'px';
  const up=below<popup.scrollHeight&&above>below;
  const height=Math.max(0,up?above:below);
  if(height<44){close();return}
  popup.style.maxHeight=Math.floor(height)+'px';
  popup.style.left=(Math.max(bounds.left,Math.min(t.right-width,bounds.right-width))-local.left)+'px';
  popup.style.top=((up?t.top-6-popup.offsetHeight:t.bottom+6)-local.top)+'px';
 }
 function onDocumentPointer(event){if(!popup.contains(event.target)&&!trigger.contains(event.target))close()}
 function onWindowScroll(event){if(!(event.target instanceof Node)||!popup.contains(event.target))position()}
 function onEscape(event){
  if(event.key!=='Escape')return;
  event.preventDefault();event.stopImmediatePropagation();close(true);
 }
 function onDialogCancel(event){event.preventDefault();event.stopImmediatePropagation();close(true)}
 function close(restore=false){
  if(popup.hidden)return;
  popup.hidden=true;if(active===controller)active=null;
  document.removeEventListener('pointerdown',onDocumentPointer,true);
  window.removeEventListener('keydown',onEscape,true);
  window.removeEventListener('scroll',onWindowScroll,true);
  window.removeEventListener('resize',position);
  window.visualViewport?.removeEventListener('resize',position);
  window.visualViewport?.removeEventListener('scroll',position);
  host.removeEventListener('cancel',onDialogCancel,true);
  trigger.setAttribute('aria-expanded','false');
  if(restore&&trigger.getClientRects().length)trigger.focus({preventScroll:true});
 }
 function focusRow(index){
  if(!rows.length)return;
  focusIndex=(index+rows.length)%rows.length;
  rows.forEach((row,i)=>{row.tabIndex=i===focusIndex?0:-1});
  const row=rows[focusIndex];row.focus({preventScroll:true});
  if(row.offsetTop<popup.scrollTop)popup.scrollTop=row.offsetTop;
  else if(row.offsetTop+row.offsetHeight>popup.scrollTop+popup.clientHeight){
   popup.scrollTop=row.offsetTop+row.offsetHeight-popup.clientHeight;
  }
 }
 function open(){
  if(trigger.disabled)return;
  active?.close();active=controller;
  rows=[];list.replaceChildren();
  for(const [index,option] of [...select.options].entries()){
   if(option.hidden)continue;
   const row=make('button','sv-menu-select-option');row.type='button';row.disabled=option.disabled||Boolean(option.closest('optgroup')?.disabled);
   row.setAttribute('role','option');row.setAttribute('aria-selected',String(index===select.selectedIndex));
   row.append(make('span','sv-menu-select-option-text'));row.firstChild.textContent=option.label;
   row.addEventListener('click',()=>{
    const changed=select.selectedIndex!==index;
    select.selectedIndex=index;close(true);refresh();
    if(changed){
     select.dispatchEvent(new Event('input',{bubbles:true}));
     select.dispatchEvent(new CustomEvent('change',{bubbles:true,detail:{svMenuSelect:true}}));
    }
   });
   list.append(row);
   if(!row.disabled)rows.push(row);
  }
  if(!rows.length){active=null;return}
  popup.scrollTop=0;popup.hidden=false;refresh();position();
  if(popup.hidden)return;
  focusRow(Math.max(0,rows.findIndex(row=>row.getAttribute('aria-selected')==='true')));
  document.addEventListener('pointerdown',onDocumentPointer,true);
  window.addEventListener('keydown',onEscape,true);
  window.addEventListener('scroll',onWindowScroll,true);
  window.addEventListener('resize',position);
  window.visualViewport?.addEventListener('resize',position);
  window.visualViewport?.addEventListener('scroll',position);
  host.addEventListener('cancel',onDialogCancel,true);
 }
 const controller=Object.freeze({refresh,close});
 trigger.addEventListener('click',()=>popup.hidden?open():close(true));
 trigger.addEventListener('keydown',event=>{
  if(!popup.hidden||!['ArrowDown','ArrowUp'].includes(event.key))return;
  event.preventDefault();open();
 });
 popup.addEventListener('keydown',event=>{
  if(event.key==='Tab'){close(true);return}
  let to=focusIndex;
  if(event.key==='ArrowDown')to++;else if(event.key==='ArrowUp')to--;else if(event.key==='Home')to=0;else if(event.key==='End')to=rows.length-1;else return;
  event.preventDefault();focusRow(to);
 });
 select.addEventListener('change',refresh);
 select.form?.addEventListener('reset',()=>queueMicrotask(refresh));
 host.addEventListener('close',()=>close());
 refresh();return controller;
}
window.SEYVEO_MENU_SELECT=Object.freeze({mount});
})();
