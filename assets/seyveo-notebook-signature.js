/* Only presentation state; no note records, autosave or attachments are written. */
(() => {
 const dialog=document.getElementById('noteReviewDialog');
 if(!dialog)return;
 const sync=()=>{
  const rich=document.getElementById('svNoteRichEditor');
  const text=document.getElementById('noteReviewText');
  const title=document.getElementById('svNoteTitle');
  const attachments=document.querySelector('#noteReviewForm .sv-note-attachments');
  const hasText=(title?.value||'').trim()||(text?.value||'').trim()||(!rich?.hidden&&(rich?.textContent||'').trim());
  const hasFiles=attachments&&!attachments.hidden&&attachments.childElementCount>0;
  const hasInk=(window.SEYVEO_SMART_NOTE_INK?.getStrokes?.()||0)>0;
  const empty=dialog.open&&!hasText&&!hasFiles&&!hasInk;
  if(dialog.dataset.nbEmpty!==String(empty))dialog.dataset.nbEmpty=String(empty);
 };
 dialog.addEventListener('input',sync);
 function configureRibbon(){
  const bar=dialog.querySelector('.sv-note-tools-compact[data-sv-unified-tools=true]');
  if(!bar)return;
  const primary=[
   bar.querySelector('[data-sv-smart-tool="text"]'),
   bar.querySelector('[data-note-tool="attachment"]'),
   bar.querySelector('[data-note-tool="draw"]'),
   bar.querySelector('[data-sv-smart-tool="voice"]')
  ];
  if(primary.some(x=>!x))return;
  if(bar.dataset.nbPrimaryRibbon!=='true'){
   for(const node of primary)node.dataset.nbPrimary='true';
   bar.prepend(...primary);
   const newNote=document.getElementById('svNoteHomeNew');
   const oldDock=newNote?.closest('.sv-note-home-new-dock');
   if(newNote&&oldDock){bar.append(newNote);oldDock.dataset.nbMoved='true'}
   bar.dataset.nbPrimaryRibbon='true';
  }
  bar.scrollLeft=0;
 }
 configureRibbon();
 dialog.addEventListener('seyveo:smart-note-open',()=>queueMicrotask(()=>{configureRibbon();sync()}));
 dialog.addEventListener('close',sync);
 window.addEventListener('seyveo:notes-changed',sync);
 new MutationObserver(sync).observe(dialog,{attributes:true,attributeFilter:['open','class','data-note-id']});
 const attachments=document.querySelector('#noteReviewForm .sv-note-attachments');
 if(attachments)new MutationObserver(sync).observe(attachments,{attributes:true,attributeFilter:['hidden'],childList:true});
 const rich=document.getElementById('svNoteRichEditor');
 if(rich)new MutationObserver(sync).observe(rich,{childList:true,characterData:true,subtree:true});
 sync();
 const reader=document.getElementById('noteReadDialog'),scroll=document.getElementById('noteReadScroll');
 const sketch=document.getElementById('svNoteReaderSketch'),tools=document.getElementById('svNoteReaderTools');
 if(!reader||!scroll||!sketch||!tools)return;
 // The sketch is a decorative, non-saved illustration ONLY when the real
 // content leaves room. Never cover a photograph, text or another attachment.
 let frame=0;
 function fitSketch(){
  frame=0;
  if(!reader.open||scroll.querySelector('.sv-note-photo,.sv-note-file:not(.sv-note-audio),canvas')){
   if(!sketch.hidden)sketch.hidden=true;return;
  }
  const rect=scroll.getBoundingClientRect();
  const style=getComputedStyle(scroll);
  let contentBottom=rect.top+parseFloat(style.paddingTop||0);
  for(const node of scroll.children){
   if(node===sketch||node.hidden||getComputedStyle(node).display==='none')continue;
   const box=node.getBoundingClientRect();
   contentBottom=Math.max(contentBottom,box.bottom+scroll.scrollTop);
  }
  const available=rect.bottom-contentBottom-14;
  const width=Math.min(300,rect.width-36,available*292/164);
  if(width<155){if(!sketch.hidden)sketch.hidden=true;return}
  sketch.style.setProperty('--nb-sketch-width',Math.floor(width)+'px');
  if(sketch.hidden)sketch.hidden=false;
 }
 function queueFit(){if(!frame)frame=requestAnimationFrame(fitSketch)}
 if(typeof ResizeObserver==='function'){
  const resize=new ResizeObserver(queueFit);resize.observe(scroll);
  for(const child of scroll.children)if(child!==sketch)resize.observe(child);
 }
 window.addEventListener('resize',queueFit);
 new MutationObserver(queueFit).observe(reader,{attributes:true,attributeFilter:['open','data-note-id']});
 new MutationObserver(queueFit).observe(scroll,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden']});
 reader.addEventListener('close',()=>{if(!sketch.hidden)sketch.hidden=true});
 tools.addEventListener('click',event=>{
  const button=event.target.closest('[data-nb-reader-tool]');
  if(!button||!reader.open)return;
  // This is the existing noteEdit handoff, which retains the source record ID.
  document.getElementById('noteReadEdit')?.click();
  if(!dialog.open)return;
  const action=button.dataset.nbReaderTool;
  if(action==='draw'){
   if(window.SEYVEO_SMART_NOTE_INK?.open)window.SEYVEO_SMART_NOTE_INK.open();
   else dialog.querySelector('[data-note-tool="draw"]')?.click();
  }else if(action==='attachment')dialog.querySelector('[data-note-tool="attachment"]')?.click();
  else if(action==='voice'){
   const voice=dialog.querySelector('[data-sv-smart-tool="voice"]')||dialog.querySelector('[data-note-tool="voice"]');
   voice?.click();
  }else{
   // Aa enters the existing text editor; it does not automatically alter text.
   window.SEYVEO_SMART_NOTE_INK?.text?.();
   const rich=dialog.querySelector('#svNoteRichEditor:not([hidden])'),plain=dialog.querySelector('#noteReviewText');
   (rich||plain)?.focus({preventScroll:true});
  }
 });
 queueFit();
})();
