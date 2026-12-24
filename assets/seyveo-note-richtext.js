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
 function applyTextLook(node,font,color){const stack=font==='system'?'':(textApi()?.textFont(font)[1]||'');if(stack)node.style.setProperty('font-family','"SEYVEO Note Marks", '+stack,'important');else node.style.removeProperty('font-family');if(color){node.style.setProperty('color',color,'important');node.style.setProperty('-webkit-text-fill-color',color,'important');}else{node.style.removeProperty('color');node.style.removeProperty('-webkit-text-fill-color');}}
 const sizes=[10,11,12,14,16,18,20,22,24,28,32],aligns=['left','center','right','both'];
 // Only a closed set of tones can be persisted. Do not trust arbitrary
 // inline CSS when loading a note, pasted HTML or a shared document.
 const MARKER_TONES=new Set(['lemon','mint','sky','rose']);
 const MARKER_KINDS=new Set(['highlight','underline']);
 let markerTone='lemon';
 function decorateCheckMark(mark,done){
  mark.dataset.svCheckMark='';mark.contentEditable='false';mark.setAttribute('role','checkbox');
  mark.setAttribute('aria-checked',String(done));mark.setAttribute('aria-label',done?'Отметить невыполненным':'Отметить выполненным');mark.tabIndex=0;
  mark.textContent=done?'☑':'☐';
 }
 const allowed=new Set(['B','STRONG','EM','I','U','DIV','P','BR','H2','H3','UL','OL','LI']);
 function cleanup(node,into){
  if(node.nodeType===Node.TEXT_NODE){into.append(document.createTextNode((node.nodeValue||'').replace(/(?:✓\u20dd|✓○|✓◯)/g,'☑').replace(/^○(?= |$)/gm,'☐')));return;}
  if(node.nodeType!==Node.ELEMENT_NODE)return;
  const tag=node.tagName.toUpperCase();
  if(['SCRIPT','STYLE','SVG','IFRAME','OBJECT','TEMPLATE'].includes(tag))return;
  const markerKind=tag==='SPAN' && MARKER_KINDS.has(node.getAttribute('data-sv-marker'))
   ?node.getAttribute('data-sv-marker'):null;
  const checkMark=tag==='SPAN'&&node.hasAttribute('data-sv-check-mark');
  const checkItem=['DIV','P','LI'].includes(tag)&&/^[01]$/.test(node.getAttribute('data-sv-check-item')||'');
  const safe=allowed.has(tag)?tag==='H2'?'H3':tag:(markerKind||checkMark)?'SPAN':null;
  const dest=safe?document.createElement(safe.toLowerCase()):into;
  if(tag==='DIV'&&node.hasAttribute('data-sv-note-layout')){
   const size=Number(node.getAttribute('data-sv-note-size')),align=node.getAttribute('data-sv-note-align');
   dest.setAttribute('data-sv-note-layout','');
   dest.setAttribute('data-sv-note-size',String(sizes.includes(size)?size:12));
   dest.setAttribute('data-sv-note-align',aligns.includes(align)?align:'left');
   const font=validFont(node.getAttribute('data-sv-note-font')),color=validColor(node.getAttribute('data-sv-note-color'));
   if(font!=='system')dest.dataset.svNoteFont=font;if(color)dest.dataset.svNoteColor=color;applyTextLook(dest,font,color);
  }
  if(checkItem)dest.dataset.svCheckItem=node.dataset.svCheckItem;
  if(checkMark){
   const done=node.textContent.trim()==='☑';
   decorateCheckMark(dest,done);into.append(dest);return;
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
  // Upgrade older plain checklist lines without changing their text.
  if(!clean&&/^[☐☑](?: |$)/m.test(textarea.value)){
   const host=document.createElement('div');
   for(const line of textarea.value.split('\n')){
    const row=document.createElement('div'),legacy=/^[☐☑](?: |$)/.exec(line);
    row.textContent=legacy?line.slice(legacy[0].length):line;
    if(!row.textContent)row.append(document.createElement('br'));
    if(legacy)checkRow(row,legacy[0][0]==='☑');host.append(row);
   }
   clean=host.innerHTML;
  }
  active=Boolean(clean);
  savedRange=null;plainSelection=null;
  textarea.hidden=active;
  rich.hidden=!active;
  if(active){rich.innerHTML=clean;if(dialog.open)textarea.value=plainValue();}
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
   if(!node.nodeValue||node.parentElement?.closest('[data-sv-check-mark]')||!range.intersectsNode(node))continue;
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
 // Note-only inspector. The document/studio shared inspector is unchanged.
 // Each button is connected to the existing saved note layout or real rich-text selection.
 let inspector=null,tab=null,customOpen=false;
 const shape={
  left:'M4 5h16M4 10h10M4 15h16M4 20h10',
  center:'M4 5h16M7 10h10M4 15h16M7 20h10',
  right:'M4 5h16M10 10h10M4 15h16M10 20h10',
  both:'M4 5h16M4 10h16M4 15h16M4 20h16'
 };
 const glyph=path=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
 function resumeNoteTyping(){markerMenu.hidden=true;dialog.querySelector('[data-note-tool="heading"]')?.setAttribute('aria-expanded','false');if(active)restore();else textarea.focus({preventScroll:true});}
 function makeNode(tag,cls='',text=''){const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;}
 function button(label,html,fn){const b=makeNode('button');b.type='button';b.setAttribute('aria-label',label);b.title=label;b.innerHTML=html;if(fn)b.addEventListener('click',fn);return b;}
 function mountInspector(){
  if(!markerMenu||!textApi()?.textFonts)return;
  if(inspector){customOpen=false;inspector.custom.hidden=true;inspector.sync();return;}
  markerMenu.classList.add('sv-ti-host','sv-note-format-v2');
  markerMenu.dataset.nbTextV2='true';
  const actions=makeNode('div','sv-nb-text-actions');actions.setAttribute('role','group');actions.setAttribute('aria-label','Стиль текста');
  const head=makeNode('div','sv-nb-text-head');
  const done=button('Закрыть оформление',glyph('m5 12 4.5 4.5L19 7'),resumeNoteTyping);done.className='sv-nb-text-done';head.append(done);
  const tabs=makeNode('div','sv-nb-text-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Настройки текста');
  const content=makeNode('div','sv-nb-text-content'),groups={},tabButtons={},styleButtons=new Map(),fontButtons=[],colorButtons=[],alignButtons=[];
  const setTab=key=>{tab=key;customOpen=false;custom.hidden=true;for(const [id,b] of Object.entries(tabButtons)){b.setAttribute('aria-expanded',String(id===key));groups[id].hidden=id!==key;}syncControls();if(key==='font'){const b=fontButtons.find(([,id])=>id===noteFont)?.[0];if(b){const r=b.getBoundingClientRect(),p=fontRow.getBoundingClientRect();if(r.left<p.left)fontRow.scrollLeft+=r.left-p.left;else if(r.right>p.right)fontRow.scrollLeft+=r.right-p.right;}}};
  for(const [key,label] of [['font','Шрифт'],['size','Размер'],['color','Цвет'],['align','Абзац']]){
   const b=button(label,'',()=>setTab(tab===key?null:key)),value=makeNode('span','sv-nb-text-value');b.append(value,makeNode('small','',label));b.dataset.nbTextTab=key;b.setAttribute('aria-expanded','false');tabButtons[key]=b;tabs.append(b);
   const group=makeNode('section','sv-nb-text-section');group.dataset.nbTextSection=key;group.hidden=true;groups[key]=group;content.append(group);
  }
  for(const b of [...markerMenu.querySelectorAll(':scope > [data-note-format]')]){
   const kind=b.dataset.noteFormat,label=b.querySelector('span')?.textContent||kind;
   b.setAttribute('aria-label',label);b.title=label;if(kind==='heading'){const svg=b.querySelector('svg');if(svg)svg.outerHTML=glyph('M4 5v14M12 5v14M4 12h8M17 8l2-2v13M16 19h6');}styleButtons.set(kind,b);actions.append(b);
   b.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();if(kind==='marker'||kind==='marker-underline'){openPalette(kind);return;}applyFormat(kind);syncControls();});
  }
  // Existing typeface choices have fallbacks on Android, iOS and desktop.
  const fontRow=makeNode('div','sv-nb-font-row');fontRow.setAttribute('aria-label','Выбор шрифта');
  for(const [id,[label,family]] of Object.entries(textApi().textFonts)){
   const b=button(label,'',()=>{noteFont=validFont(id);setLayout(noteSize,noteAlign);syncControls();});b.textContent=label;b.style.setProperty('font-family',family,'important');fontButtons.push([b,id]);fontRow.append(b);
  }groups.font.append(fontRow);
  const sizeRow=makeNode('div','sv-nb-size-row'),minus=button('Уменьшить размер','−',()=>changeSize(-1)),plus=button('Увеличить размер','+',()=>changeSize(1));
  const range=makeNode('input','sv-nb-size-range');range.type='range';range.min='0';range.max=String(sizes.length-1);range.step='1';range.setAttribute('aria-label','Размер текста в пунктах');range.addEventListener('input',()=>{setLayout(sizes[Number(range.value)],noteAlign);syncControls();});
  function changeSize(by){const i=Math.max(0,Math.min(sizes.length-1,sizes.indexOf(noteSize)+by));setLayout(sizes[i],noteAlign);syncControls();}
  sizeRow.append(minus,range,plus);groups.size.append(sizeRow);
  const colorRow=makeNode('div','sv-nb-text-swatches');colorRow.setAttribute('aria-label','Цвет текста');
  for(const [value,name] of [['','Авто'],['#172027','Графит'],['#216d68','Изумруд'],['#2e6fb4','Синий'],['#8759cc','Фиолетовый'],['#c74442','Красный'],['#b6872b','Золотой'],['#ffffff','Белый']]){
   const b=button(name,'',()=>{noteColor=value;setLayout(noteSize,noteAlign);syncControls();});const dot=makeNode('i','sv-nb-text-dot');dot.style.setProperty('--swatch',value||'var(--nb-ink)');if(!value)dot.classList.add('sv-nb-auto-dot');b.append(dot);b.dataset.textColor=value;colorButtons.push([b,value]);colorRow.append(b);
  }
  const exact=button('Точный цвет','<i class="sv-nb-text-rainbow"></i>',()=>{customOpen=!customOpen;custom.hidden=!customOpen;if(customOpen){draft=hexToHSV(noteColor||'#172027');paintDraft();}});colorRow.append(exact);groups.color.append(colorRow);
  const custom=makeNode('div','sv-nb-text-exact');custom.hidden=true;
  const field=makeNode('div','sv-nb-text-color-field');field.setAttribute('aria-label','Насыщенность и яркость');field.tabIndex=0;const dot=makeNode('i');field.append(dot);
  const hue=makeNode('input','sv-nb-text-hue');hue.type='range';hue.min='0';hue.max='359';hue.step='1';hue.setAttribute('aria-label','Цветовой тон');
  const hex=makeNode('input','sv-nb-text-hex');hex.type='text';hex.maxLength=7;hex.autocomplete='off';hex.spellcheck=false;hex.setAttribute('aria-label','HEX цвета');
  const sample=makeNode('span','sv-nb-text-color-sample'),apply=button('Применить цвет','Готово',()=>{const v=validColor(hex.value);if(!v)return;noteColor=v.toLowerCase();setLayout(noteSize,noteAlign);customOpen=false;custom.hidden=true;syncControls();restore();});
  const exactRow=makeNode('div','sv-nb-text-exact-row');exactRow.append(sample,hex,apply);custom.append(field,hue,exactRow);groups.color.append(custom);
  const clamp=n=>Math.max(0,Math.min(1,n));
  function hexToHSV(v){const [r,g,b]=[1,3,5].map(i=>parseInt(v.slice(i,i+2),16)/255),max=Math.max(r,g,b),d=max-Math.min(r,g,b);return {h:!d?0:max===r?60*((g-b)/d+6)%360:max===g?60*((b-r)/d+2):60*((r-g)/d+4),s:max?d/max:0,v:max};}
  function hsvToHex({h,s,v}){const c=v*s,x=c*(1-Math.abs(h/60%2-1)),m=v-c;return '#'+[[c,x,0],[x,c,0],[0,c,x],[0,x,c],[x,0,c],[c,0,x]][Math.floor(h/60)%6].map(n=>Math.round((n+m)*255).toString(16).padStart(2,'0')).join('');}
  let draft=hexToHSV('#172027'),drawingPointer=null;
  function paintDraft(update=true){const value=hsvToHex(draft);field.style.setProperty('--sv-color-hue','hsl('+draft.h+' 100% 50%)');dot.style.left=(draft.s*100)+'%';dot.style.top=((1-draft.v)*100)+'%';dot.style.background=value;sample.style.background=value;hue.value=String(Math.round(draft.h)%360);if(update)hex.value=value.toUpperCase();apply.disabled=!validColor(hex.value);}
  function point(e){let r=field.getBoundingClientRect();draft.s=clamp((e.clientX-r.left)/r.width);draft.v=1-clamp((e.clientY-r.top)/r.height);paintDraft();}
  field.addEventListener('pointerdown',e=>{if(e.button>0||drawingPointer!==null)return;e.preventDefault();drawingPointer=e.pointerId;try{field.setPointerCapture(e.pointerId)}catch{}point(e);});
  field.addEventListener('pointermove',e=>{if(e.pointerId===drawingPointer){e.preventDefault();point(e);}});
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])field.addEventListener(ev,e=>{if(e.pointerId===drawingPointer)drawingPointer=null;});
  field.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const step=e.shiftKey ? .1 : .025;draft.s=clamp(draft.s+(e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0));draft.v=clamp(draft.v+(e.key==='ArrowUp'?step:e.key==='ArrowDown'?-step:0));paintDraft();});
  hue.addEventListener('input',()=>{draft.h=Number(hue.value);paintDraft();});
  hex.addEventListener('input',()=>{const v=validColor(hex.value);if(v){draft=hexToHSV(v);paintDraft(false);}else apply.disabled=true;});
  hex.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();apply.click();}});
  const alignRow=makeNode('div','sv-nb-align-row'),listRow=makeNode('div','sv-nb-list-row');
  for(const [id,label] of [['left','По левому краю'],['center','По центру'],['right','По правому краю'],['both','По ширине']]){
   const b=button(label,glyph(shape[id]),()=>{setLayout(noteSize,id);syncControls();});alignButtons.push([b,id]);alignRow.append(b);
  }
  for(const [kind,label,art] of [['bullet-list','Маркированный список','M9 6h11M9 12h11M9 18h11M4 6h.1M4 12h.1M4 18h.1'],['numbered-list','Нумерованный список','M10 6h10M10 12h10M10 18h10M4 4l1-1v6M3 9h4M3 13q0-2 2-2t2 2q0 1-4 4h4'],['checklist','Список с галочками','M4 6l1.5 1.5L8 4M11 6h9M4 12h3v3H4zM11 13h9M4 18h3v3H4zM11 19h9']]){
   const b=button(label,glyph(art),()=>{applyFormat(kind);syncControls();});b.append(makeNode('small','',kind==='bullet-list'?'Список':kind==='numbered-list'?'Нумерация':'Чек-лист'));styleButtons.set(kind,b);listRow.append(b);
  }groups.align.append(alignRow,listRow);
  function syncControls(){
   for(const [id,b] of Object.entries(tabButtons)){b.setAttribute('aria-expanded',String(id===tab));groups[id].hidden=id!==tab;}
   tabButtons.font.firstChild.textContent=noteFont==='system'?'Авто':textApi().textFont(noteFont)[0];tabButtons.size.firstChild.textContent=noteSize+' пт';tabButtons.color.firstChild.innerHTML='<i class="sv-nb-text-dot"></i>';tabButtons.color.firstChild.firstChild.style.setProperty('--swatch',noteColor||'var(--nb-ink)');
   tabButtons.align.firstChild.innerHTML=glyph(shape[noteAlign]);
   range.value=Math.max(0,sizes.indexOf(noteSize));range.style.setProperty('--sv-nb-size-progress',(100*Number(range.value)/(sizes.length-1))+'%');minus.disabled=noteSize===sizes[0];plus.disabled=noteSize===sizes.at(-1);
   for(const [b,id] of fontButtons)b.setAttribute('aria-pressed',String(noteFont===id));for(const [b,id] of colorButtons)b.setAttribute('aria-pressed',String(noteColor===id));for(const [b,id] of alignButtons)b.setAttribute('aria-pressed',String(noteAlign===id));
   const selection=window.getSelection(),inRich=active&&selection?.anchorNode&&rich.contains(selection.anchorNode),caret=inRich?selection.anchorNode:savedRange?.startContainer;
   const element=caret?.nodeType===Node.ELEMENT_NODE?caret:caret?.parentElement;
   for(const [kind,b] of styleButtons){
    const cmd={'bold':'bold','italic':'italic','underline':'underline','bullet-list':'insertUnorderedList','numbered-list':'insertOrderedList'}[kind];
    const tags={'checklist':'[data-sv-check-item]','bold':'b,strong','italic':'i,em','underline':'u','bullet-list':'ul','numbered-list':'ol','heading':'h2,h3'}[kind];
    if(!tags)continue;let pressed=false;
    try{pressed=!!(active&&(inRich&&cmd?document.queryCommandState(cmd):element?.closest(tags)&&rich.contains(element.closest(tags))));}catch{}
    b.setAttribute('aria-pressed',String(pressed));
   }
  }
  const rail=makeNode('div','sv-nb-text-rail'),strip=makeNode('div','sv-nb-text-strip');
  strip.setAttribute('role','toolbar');strip.setAttribute('aria-label','Прокручиваемое оформление текста');
  strip.append(actions,tabs);rail.append(strip,head);
  markerMenu.replaceChildren(rail,content);inspector={sync:syncControls,custom,strip,reset:()=>setTab(null)};setTab(tab);syncControls();
 }
 new MutationObserver(()=>{if(!markerMenu.hidden)mountInspector()}).observe(markerMenu,{attributes:true,attributeFilter:['hidden']});
 window.SEYVEO_NOTE_MARKER=Object.freeze({open:openPalette,close:closePalette});
 // Keep the operating system keyboard and selection while pressing controls.
 // Sliders implement the same pointer mapping without moving DOM focus.
 markerMenu.addEventListener('pointerdown',event=>{
  if(event.button>0)return;
  const control=event.target.closest('button,input[type=range]');
  if(!control||(!rich.contains(document.activeElement)&&document.activeElement!==textarea))return;
  event.preventDefault();
  if(control.type!=='range')return;
  const step=Number(control.step)||1,min=Number(control.min)||0,max=Number(control.max)||100;
  const update=e=>{const box=control.getBoundingClientRect(),fraction=Math.max(0,Math.min(1,(e.clientX-box.left)/box.width));control.value=String(min+Math.round(fraction*(max-min)/step)*step);control.dispatchEvent(new Event('input',{bubbles:true}));};
  const move=e=>{if(e.pointerId===event.pointerId){e.preventDefault();update(e);}};
  const end=e=>{if(e.pointerId!==event.pointerId)return;control.removeEventListener('pointermove',move);control.removeEventListener('pointerup',end);control.removeEventListener('pointercancel',end);control.dispatchEvent(new Event('change',{bubbles:true}));};
  try{control.setPointerCapture(event.pointerId)}catch{}
  control.addEventListener('pointermove',move);control.addEventListener('pointerup',end);control.addEventListener('pointercancel',end);update(event);
 });
 palette.addEventListener('pointerdown',event=>{if(event.target.closest('button'))event.preventDefault();});
 function showInspector(){
  if(!markerMenu)return false;
  if(!markerMenu.hidden){resumeNoteTyping();return true;}
  closePalette();
  const editing=document.activeElement===textarea||rich.contains(document.activeElement);
  if(editing&&!active){activate();restore();}
  markerMenu.hidden=false;mountInspector();inspector?.reset();if(inspector?.strip)inspector.strip.scrollLeft=0;
  dialog.querySelector('[data-note-tool="heading"]')?.setAttribute('aria-expanded','true');
  return true;
 }
 function applyFormat(kind){
  if(kind==='marker')return markSelection('highlight');
  if(kind==='marker-underline')return markSelection('underline');
  if(kind==='checklist')return toggleCheckLine();
  if(!['bold','italic','underline','heading','bullet-list','numbered-list'].includes(kind))return false;
  activate();
  restore();
  const doc=document;
  try{
   // Supported by iOS Safari; unlike textarea delimiters, this formats
   // the selection directly and keeps the caret in the editor.
   if(kind==='heading'){
    doc.execCommand('formatBlock',false,'h3');
   }else if(kind==='bullet-list'||kind==='numbered-list'){doc.execCommand(kind==='bullet-list'?'insertUnorderedList':'insertOrderedList',false,null);}
   else doc.execCommand(kind,false,null);
  }catch{return false;}
  remember();sync();
  rich.focus({preventScroll:true});
  return true;
 }
 // A checklist is an actual editable row, not an inserted decorative glyph.
 // Store the familiar marks as text as well, so plain export/search stays useful.
 function checkRow(block,done=false){
  block.dataset.svCheckItem=done?'1':'0';
  const mark=document.createElement('span');decorateCheckMark(mark,done);
  block.prepend(mark,document.createTextNode(' '));
  if(!block.textContent.slice(1).trim()&&!block.querySelector('br'))block.append(document.createElement('br'));
  return mark;
 }
 function rowBody(row){return row.textContent.replace(/^[☐☑]\s*/,'').trim();}
 function setCaret(row,atEnd=true){
  const r=document.createRange();r.selectNodeContents(row);r.collapse(!atEnd);
  if(!atEnd&&row.firstElementChild?.hasAttribute('data-sv-check-mark')){const space=row.firstElementChild.nextSibling;if(space?.nodeType===Node.TEXT_NODE)r.setStart(space,Math.min(1,space.length));else r.setStartAfter(row.firstElementChild);r.collapse(true);}
  rich.focus({preventScroll:true});const sel=getSelection();sel.removeAllRanges();sel.addRange(r);savedRange=r.cloneRange();
 }
 function removeCheck(row){
  row.querySelector(':scope > [data-sv-check-mark]')?.remove();delete row.dataset.svCheckItem;
  const first=row.firstChild;if(first?.nodeType===Node.TEXT_NODE)first.nodeValue=first.nodeValue.replace(/^ /,'');
  if(!row.childNodes.length)row.append(document.createElement('br'));
 }
 function toggleCheckLine(){
  // Plain text uses logical line offsets, including multi-line selections.
  if(!active||!rich.children.length){
   const value=active?rich.textContent:textarea.value;
   let start=plainSelection?.start??textarea.selectionStart,end=plainSelection?.end??textarea.selectionEnd;
   if(active){
    remember();if(savedRange&&rich.contains(savedRange.startContainer)){
     const prefix=document.createRange();prefix.selectNodeContents(rich);prefix.setEnd(savedRange.startContainer,savedRange.startOffset);start=prefix.toString().length;
     prefix.setEnd(savedRange.endContainer,savedRange.endOffset);end=prefix.toString().length;
    }
   }
   activate();const lines=value.split('\n'),first=value.slice(0,start).split('\n').length-1,last=value.slice(0,end).split('\n').length-1;
   let target=null;rich.replaceChildren();
   for(let i=0;i<lines.length;i++){
    const row=document.createElement('div'),legacy=/^[☐☑](?: |$)/.exec(lines[i]);
    row.textContent=legacy?lines[i].slice(legacy[0].length):lines[i];if(!row.textContent)row.append(document.createElement('br'));
    if(legacy||i>=first&&i<=last)checkRow(row,legacy?.[0][0]==='☑');
    rich.append(row);if(i===first)target=row;
   }
   if(target)setCaret(target);sync();return true;
  }
  restore();const sel=getSelection();if(!sel?.rangeCount)return false;
  const selection=sel.getRangeAt(0).cloneRange();
  const element=selection.startContainer.nodeType===Node.ELEMENT_NODE?selection.startContainer:selection.startContainer.parentElement;
  let row=element?.closest('p,div,li,h3,h2');
  if(!row||row===rich||!rich.contains(row)){
   // Wrap only the root inline run containing the caret, never discard styled text.
   let child=selection.startContainer;
   while(child&&child.parentNode!==rich&&child!==rich)child=child.parentNode;
   if(child===rich||!child){child=rich.childNodes[Math.min(selection.startOffset,rich.childNodes.length-1)];}
   row=document.createElement('div');
   if(child){let first=child;const block=n=>n?.nodeType===Node.ELEMENT_NODE&&/^(DIV|P|UL|OL|H2|H3|LI|BR)$/.test(n.tagName);
    while(first.previousSibling&&!block(first.previousSibling))first=first.previousSibling;
    if(block(first)){first.before(row);row.append(document.createElement('br'));}
    else{first.before(row);for(let n=first;n&&!block(n);){const next=n.nextSibling;row.append(n);n=next;}}
   }else{rich.append(row);row.append(document.createElement('br'));}
  }
  let rows=[row];
  if(!selection.collapsed){
   const selected=[...rich.querySelectorAll('div,p,li,h3,h2')].filter(n=>n!==rich&&!n.querySelector('div,p,li,h3,h2')&&selection.intersectsNode(n));
   if(selected.length)rows=selected;
  }
  const remove=rows.every(n=>n.hasAttribute('data-sv-check-item'));
  for(const item of rows){if(remove)removeCheck(item);else if(!item.hasAttribute('data-sv-check-item'))checkRow(item);}
  setCaret(rows.at(-1));sync();return true;
 }
 function toggleDone(mark){
  const row=mark.closest('[data-sv-check-item]');if(!row||!rich.contains(row))return false;
  const done=row.dataset.svCheckItem!=='1';row.dataset.svCheckItem=done?'1':'0';decorateCheckMark(mark,done);sync();return true;
 }
 // Capture the primary tool before the legacy textarea-only handler.
 dialog.addEventListener('click',event=>{
  if(!event.target.closest('[data-note-tool="checklist"]'))return;
  event.preventDefault();event.stopImmediatePropagation();
  document.getElementById('svNoteFormatMenu').hidden=true;
  toggleCheckLine();
 },true);
 rich.addEventListener('pointerdown',event=>{if(event.target.closest('[data-sv-check-mark]'))event.preventDefault();});
 rich.addEventListener('click',event=>{const mark=event.target.closest('[data-sv-check-mark]');if(mark){event.preventDefault();toggleDone(mark);}});
 function checklistEnter(event){
  const sel=getSelection();if(!active||!sel?.rangeCount)return false;
  const range=sel.getRangeAt(0),node=range.startContainer,element=node.nodeType===Node.ELEMENT_NODE?node:node.parentElement,row=element?.closest('[data-sv-check-item]');
  if(!row||!rich.contains(row)||!row.contains(range.endContainer))return false;
  event.preventDefault();
  if(!rowBody(row)){removeCheck(row);setCaret(row);sync();return true;}
  range.deleteContents();const tail=document.createRange();tail.selectNodeContents(row);tail.setStart(range.startContainer,range.startOffset);
  const next=document.createElement('div');next.append(tail.extractContents());checkRow(next,false);row.after(next);setCaret(next,false);sync();return true;
 }
 rich.addEventListener('beforeinput',event=>{if(event.inputType==='insertParagraph')checklistEnter(event);});
 rich.addEventListener('keydown',event=>{
  const mark=event.target.closest('[data-sv-check-mark]');
  if(mark&&[' ','Enter'].includes(event.key)){event.preventDefault();toggleDone(mark);return;}
  if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing)checklistEnter(event);
 });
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
  load,format:applyFormat,getHTML,safeHTML,isActive:()=>active,setLayout,getLayout:()=>({size:noteSize,alignment:noteAlign}),sizes:Object.freeze(sizes.slice()),
  sync,insertText,appendText,showInspector,rememberSelection:remember,
  markerTone:()=>markerTone,
  focus:()=>active&&rich.focus({preventScroll:true})
 });
})();
