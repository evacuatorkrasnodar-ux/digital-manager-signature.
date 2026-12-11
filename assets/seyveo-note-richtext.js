/* SEYVEO Notebook · editable rich text without markup in the text body.
 * Text remains plain for search/tasks; safe typographic markup lives in richHtml.
 * Uses native contenteditable formatting, including Safari on iPhone. */
(()=>{'use strict';
 const dialog=document.getElementById('noteReviewDialog');
 const textarea=document.getElementById('noteReviewText');
 const form=document.getElementById('noteReviewForm');
 if(!dialog||!textarea||!form)return;
 const rich=document.createElement('div');
 rich.id='svNoteRichEditor';
 rich.className='sv-note-rich-editor';
 rich.setAttribute('contenteditable','true');
 rich.setAttribute('role','textbox');
 rich.setAttribute('aria-label','Текст заметки');
 rich.setAttribute('aria-multiline','true');
 rich.setAttribute('data-placeholder','Что нужно запомнить?');
 rich.setAttribute('spellcheck','true');
 rich.hidden=true;
 textarea.after(rich);
 let active=false,savedRange=null,locked=false,plainSelection=null;
 let noteSize=12,noteAlign='left',noteFont='system',noteColor='';
 const textApi=()=>window.SEYVEO_EDITOR_CAPSULE;
 const validFont=id=>Object.prototype.hasOwnProperty.call(textApi()?.textFonts||{},id)?id:'system';
 const validColor=value=>/^#[0-9a-f]{6}$/i.test(value||'')?value:'';
 function applyTextLook(node,font,color){const stack=font==='system'?'':(textApi()?.textFont(font)[1]||'');if(stack)node.style.setProperty('font-family','"SEYVEO Note Marks", '+stack,'important');else node.style.removeProperty('font-family');node.style.color=color;}
 const sizes=[10,11,12,14,16,18],aligns=['left','center','right','both'];
 // Only a closed set of tones can be persisted. Do not trust arbitrary
 // inline CSS when loading a note, pasted HTML or a shared document.
 const MARKER_TONES=new Set(['lemon','mint','sky','rose']);
 const MARKER_KINDS=new Set(['highlight','underline']);
 let markerTone='lemon';
 const allowed=new Set(['B','STRONG','EM','I','U','DIV','P','BR','H2','H3']);
 function cleanup(node,into){
  if(node.nodeType===Node.TEXT_NODE){into.append(document.createTextNode((node.nodeValue||'').replace(/(?:✓\u20dd|✓○|✓◯)/g,'☑').replace(/^○(?= |$)/gm,'☐')));return;}
  if(node.nodeType!==Node.ELEMENT_NODE)return;
  const tag=node.tagName.toUpperCase();
  if(['SCRIPT','STYLE','SVG','IFRAME','OBJECT','TEMPLATE'].includes(tag))return;
  const markerKind=tag==='SPAN' && MARKER_KINDS.has(node.getAttribute('data-sv-marker'))
   ?node.getAttribute('data-sv-marker'):null;
  const safe=allowed.has(tag)?tag==='H2'?'H3':tag:markerKind?'SPAN':null;
  const dest=safe?document.createElement(safe.toLowerCase()):into;
  if(tag==='DIV'&&node.hasAttribute('data-sv-note-layout')){
   const size=Number(node.getAttribute('data-sv-note-size')),align=node.getAttribute('data-sv-note-align');
   dest.setAttribute('data-sv-note-layout','');
   dest.setAttribute('data-sv-note-size',String(sizes.includes(size)?size:12));
   dest.setAttribute('data-sv-note-align',aligns.includes(align)?align:'left');
   const font=validFont(node.getAttribute('data-sv-note-font')),color=validColor(node.getAttribute('data-sv-note-color'));
   if(font!=='system')dest.dataset.svNoteFont=font;if(color)dest.dataset.svNoteColor=color;applyTextLook(dest,font,color);
  }
  if(markerKind){
   const tone=node.getAttribute('data-sv-marker-tone');
   dest.setAttribute('data-sv-marker',markerKind);
   dest.setAttribute('data-sv-marker-tone',MARKER_TONES.has(tone)?tone:'lemon');
  }
  if(tag==='BR'){into.append(dest);return;}
  for(const child of Array.from(node.childNodes))cleanup(child,dest);
  if(safe)into.append(dest);
 }
 function safeHTML(html){
  if(!html)return'';
  const input=document.createElement('template');
  input.innerHTML=String(html).slice(0,40000);
  const output=document.createElement('div');
  for(const node of Array.from(input.content.childNodes))cleanup(node,output);
  return output.innerHTML.slice(0,40000);
 }
 function plainValue(){
  // innerText follows visual line breaks in contenteditable on iOS.
  return (rich.innerText||'').replace(/\u00a0/g,' ').replace(/\r\n?/g,'\n').replace(/\n$/,'').slice(0,8000);
 }
 function sync(){
  if(!active||locked)return;
  const text=plainValue();
  textarea.value=text;
  textarea.dispatchEvent(new Event('input',{bubbles:true}));
 }
 function remember(){
  if(!active)return;
  const sel=window.getSelection();
  if(sel?.rangeCount && rich.contains(sel.anchorNode)&&rich.contains(sel.focusNode)){
   savedRange=sel.getRangeAt(0).cloneRange();
  }
 }
 function restore(){
  if(!active)return;
  rich.focus({preventScroll:true});
  const sel=window.getSelection();
  if(!sel)return;
  if(savedRange){
   try{sel.removeAllRanges();sel.addRange(savedRange.cloneRange());return;}
   catch{savedRange=null;}
  }
  const range=document.createRange();
  range.selectNodeContents(rich);range.collapse(false);
  sel.removeAllRanges();sel.addRange(range);
 }
 function activate(){
  if(active)return;
  // Transfer the native textarea selection into the rich editor before
  // hiding it; otherwise iPhone Safari formats at the end of the note.
  let start=plainSelection?.start??textarea.selectionStart??textarea.value.length;
  let end=plainSelection?.end??textarea.selectionEnd??start;
  start=Math.max(0,Math.min(start,textarea.value.length));
  end=Math.max(start,Math.min(end,textarea.value.length));
  locked=true;
  rich.textContent=textarea.value;
  textarea.hidden=true;
  rich.hidden=false;
  active=true;
  savedRange=null;
  const textNode=rich.firstChild;
  if(textNode?.nodeType===Node.TEXT_NODE){
   const range=document.createRange();
   range.setStart(textNode,start);
   range.setEnd(textNode,end);
   savedRange=range.cloneRange();
  }
  plainSelection=null;
  locked=false;
 }
 function load(html){
  let clean=safeHTML(html);
  const parsed=document.createElement('template');parsed.innerHTML=clean;
  const layout=parsed.content.firstElementChild;
  noteSize=12;noteAlign='left';noteFont='system';noteColor='';
  if(layout?.hasAttribute('data-sv-note-layout')&&parsed.content.childNodes.length===1){
   noteSize=Number(layout.dataset.svNoteSize)||12;noteAlign=layout.dataset.svNoteAlign||'left';noteFont=validFont(layout.dataset.svNoteFont);noteColor=validColor(layout.dataset.svNoteColor);clean=layout.innerHTML;
  }
  paintLayout();
  locked=true;
  active=Boolean(clean);
  savedRange=null;plainSelection=null;
  textarea.hidden=active;
  rich.hidden=!active;
  if(active){rich.innerHTML=clean;textarea.value=plainValue();}
  else rich.replaceChildren();
  locked=false;
 }
 // Wrap only selected text nodes. Unlike surroundContents(), this also
 // handles selections crossing paragraph, bold and italic boundaries.
 // A collapsed caret must never color the entire note.
 function markSelection(kind){
  if(!MARKER_KINDS.has(kind))return false;
  activate();restore();
  const sel=window.getSelection();
  if(!sel?.rangeCount)return false;
  const range=sel.getRangeAt(0).cloneRange();
  if(range.collapsed||!rich.contains(range.commonAncestorContainer))return false;
  const walker=document.createTreeWalker(rich,NodeFilter.SHOW_TEXT);
  const pieces=[];
  while(walker.nextNode()){
   const node=walker.currentNode;
   if(!node.nodeValue||!range.intersectsNode(node))continue;
   const start=range.startContainer===node?range.startOffset:0;
   const end=range.endContainer===node?range.endOffset:node.length;
   if(end>start)pieces.push({node,start,end});
  }
  if(!pieces.length)return false;
  let last=null;
  for(const {node,start,end} of pieces){
   if(!node.isConnected)continue;
   let part=node;
   if(end<part.length)part.splitText(end);
   if(start>0)part=part.splitText(start);
   if(!part.nodeValue)continue;
   const mark=document.createElement('span');
   mark.setAttribute('data-sv-marker',kind);
   mark.setAttribute('data-sv-marker-tone',markerTone);
   part.before(mark);mark.append(part);
   last=mark;
  }
  if(!last)return false;
  const cursor=document.createRange();cursor.selectNodeContents(last);cursor.collapse(false);
  sel.removeAllRanges();sel.addRange(cursor);savedRange=cursor.cloneRange();
  sync();
  return true;
 }
 // Reuse the existing four real swatches, but reveal them only when the
 // person taps "Marker" or "Marker underline". No second color picker.
 const markerMenu=document.getElementById('svNoteFormatMenu');
 const markerColors=markerMenu?.querySelector('.sv-note-marker-colors');
 let markerMode='highlight';
 const palette=document.createElement('div');
 palette.id='svNoteMarkerPalette';
 palette.className='sv-note-marker-palette';
 palette.setAttribute('role','group');
 palette.setAttribute('aria-label','Выбрать цвет текстового маркера');
 palette.hidden=true;
 const paletteCaption=document.createElement('span');
 paletteCaption.className='sv-note-marker-caption';
 paletteCaption.textContent='Цвет маркера';
 if(markerColors)palette.append(paletteCaption,markerColors);
 dialog.append(palette);
 const updateToneButtons=()=>{
  markerColors?.querySelectorAll('[data-sv-marker-tone]').forEach(button=>
   button.setAttribute('aria-pressed',String(button.dataset.svMarkerTone===markerTone)));
 };
 const closePalette=()=>{palette.hidden=true;};
 const openPalette=kind=>{
  if(!markerColors||!['marker','marker-underline'].includes(kind))return false;
  if(active)remember();
  else plainSelection={start:textarea.selectionStart,end:textarea.selectionEnd};
  markerMode=kind==='marker'?'highlight':'underline';
  palette.dataset.svMarkerMode=markerMode;
  paletteCaption.textContent=markerMode==='underline'?'Цвет подчёркивания':'Цвет маркера';
  updateToneButtons();
  const anchor=dialog.querySelector('[data-note-tool="heading"]')?.getBoundingClientRect();
  const bounds=dialog.getBoundingClientRect();
  const width=216;
  const center=anchor?.width?anchor.left-bounds.left+anchor.width/2:bounds.width/2;
  const left=Math.max(12,Math.min(Math.max(12,bounds.width-width-12),center-width/2));
  palette.style.setProperty('--sv-note-marker-left',Math.round(left)+'px');
  markerMenu.hidden=true;
  dialog.querySelector('[data-note-tool="heading"]')?.setAttribute('aria-expanded','false');
  palette.hidden=false;
  return true;
 };
 markerColors?.addEventListener('click',event=>{
  const button=event.target.closest('button[data-sv-marker-tone]');
  if(!button||!markerColors.contains(button))return;
  if(!MARKER_TONES.has(button.dataset.svMarkerTone))return;
  markerTone=button.dataset.svMarkerTone;
  updateToneButtons();
  const ok=markSelection(markerMode);
  closePalette();
  const status=document.getElementById('noteReviewStatus');
  if(status){
   status.hidden=Boolean(ok);
   status.textContent=ok?'':'Выдели слово или фразу, затем выбери цвет маркера.';
  }
 });
 // Keep iOS/desktop text selection when choosing the swatch.
 markerMenu?.addEventListener('mousedown',event=>{
  if(event.target.closest('button'))event.preventDefault();
 });
 palette.addEventListener('mousedown',event=>{
  if(event.target.closest('button'))event.preventDefault();
 });
 document.addEventListener('pointerdown',event=>{
  if(!dialog.open||palette.hidden||palette.contains(event.target))return;
  closePalette();
 },true);
 dialog.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||palette.hidden)return;
  event.preventDefault();event.stopPropagation();closePalette();
 },true);
 dialog.addEventListener('close',closePalette);
 dialog.addEventListener('seyveo:smart-note-open',closePalette);
 updateToneButtons();
 const noteInspectorStyle=document.createElement('style');noteInspectorStyle.id='svNotebookInspectorFit';noteInspectorStyle.textContent="\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host:not([hidden]){display:flex!important;flex-direction:column!important;gap:4px!important;box-sizing:border-box!important;width:min(240px,calc(100% - 24px))!important;max-width:calc(100% - 24px)!important;max-height:min(480px,calc(100% - 90px))!important;height:auto!important;bottom:75px!important;padding:6px!important;overflow-x:hidden!important;overflow-y:auto!important;overscroll-behavior:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch;border-radius:var(--sv-menu-radius,27px)!important;background:var(--sv-menu-bg)!important;color:var(--sv-menu-text)!important;border:var(--sv-menu-border)!important;box-shadow:var(--sv-menu-shadow)!important}\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-text-inspector{display:grid!important;grid-auto-rows:max-content!important;flex:0 0 auto!important;gap:4px!important;min-height:0!important;overflow:visible!important}\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-text-inspector .sv-ti-group{gap:3px!important;padding:5px!important;min-height:0!important}\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-text-inspector .sv-ti-preview{min-height:28px!important;max-height:34px!important;padding:3px 6px!important}\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-text-inspector .sv-ti-swatches{display:grid!important;grid-template-columns:repeat(10,minmax(0,1fr))!important;gap:1px!important;justify-items:center!important}\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-text-inspector .sv-ti-swatches button{display:grid!important;place-items:center!important;width:100%!important;max-width:23px!important;min-width:0!important;height:24px!important;min-height:24px!important;max-height:24px!important;padding:0!important;border-radius:50%!important;background:transparent!important;box-shadow:none!important}\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-text-inspector .sv-ti-swatches button[aria-pressed=\"true\"]{border:1px solid var(--sv-menu-text)!important}\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-text-inspector .sv-ti-dot{display:block!important;width:15px!important;height:15px!important;min-width:15px!important;max-width:15px!important;flex:none!important;border-radius:50%!important;background:var(--swatch)!important;box-shadow:inset 0 0 0 .7px var(--sv-menu-item-border)!important}\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-text-inspector .sv-ti-align button{height:30px!important;min-height:30px!important;padding:2px!important}\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-text-inspector .sv-ti-fonts{display:grid!important;grid-auto-rows:30px!important;align-content:start!important;height:124px!important;min-height:124px!important;max-height:124px!important;overflow-y:auto!important;overflow-x:hidden!important;touch-action:pan-y!important;overscroll-behavior:contain!important;scrollbar-width:thin!important}\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-text-inspector .sv-ti-fonts button{height:30px!important;min-height:30px!important;max-height:30px!important;padding:3px 6px!important;font-size:13px!important;line-height:1.15!important;justify-content:space-between!important}\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-text-inspector .sv-ti-fonts button .sv-ti-font-name{font-family:inherit!important}\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-text-inspector .sv-ti-fonts button[aria-pressed=\"true\"],html:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-text-inspector .sv-ti-align button[aria-pressed=\"true\"]{background:var(--sv-menu-item-selected)!important}\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-text-inspector .sv-ti-fonts button[aria-pressed=\"true\"] .sv-ti-font-name{font-weight:550!important}\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-note-inspector-top,html:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-note-inspector-actions{display:grid!important;align-items:center!important;gap:2px!important;flex:0 0 auto!important;width:100%!important;min-width:0!important;box-sizing:border-box!important}\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-note-inspector-top{grid-template-columns:repeat(3,minmax(0,1fr))!important}\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-note-inspector-actions{grid-template-columns:repeat(6,minmax(0,1fr))!important;border-bottom:1px solid var(--sv-menu-rule)!important;padding:0 0 4px!important}\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-note-inspector-actions[hidden],html:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-text-inspector[hidden]{display:none!important}\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host :is(.sv-note-inspector-top,.sv-note-inspector-actions)>button{display:grid!important;place-items:center!important;width:100%!important;min-width:0!important;max-width:none!important;height:32px!important;min-height:32px!important;max-height:32px!important;margin:0!important;padding:0!important;border:0!important;border-radius:9px!important;background:transparent!important;box-shadow:none!important;color:var(--sv-menu-text)!important;font:500 14px/1 system-ui!important;transform:none!important}\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-note-inspector-top>button[aria-expanded=\"true\"]{background:var(--sv-menu-item-selected)!important}\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host :is(.sv-note-inspector-top,.sv-note-inspector-actions)>button>svg{display:block!important;width:17px!important;height:17px!important;min-width:0!important;min-height:0!important;max-width:17px!important;max-height:17px!important;stroke:currentColor!important;fill:none!important}\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-note-inspector-actions>button>span{display:none!important}\nhtml:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-note-inspector-actions>button::before,html:root body dialog#noteReviewDialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > #svNoteFormatMenu#svNoteFormatMenu.sv-note-format-menu.sv-ti-host .sv-note-inspector-actions>button::after{content:none!important;display:none!important}\n";document.head.append(noteInspectorStyle);
 // The existing Aa menu owns the inspector; no second formatting popover.
 function resumeNoteTyping(){markerMenu.hidden=true;dialog.querySelector('[data-note-tool="heading"]')?.setAttribute('aria-expanded','false');if(active)restore();else textarea.focus({preventScroll:true});}
 function mountInspector(){
  if(!markerMenu||!textApi()?.textInspector)return;
  markerMenu.classList.add('sv-ti-host');
  let top=markerMenu.querySelector('.sv-note-inspector-top'),actions=markerMenu.querySelector('.sv-note-inspector-actions');
  if(!top){
   const make=(label,content)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);b.title=label;b.innerHTML=content;return b};
   const glyph=path=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
   top=document.createElement('div');top.className='sv-note-inspector-top';
   actions=document.createElement('div');actions.className='sv-note-inspector-actions';
   const format=make('Оформление текста','Aa'),styles=make('Стили текста',glyph('M5 5h14M5 10h10M5 15h14M5 20h8')),done=make('Готово',glyph('m5 12 4.5 4.5L19 7'));
   format.dataset.noteInspectorTab='format';styles.dataset.noteInspectorTab='styles';
   for(const button of [...markerMenu.querySelectorAll(':scope > [data-note-format]')]){
    const label=button.querySelector('span')?.textContent||button.dataset.noteFormat;
    button.setAttribute('aria-label',label);button.title=label;actions.append(button);
   }
   function choose(stylesOpen){
    actions.hidden=!stylesOpen;
    const panel=markerMenu.querySelector('.sv-text-inspector');if(panel)panel.hidden=stylesOpen;
    format.setAttribute('aria-expanded',String(!stylesOpen));styles.setAttribute('aria-expanded',String(stylesOpen));
    markerMenu.scrollTop=0;
   }
   format.addEventListener('click',()=>choose(false));styles.addEventListener('click',()=>choose(true));done.addEventListener('click',resumeNoteTyping);
   top.append(format,styles,done);markerMenu.prepend(top,actions);
  }
  markerMenu.querySelector('.sv-text-inspector')?.remove();
  const panel=textApi().textInspector({value:{size:noteSize,alignment:noteAlign,font:noteFont,color:noteColor},sizes,header:false,onFontSelected:resumeNoteTyping,onChange(value){noteFont=validFont(value.font);noteColor=validColor(value.color);setLayout(value.size,value.alignment);}});
  for(const button of panel.querySelectorAll('.sv-ti-fonts button')){const family=button.style.fontFamily;if(family)button.style.setProperty('font-family',family,'important');}
  markerMenu.append(panel);actions.hidden=true;
  top.querySelector('[data-note-inspector-tab="format"]').setAttribute('aria-expanded','true');
  top.querySelector('[data-note-inspector-tab="styles"]').setAttribute('aria-expanded','false');
  markerMenu.scrollTop=0;
 }
 new MutationObserver(()=>{if(!markerMenu.hidden)mountInspector()}).observe(markerMenu,{attributes:true,attributeFilter:['hidden']});
 window.SEYVEO_NOTE_MARKER=Object.freeze({open:openPalette,close:closePalette});
 function applyFormat(kind){
  if(kind==='marker')return markSelection('highlight');
  if(kind==='marker-underline')return markSelection('underline');
  if(!['bold','italic','underline','heading'].includes(kind))return false;
  activate();
  restore();
  const doc=document;
  try{
   // Supported by iOS Safari; unlike textarea delimiters, this formats
   // the selection directly and keeps the caret in the editor.
   if(kind==='heading'){
    doc.execCommand('formatBlock',false,'h3');
   }else doc.execCommand(kind,false,null);
  }catch{return false;}
  remember();sync();
  rich.focus({preventScroll:true});
  return true;
 }
 function paintLayout(){
  for(const field of [textarea,rich]){
   field.dataset.svNoteSize=String(noteSize);field.dataset.svNoteAlign=noteAlign;applyTextLook(field,noteFont,noteColor);
  }
  dialog.dispatchEvent(new CustomEvent('seyveo:note-layout',{detail:{size:noteSize,alignment:noteAlign}}));
 }
 function setLayout(size,alignment){
  noteSize=sizes.includes(Number(size))?Number(size):12;
  noteAlign=aligns.includes(alignment)?alignment:'left';
  if(!active)activate();
  paintLayout();sync();
 }
 function getHTML(){
  if(!active&&noteSize===12&&noteAlign==='left'&&noteFont==='system'&&!noteColor)return'';
  const clean=active?safeHTML(rich.innerHTML):'';
  if(noteSize===12&&noteAlign==='left'&&noteFont==='system'&&!noteColor)return clean;
  const wrapper=document.createElement('div');
  wrapper.dataset.svNoteLayout='';wrapper.dataset.svNoteSize=String(noteSize);wrapper.dataset.svNoteAlign=noteAlign;
  if(noteFont!=='system')wrapper.dataset.svNoteFont=noteFont;if(noteColor)wrapper.dataset.svNoteColor=noteColor;applyTextLook(wrapper,noteFont,noteColor);
  wrapper.innerHTML=clean;return wrapper.outerHTML;
 }
 function insertText(text){
  if(!active)return false;
  restore();
  try{document.execCommand('insertText',false,String(text).slice(0,8000));}
  catch{const sel=getSelection();if(sel?.rangeCount){const r=sel.getRangeAt(0);r.deleteContents();r.insertNode(document.createTextNode(String(text)));r.collapse(false);}}
  remember();sync();return true;
 }
 function appendText(text){
  if(!active)return false;
  // A transcription is appended, never substituted for a highlighted passage.
  const range=document.createRange();range.selectNodeContents(rich);range.collapse(false);
  savedRange=range.cloneRange();
  return insertText(text);
 }
 textarea.addEventListener('select',()=>{
  if(!active)plainSelection={start:textarea.selectionStart,end:textarea.selectionEnd};
 });
 textarea.addEventListener('keyup',()=>{
  if(!active)plainSelection={start:textarea.selectionStart,end:textarea.selectionEnd};
 });
 rich.addEventListener('input',()=>{remember();sync()});
 rich.addEventListener('keyup',remember);
 rich.addEventListener('mouseup',remember);
 document.addEventListener('selectionchange',()=>{
  if(active && dialog.open)remember();
 });
 rich.addEventListener('paste',event=>{
  const text=event.clipboardData?.getData('text/plain');
  if(text==null)return;
  event.preventDefault();insertText(text);
 });
 dialog.addEventListener('close',()=>{savedRange=null});
 window.SEYVEO_NOTE_RICH=Object.freeze({
  load,format:applyFormat,getHTML,safeHTML,isActive:()=>active,setLayout,getLayout:()=>({size:noteSize,alignment:noteAlign}),
  sync,insertText,appendText,rememberSelection:remember,
  markerTone:()=>markerTone,
  focus:()=>active&&rich.focus({preventScroll:true})
 });
})();
