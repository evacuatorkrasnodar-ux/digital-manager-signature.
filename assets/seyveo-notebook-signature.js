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
 dialog.addEventListener('seyveo:smart-note-open',()=>queueMicrotask(sync));
 dialog.addEventListener('close',sync);
 window.addEventListener('seyveo:notes-changed',sync);
 new MutationObserver(sync).observe(dialog,{attributes:true,attributeFilter:['open','class','data-note-id']});
 const attachments=document.querySelector('#noteReviewForm .sv-note-attachments');
 if(attachments)new MutationObserver(sync).observe(attachments,{attributes:true,attributeFilter:['hidden'],childList:true});
 const rich=document.getElementById('svNoteRichEditor');
 if(rich)new MutationObserver(sync).observe(rich,{childList:true,characterData:true,subtree:true});
 sync();
})();
