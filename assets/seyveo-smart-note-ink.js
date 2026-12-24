/* SEYVEO Smart Notebook · one note, text and ink on the same page.
 * The existing text store and legacy handwriting/art pages are preserved. */
(()=>{
 'use strict';
 if(window.SEYVEO_SMART_NOTE_INK)return;
 const dlg=document.getElementById('noteReviewDialog');
 const form=document.getElementById('noteReviewForm');
 const bar=dlg?.querySelector('.sv-note-tools-compact');
 const modeLabel=dlg?.querySelector('#svNoteInputModeLabel');
 const textarea=document.getElementById('noteReviewText');
 const rich=document.getElementById('svNoteRichEditor');
 if(!dlg||!form||!bar||!textarea)return;
 const capsule=window.SEYVEO_EDITOR_CAPSULE;
 if(!capsule)return;
 capsule.attach(bar,'notebook');
 const create=capsule.button,icon=capsule.icon;
 const textBtn=create('text','Печатать текст','<span class="sv-smart-aa">Aa</span>');
 textBtn.setAttribute('aria-controls','svNoteTopMenu');textBtn.setAttribute('aria-expanded','false');
 const sayviMark='<span class="sv-smart-sayvi-icon" aria-hidden="true"></span>';
 const sayviBtn=create('sayvi','Сэйви — помочь с заметкой',sayviMark);
 const tableBtn=create('table','Вставить таблицу',icon('<rect x="3.1" y="4.5" width="17.8" height="15" rx="1.4"/><path d="M3.1 10h17.8M3.1 15h17.8M10 4.5v15M16 4.5v15"/>'));
 const eraserBtn=create('eraser','Стереть рукопись',icon('<path d="m4.5 14 8.7-8.7a2.3 2.3 0 0 1 3.2 0l3.1 3.1a2.3 2.3 0 0 1 0 3.2L11.3 20H8.2zM9.4 9.1l7.1 7.1M12 20h8.5"/>'));
 const micGlyph=icon('<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M6 11.5a6 6 0 0 0 12 0M12 17.5V21m-3.5 0h7"/>');
 const voiceBtn=create('voice','Голос — диктовка или запись',micGlyph);
 voiceBtn.setAttribute('aria-controls','svSmartVoiceMenu');voiceBtn.setAttribute('aria-expanded','false');
 const paperBtn=create('paper','Стиль бумаги',icon('<rect x="5.7" y="3.7" width="12.6" height="16.6" rx="1.4"/><path d="M8.5 9h7M8.5 12.8h7M8.5 16.5H14"/>'));
 paperBtn.setAttribute('aria-controls','svSmartNotePaperPanel');
 paperBtn.setAttribute('aria-expanded','false');
 const check=bar.querySelector('[data-note-tool="checklist"]');
 const attach=bar.querySelector('[data-note-tool="attachment"]');
 const draw=bar.querySelector('[data-note-tool="draw"]');
 if(!check||!attach||!draw)return;
 draw.setAttribute('aria-label','Писать от руки');draw.title='Писать от руки';
 // Resting capsule: Aa · handwriting · attachments · Sayvi. The eraser is
 // contextual to ink mode; the keyboard accessory remains scrollable.
 bar.insertBefore(textBtn,check);
 bar.insertBefore(draw,check);
 bar.insertBefore(attach,check);
 bar.insertBefore(paperBtn,check);
 bar.insertBefore(voiceBtn,check);
 // Eraser belongs to the separate handwriting rail; never insert it into the text capsule.
 bar.insertBefore(tableBtn,bar.querySelector('[data-note-tool="heading"]'));
 // Popovers must live outside the horizontally clipped scroller. Keep the
 // original nodes and their delegated handlers, never clone a working menu.
 for(const id of ['svNoteAttachmentMenu','svNoteFormatMenu']){
  const menu=document.getElementById(id);if(menu)dlg.append(menu);
 }
 bar.setAttribute('aria-label','Основные инструменты заметки');
 // One continuous horizontal tool ribbon; keep the original control nodes
 // so camera, notes, formatting, paper and handwriting keep their real handlers.
 const textActions=document.getElementById('svNoteTopMenu');
 const formatButton=bar.querySelector('[data-note-tool="heading"]');
 const undoQuick=create('undo','Отменить ввод',icon('<path d="M9 8 5 12l4 4M5 12h8a6 6 0 0 1 6 6"/>'));
 const copyQuick=create('copy','Копировать текст',icon('<rect x="8.5" y="8.5" width="11" height="11" rx="1.8"/><path d="M15.5 8.5V6.1a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.4a2 2 0 0 0 2 2h2.5"/>'));
 const clearQuick=create('clear','Очистить печатный текст',icon('<path d="m4.5 14.5 9-9a2 2 0 0 1 2.8 0l3 3a2 2 0 0 1 0 2.8L11.1 20H8L4.5 16.5a1.5 1.5 0 0 1 0-2Z"/><path d="M11.1 20h9"/>'));
 // Primary order: Aa / pen / attachments / checklist / Sayvi.
 // A short swipe reveals list, real existing table insertion, formatting,
 // templates, voice, undo, copy, and protected clear.
 const layoutChoice=(name,values,label,glyph)=>{
  const wrap=document.createElement('label');wrap.className='sv-note-layout-choice';
  const face=document.createElement('span');face.className='sv-note-layout-face';face.setAttribute('aria-hidden','true');
  const select=document.createElement('select');select.setAttribute('aria-label',label);
  for(const [value,title] of values){const option=document.createElement('option');option.value=value;option.textContent=title;select.append(option);}
  wrap.dataset.noteLayout=name;wrap.append(face);
  wrap.insertAdjacentHTML('beforeend',icon('<path d="m7 10 5 5 5-5"/>'));
  wrap.append(select);return {wrap,face,select,glyph};
 };
 const sizeChoice=layoutChoice('size',[10,11,12,14,16,18,20,22,24,28,32].map(n=>[n,n+' пт']),'Размер шрифта');
 const alignChoice=layoutChoice('align',[['left','Слева'],['center','По центру'],['right','Справа'],['both','По ширине']],'Выравнивание');
 const alignGlyphs={left:'M4 5h16M4 10h10M4 15h16M4 20h10',center:'M4 5h16M7 10h10M4 15h16M7 20h10',right:'M4 5h16M10 10h10M4 15h16M10 20h10',both:'M4 5h16M4 10h16M4 15h16M4 20h16'};
 function paintNoteLayout(){
  const state=window.SEYVEO_NOTE_RICH?.getLayout?.()||{size:12,alignment:'left'};
  sizeChoice.select.value=String(state.size);alignChoice.select.value=state.alignment;
  sizeChoice.face.textContent=state.size+' пт';alignChoice.face.innerHTML=icon('<path d="'+(alignGlyphs[state.alignment]||alignGlyphs.left)+'"/>');
 }
 const applyLayout=()=>{window.SEYVEO_NOTE_RICH?.setLayout?.(Number(sizeChoice.select.value),alignChoice.select.value);paintNoteLayout();};
 sizeChoice.select.addEventListener('change',applyLayout);alignChoice.select.addEventListener('change',applyLayout);
 dlg.addEventListener('seyveo:note-layout',paintNoteLayout);dlg.addEventListener('seyveo:smart-note-open',paintNoteLayout);paintNoteLayout();
 const ribbon=[textBtn,draw,attach,check,voiceBtn,tableBtn,paperBtn,undoQuick,copyQuick,clearQuick];
 // The old Sayvi face no longer belongs to the typing accessory; the
 // Notebook landing retains its native voice dock and porcelain sphere.
 // The old size/alignment selects and formatting launcher duplicated Aa.
 // Keep the launcher only for compatible delegated commands, never as a visible button.
 if(formatButton){formatButton.hidden=true;formatButton.setAttribute('aria-hidden','true');formatButton.tabIndex=-1;}
 bar.addEventListener('pointerdown',event=>{if(event.target.closest('[data-sv-smart-tool="text"],[data-note-tool="checklist"],[data-sv-smart-tool="undo"],[data-sv-smart-tool="copy"]')&&(document.activeElement===textarea||rich?.contains(document.activeElement)))event.preventDefault();});
 for(const button of ribbon)if(button)bar.append(button);
 capsule.prioritize(bar,'notebook');
 bar.setAttribute('aria-label','Прокручиваемые инструменты заметки');
 bar.dataset.svUnifiedTools='true';
 // The former Aa popover remains only as a hidden compatibility host.
 // Reuse its verified undo/copy/clear handlers, without duplicate menus.
 textActions?.querySelectorAll('[data-sv-note-secondary]')?.forEach(button=>button.remove());
 for(const button of [undoQuick,copyQuick,clearQuick]){
  button.addEventListener('click',()=>{
   window.SEYVEO_NOTE_TEXT_ACTIONS?.close?.();
   if(button.dataset.svSmartTool==='undo'){window.SEYVEO_NOTE_TEXT_UNDO?.();return}
   textActions?.querySelector('[data-sv-note-menu="'+button.dataset.svSmartTool+'"]')?.click();
  });
 }
 textBtn.removeAttribute('aria-controls');
 textBtn.setAttribute('aria-expanded','false');

 // Sayvi is an in-note set of editing tools, not a chat or navigation link.
 // Every proposal has a preview and requires a separate Apply tap.
 const sayviPanel=document.createElement('section');
 sayviPanel.id='svSmartNoteSayviPanel';sayviPanel.className='sv-smart-sayvi-panel';
 sayviPanel.setAttribute('role','region');
 sayviPanel.setAttribute('aria-labelledby','svSmartNoteSayviTitle');
 sayviPanel.hidden=true;
 sayviPanel.innerHTML=`<button type="button" class="sv-bottom-menu-grip" data-sv-sayvi-close aria-label="Свернуть инструменты Сэйви"></button><header class="sv-smart-sayvi-head">${sayviMark}<strong id="svSmartNoteSayviTitle">Сэйви · инструменты заметки</strong></header>
  <p class="sv-smart-sayvi-intro">Выбери действие. Исходный текст и рукопись не изменятся без твоего подтверждения.</p>
  <div class="sv-smart-sayvi-actions">
   <button type="button" data-sv-sayvi-action="recognize">${icon('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M7 12h10M7 16h7"/>')}<span>Распознать</span></button>
   <button type="button" data-sv-sayvi-action="correct">${icon('<path d="M5 6h14M5 11h9M5 16h6M15 17l2 2 4-5"/>')}<span>Исправить</span></button>
   <button type="button" data-sv-sayvi-action="smooth">${icon('<path d="M3 18c3-13 7 8 11-5s6-4 7-7M3 21h18"/>')}<span>Выровнять</span></button>
   <button type="button" data-sv-sayvi-action="format">${icon('<path d="M4 6h16M4 10h10M4 14h16M4 18h12"/>')}<span>Оформить</span></button>
  </div>
  <p class="sv-smart-sayvi-status" data-sv-sayvi-status role="status" aria-live="polite"></p>
  <textarea class="sv-smart-sayvi-preview-text" data-sv-sayvi-preview rows="4" aria-label="Проверить предложение Сэйви перед применением" spellcheck="true" hidden></textarea>
  <canvas class="sv-smart-sayvi-preview-ink" data-sv-sayvi-preview-ink width="320" height="150" aria-label="Предпросмотр выровненной рукописи" hidden></canvas>
  <button type="button" class="sv-smart-sayvi-apply" data-sv-sayvi-apply hidden>Применить</button>`;
 dlg.append(sayviPanel);
 const sayviStatus=sayviPanel.querySelector('[data-sv-sayvi-status]');
 const sayviPreview=sayviPanel.querySelector('[data-sv-sayvi-preview]');
 const sayviInkPreview=sayviPanel.querySelector('[data-sv-sayvi-preview-ink]');
 const sayviApply=sayviPanel.querySelector('[data-sv-sayvi-apply]');
 let sayviAbort=null,sayviProposal=null,sayviBusy=false;
 function clearSayviPreview(){
  sayviProposal=null;sayviPreview.hidden=true;sayviInkPreview.hidden=true;
  sayviApply.hidden=true;sayviPreview.value='';
 }
 function closeSayvi(){
  if(sayviAbort){sayviAbort.abort();sayviAbort=null}
  sayviPanel.hidden=true;sayviBtn.setAttribute('aria-expanded','false');
 }
 sayviBtn.setAttribute('aria-expanded','false');

 // Paper is an actual note property. The background is never part of the
 // saved vector strokes, so changing the template cannot erase handwriting.
 const PAPER_STYLES=new Set(['plain','lined','dots','grid']);
 const normalizePaper=value=>PAPER_STYLES.has(value)?value:'plain';
 // The paper pattern is a single full-width sheet behind every control.
 // It is independent of the inset text field and drawing hit region, so
 // rules can continue underneath the glass dock down to the screen edge.
 const paperSheet=document.createElement('div');paperSheet.id='svNotePaperSheet';
 paperSheet.className='sv-note-paper-sheet';paperSheet.setAttribute('aria-hidden','true');
 paperSheet.hidden=true;
 dlg.prepend(paperSheet);
 const paperPanel=document.createElement('section');
 paperPanel.id='svSmartNotePaperPanel';paperPanel.className='sv-smart-paper-panel';
 paperPanel.hidden=true;paperPanel.setAttribute('role','group');
 paperPanel.setAttribute('aria-label','Выбрать стиль бумаги');
 paperPanel.innerHTML=`<button type="button" class="sv-bottom-menu-grip" data-sv-paper-close aria-label="Свернуть настройки бумаги"></button><strong>Стиль бумаги</strong><div class="sv-smart-paper-options">
  <button type="button" data-sv-paper-choice="plain" aria-label="Чистый белый лист"><span class="sv-smart-paper-swatch" aria-hidden="true"></span><span>Чистый</span></button>
  <button type="button" data-sv-paper-choice="lined" aria-label="Бумага в линейку"><span class="sv-smart-paper-swatch" aria-hidden="true"></span><span>Линейка</span></button>
  <button type="button" data-sv-paper-choice="dots" aria-label="Бумага в точку"><span class="sv-smart-paper-swatch" aria-hidden="true"></span><span>Точки</span></button>
  <button type="button" data-sv-paper-choice="grid" aria-label="Бумага в клетку"><span class="sv-smart-paper-swatch" aria-hidden="true"></span><span>Клетка</span></button>
 </div>`;
 dlg.append(paperPanel);
 // The practice outline is a separate, non-interactive SVG plane. Erasing or
 // saving the user's ink never erases, rasterizes, or exports this guide.
 const guides=window.SEYVEO_DRAWING_GUIDES;
 let drawingGuide=null;
 const guideLayer=document.createElement('div');guideLayer.id='svNoteDrawingGuide';guideLayer.hidden=true;guideLayer.setAttribute('aria-hidden','true');dlg.append(guideLayer);
 const guideSection=document.createElement('section');guideSection.id='svNoteDrawingLessons';guideSection.hidden=true;
 if(guides){
  guideSection.innerHTML=`<strong>Учимся рисовать</strong><small>Обводи контур пальцем или стилусом.</small><div class="sv-drawing-lesson-grid">${guides.lessons.map(lesson=>`<button type="button" data-sv-drawing-lesson="${lesson.id}" aria-pressed="false">${guides.markup(lesson.id)}<span>${lesson.name}</span><small>${lesson.level}</small></button>`).join('')}</div><div class="sv-drawing-lesson-actions" hidden><button type="button" data-sv-guide-toggle>Скрыть контур</button><button type="button" data-sv-guide-remove>Без контура</button></div>`;
  paperPanel.append(guideSection);
 }
 const guideActions=guideSection.querySelector('.sv-drawing-lesson-actions');
 function syncGuideControls(){
  guideSection.hidden=!guides||mode==='text';
  if(!guides)return;
  guideSection.querySelectorAll('[data-sv-drawing-lesson]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.svDrawingLesson===drawingGuide?.id)));
  guideActions.hidden=!drawingGuide;
  guideSection.querySelector('[data-sv-guide-toggle]').textContent=drawingGuide?.visible===false?'Показать контур':'Скрыть контур';
 }
 function renderGuide(){
  const g=geometry();
  const visible=!!(dlg.open&&mode!=='text'&&drawingGuide?.visible&&g);
  guideLayer.hidden=!visible;
  if(!visible)return;
  const {frame,id}=drawingGuide,k=g.width/W;
  if(guideLayer.dataset.guideId!==id){guideLayer.innerHTML=guides.markup(id);guideLayer.dataset.guideId=id}
  guideLayer.style.left=frame.x*k+'px';guideLayer.style.top=(frame.y-inkScrollY)*k+'px';
  guideLayer.style.width=frame.width*k+'px';guideLayer.style.height=frame.height*k+'px';
 }
 function chooseGuide(id){
  if(!guides||active||mode==='text')return;
  const g=geometry();if(!g)return;
  const scale=W/g.width;
  const top=Math.max(0,document.getElementById('svNoteDone').getBoundingClientRect().bottom-g.rect.top+8)*scale+inkScrollY;
  const bottom=Math.max(0,inkPicker.getBoundingClientRect().top-g.rect.top-8)*scale+inkScrollY;
  const frame=drawingGuide?.id===id?drawingGuide.frame:guides.frameFor(top,bottom);
  const next=guides.normalize({id,frame,visible:true});if(!next)return;
  updateGuide(next);
 }
 function updateGuide(next){
  const previous=drawingGuide;
  drawingGuide=next;
  // No blank record is created by browsing the exercises.
  if((strokes.length||noteId)&&!save()){drawingGuide=previous;}
  syncGuideControls();renderGuide();closePaper(true);
 }
 guideSection.addEventListener('click',event=>{
  const lesson=event.target.closest('[data-sv-drawing-lesson]');
  if(lesson){chooseGuide(lesson.dataset.svDrawingLesson);return}
  if(!drawingGuide)return;
  if(event.target.closest('[data-sv-guide-toggle]'))updateGuide({...drawingGuide,visible:!drawingGuide.visible});
  else if(event.target.closest('[data-sv-guide-remove]'))updateGuide(null);
 });
 let paperStyle='plain';
 const paperTrigger=paperBtn;
 const inkTools=document.createElement('div');
 inkTools.className='sv-smart-ink-tools';inkTools.hidden=true;
 inkTools.setAttribute('role','toolbar');inkTools.setAttribute('aria-label','Инструменты рукописного ввода');
 inkTools.innerHTML=`<button type="button" data-sv-ink-tool="undo" aria-label="Отменить штрих" title="Отменить штрих">${icon('<path d="m9.5 8-4.6 4 4.6 4M4.9 12h9c4.5 0 6.5 3.5 5.5 7.2"/>')}</button>
  <button type="button" data-sv-ink-tool="eraser" aria-label="Ластик. Удержать, чтобы удалить все штрихи" title="Ластик · удержать для очистки">${icon('<path d="m5 14.5 8.3-8.3a2.1 2.1 0 0 1 3 0l2.3 2.3a2.1 2.1 0 0 1 0 3l-7.3 7.3H8.8zM9.4 10l6.1 6.1M12.4 18.8H20"/>')}</button>
  <button type="button" data-sv-ink-tool="width" aria-label="Инструмент письма и толщина" aria-expanded="false">${icon('<path d="M5 6.5h7" stroke-width="1.2"/><path d="M5 12h11" stroke-width="1.6"/><path d="M5 17.5h15" stroke-width="2"/>')}</button>
  <button type="button" data-sv-ink-tool="color" aria-label="Цвет пера"><span class="sv-smart-ink-color-preview" aria-hidden="true"></span></button>
  <button type="button" data-sv-ink-tool="paper" aria-label="Стиль бумаги">${icon('<rect x="5.7" y="3.7" width="12.6" height="16.6" rx="1.4"/><path d="M8.5 9h7M8.5 12.8h7M8.5 16.5H14"/>')}</button>
  <button type="button" data-sv-ink-tool="redo" aria-label="Повторить отменённый штрих" title="Повторить штрих" disabled>${icon('<path d="m14.5 8 4.6 4-4.6 4M19.1 12h-9c-4.5 0-6.5 3.5-5.5 7.2"/>')}</button>`;
 capsule.prioritize(inkTools,'notebook-ink');
 dlg.append(inkTools);
 const inkEraser=inkTools.querySelector('[data-sv-ink-tool="eraser"]');
 const inkUndoBtn=inkTools.querySelector('[data-sv-ink-tool="undo"]');
 const inkRedoBtn=inkTools.querySelector('[data-sv-ink-tool="redo"]');
 const inkPaperBtn=inkTools.querySelector('[data-sv-ink-tool="paper"]');
 inkPaperBtn.setAttribute('aria-controls','svSmartNotePaperPanel');
 inkPaperBtn.setAttribute('aria-expanded','false');
 const inkWidthBtn=inkTools.querySelector('[data-sv-ink-tool="width"]');
 const inkColorBtn=inkTools.querySelector('[data-sv-ink-tool="color"]');
 const voiceMenu=document.createElement('div');
 voiceMenu.id='svSmartVoiceMenu';voiceMenu.className='sv-smart-voice-menu';voiceMenu.hidden=true;
 voiceMenu.setAttribute('role','group');voiceMenu.setAttribute('aria-label','Голосовые инструменты');
 voiceMenu.innerHTML=`<button type="button" data-sv-voice-action="dictate">${micGlyph}<span>Диктовка</span></button>
  <button type="button" data-sv-voice-action="record">${icon('<circle cx="6" cy="12" r="2.1" fill="currentColor" stroke="none"/><path d="M11 9v6M14 6v12M17 9v6M20 10.5v3"/>')}<span>Записать аудио</span></button>`;
 dlg.append(voiceMenu);
 const INK_COLORS=[
  ['#171e29','Графит'],['#77828d','Серебро'],['#2e6fb4','Синий'],
  ['#216d68','Изумруд SEYVEO'],['#38955b','Зелёный'],['#c59637','Золотой'],
  ['#d4514d','Красный'],['#8a65b3','Фиолетовый']
 ];
 const INK_WIDTHS=Array.from({length:70},(_,i)=>i+1);
 const INK_STYLES={pen:'Ручка',pencil:'Карандаш',marker:'Маркер',brush:'Кисть',line:'Линейка',calligraphy:'Каллиграфия',watercolor:'Акварель',oil:'Масло',spray:'Аэрограф'};
 const baseWidths={pen:5,pencil:3,marker:22,brush:12,line:5,calligraphy:9,watercolor:18,oil:15,spray:18};
 const baseOpacities={pen:1,pencil:.8,marker:.42,brush:1,line:1,calligraphy:.98,watercolor:.8,oil:1,spray:.8};
 let inkOpacities={...baseOpacities};
  function noteInstrument(kind,accent){
  if(kind==='line')return '<svg class="sv-studio-tool-art" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 112" aria-hidden="true"><defs><linearGradient id="svNoteRulerGraphite"><stop stop-color="#18534c"/><stop offset="1" stop-color="#79a69d"/></linearGradient></defs><rect x="4" y="13" width="34" height="108" rx="1" fill="url(#svNoteRulerGraphite)"/><path d="M6 17h12M6 24h5M6 31h5M6 38h5M6 45h10M6 52h5M6 59h5M6 66h5M6 73h12M6 80h5M6 87h5M6 94h5M6 101h10M6 108h5" fill="none" stroke="#e6f4ee" stroke-opacity=".85" stroke-width="1"/></svg>';
  const id='sv-note-markup-'+kind,body='url(#'+id+'-body)',tip='url(#'+id+'-tip)',metal='url(#'+id+'-metal)',pink='url(#'+id+'-pink)';
  const r=(x,y,w,h,rx,fill)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'" fill="'+fill+'"/>';
  const p=(d,fill)=>'<path d="'+d+'" fill="'+fill+'"/>';
  const line=(d,stroke,opacity='.6',w='1')=>'<path d="'+d+'" fill="none" stroke="'+stroke+'" stroke-opacity="'+opacity+'" stroke-width="'+w+'" stroke-linecap="round"/>';
  const percent=()=>'<text x="24" y="103" font-size="8" text-anchor="middle" fill="#e8f6f0" font-family="Arial,sans-serif">'+Math.round((inkOpacities[kind]??1)*100)+'</text>';
  const ring=(y,w=22,h=5,material=tip)=>r((48-w)/2,y,w,h,1,material);
  const shade=(hex,t)=>{const v=/^#[0-9a-f]{6}$/i.test(hex)?hex:'#216d68';return '#'+[1,3,5].map(i=>{const n=parseInt(v.slice(i,i+2),16);return Math.round(t>0?n+(255-n)*t:n*(1+t)).toString(16).padStart(2,'0')}).join('')};
  const ceramic='url(#'+id+'-ceramic)';
  const defs='<defs><linearGradient id="'+id+'-ceramic"><stop stop-color="#94aaa3"/><stop offset=".23" stop-color="#e2efe9"/><stop offset=".52" stop-color="#ffffff"/><stop offset=".79" stop-color="#c6dbd3"/><stop offset="1" stop-color="#7d9d91"/></linearGradient><linearGradient id="'+id+'-body"><stop stop-color="#0d453d"/><stop offset=".16" stop-color="#34796d"/><stop offset=".39" stop-color="#87bbb0"/><stop offset=".60" stop-color="#408f80"/><stop offset=".85" stop-color="#185c51"/><stop offset="1" stop-color="#0d453d"/></linearGradient><linearGradient id="'+id+'-tip"><stop stop-color="'+shade(accent,-.30)+'"/><stop offset=".32" stop-color="'+shade(accent,.08)+'"/><stop offset=".52" stop-color="'+shade(accent,.22)+'"/><stop offset=".77" stop-color="'+accent+'"/><stop offset="1" stop-color="'+shade(accent,-.32)+'"/></linearGradient><linearGradient id="'+id+'-metal"><stop stop-color="#648b83"/><stop offset=".4" stop-color="#e4f2ec"/><stop offset=".64" stop-color="#a8c7bd"/><stop offset="1" stop-color="#376b60"/></linearGradient><linearGradient id="'+id+'-pink"><stop stop-color="#b77980"/><stop offset=".42" stop-color="#eeb2b7"/><stop offset=".7" stop-color="#d89da3"/><stop offset="1" stop-color="#a86670"/></linearGradient></defs>';
  const art={
   pen:r(12,72,24,46,0,body)+p('M12 73Q15 57 17 46L20 25Q24 23 28 25L31 46Q33 57 36 73Z',body)+p('M20 27L22.4 15Q24 11 25.6 15L28 27Z',ceramic)+ring(70,28,5,ceramic)+line('M15 79V114','#73777a','.13'),
   pencil:r(13,53,22,65,0,body)+r(15,35,18,20,2,body)+r(18,24,12,13,2,body)+r(21,15,6,11,1,body)+p('M21 16L24 8L27 16Z',tip)+r(12,83,24,3,1,'#10443c')+line('M16 56V81','#797b7c','.15'),
   marker:r(11,58,26,60,0,body)+p('M11 59Q11 52 15 47L18 39V21H30V39L33 47Q37 52 37 59Z',body)+p('M16 22V10L32 1V22Z',tip)+ring(55,29,12)+line('M15 73V115','#858789','.12')+percent(),
   eraser:r(11,39,26,79,0,body)+p('M10 40V20Q10 13 17 13H31Q38 13 38 20V40Z',pink)+line('M10 40H38','#154d43','.65')+line('M15 45V115','#7f8081','.10'),
   brush:r(12,62,24,56,0,body)+p('M12 63Q12 49 17 32L24 12Q30 28 34 44L36 63Z',body)+line('M19 31L26 22M16 40L29 28M14 49L32 35M13 57L34 43M16 63L35 51','#cce8df','.46','2.3')+line('M16 68V115','#cce8df','.13'),
   calligraphy:r(13,76,22,42,0,body)+p('M13 77L17 57L20 31H28L31 57L35 77Z',body)+p('M19 32L22.5 15Q24 11 25.5 15L29 32Z',tip)+ring(73,25,4)+percent(),
   // Additional instruments use the same graphite body, ceramic highlights and baseline as the main set.
   watercolor:r(13,65,22,53,0,body)+p('M13 66L11 46Q11 42 14 41H34Q37 42 37 46L35 66Z',metal)+line('M15 46L17 64','#b9bec0','.38')+line('M12 43H36','#9ca1a3','.6')+p('M14 41Q14 29 18 20L24 8Q28 15 31 22Q34 31 34 41Z',body)+p('M20 17L24 8L28 17Q24 15 20 17Z',tip)+line('M20 22Q17 31 17 40','#a1a3a4','.36')+line('M25 21L26 39','#828689','.3')+line('M16 70V115','#858789','.19'),
   oil:r(12,65,24,53,0,body)+p('M12 66L9 43Q9 40 12 40H36Q39 40 39 43L36 66Z',metal)+line('M11 42H37','#b5b9bb','.54')+line('M14 45L17 64','#a4a8aa','.35')+p('M12 41L11 17L37 10L36 41Z',body)+p('M11 17L37 10L37 17L12 24Z',tip)+line('M16 24V39M21 23V39M26 21V39M31 20V39','#929598','.40','.9')+line('M16 70V115','#858789','.19'),
   spray:r(13,61,22,57,0,body)+r(10,44,28,18,2,metal)+line('M12 45H36','#b3b8ba','.55')+line('M12 60H36','#154d43','.7')+r(17,26,14,19,2,body)+r(20,12,8,16,2,metal)+r(21,8,6,7,1,ceramic)+r(18,32,12,5,1,tip)+line('M22 17V25','#bfc4c6','.45')+line('M16 66V115','#858789','.19')
  }[kind];
  return art?'<svg class="sv-studio-tool-art" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 112" aria-hidden="true" focusable="false">'+defs+art+'</svg>':'';
 }
 const INK_STYLE_NAMES=new Set(Object.keys(INK_STYLES));
 let inkStyle='pen';
 let inkWidths={...baseWidths};

 const validColor=value=>/^#[0-9a-f]{6}$/i.test(String(value||''))?String(value).toLowerCase():null;
 let penColor='#171e29',penWidth=5,eraserWidth=35;
 const inkPicker=document.createElement('section');
 inkPicker.id='svSmartInkPicker';inkPicker.className='sv-smart-ink-picker';inkPicker.hidden=true;
 inkPicker.setAttribute('role','group');inkPicker.setAttribute('aria-label','Параметры пера');

 inkPicker.classList.add('sv-note-markup-picker');
 inkPicker.innerHTML=`<div data-sv-ink-picker="styles" hidden>
 <div class="sv-note-markup-head"><button type="button" data-note-markup-close aria-label="Закрыть инструменты">${icon('<path d="m6 9 6 6 6-6"/>')}</button></div>
 <div class="sv-smart-ink-style-options">${['pen','pencil','marker','eraser','brush','line','calligraphy','watercolor','oil','spray'].map(tool=>[tool,tool==='eraser'?'Ластик':INK_STYLES[tool]]).map(([tool,label])=>`<button type="button" data-sv-pen-style="${tool}" aria-pressed="false" aria-label="${label}" title="${label}"></button>`).join('')}</div></div>
 <div data-sv-ink-picker="width" hidden>
 <label class="sv-note-markup-range"><span>Толщина</span><input type="range" min="1" max="70" step="1" aria-label="Толщина линии" data-note-markup-width><output data-note-width-value></output></label>
 <label class="sv-note-markup-range"><span>Непрозрачность</span><input type="range" min="10" max="100" step="1" aria-label="Непрозрачность кисти" data-note-markup-opacity><output data-note-opacity-value></output></label>
 <div class="sv-note-markup-colors">${INK_COLORS.map(([color,name])=>`<button type="button" data-note-markup-color="${color}" aria-label="${name}" style="--ink-swatch:${color}"></button>`).join('')}<button type="button" class="sv-note-markup-custom" aria-label="Точная палитра" data-note-markup-custom></button></div></div>`;
 const widthRange=inkPicker.querySelector('[data-note-markup-width]'),opacityRange=inkPicker.querySelector('[data-note-markup-opacity]'),customInk=inkPicker.querySelector('[data-note-markup-custom]');

 dlg.append(inkPicker);
 // One bottom markup tray. Inline geometry deliberately replaces legacy side rails.
 const force=(node,values)=>{for(const [key,value] of Object.entries(values))node.style.setProperty(key,value,'important');};
 const originalDock=dlg.querySelector('.sv-note-tool-row');
 const originalDockDisplay=originalDock?.style.getPropertyValue('display')||'';
 const originalDockPriority=originalDock?.style.getPropertyPriority('display')||'';
 const brushRow=inkPicker.querySelector('.sv-smart-ink-style-options');
 const styleSection=inkPicker.querySelector('[data-sv-ink-picker="styles"]');
 const configSection=inkPicker.querySelector('[data-sv-ink-picker="width"]');
 const trayHead=inkPicker.querySelector('.sv-note-markup-head');
 const exitInk=trayHead.querySelector('[data-note-markup-close]');
 const colorMenuButton=document.createElement('button');colorMenuButton.type='button';colorMenuButton.className='sv-note-markup-palette';colorMenuButton.setAttribute('aria-label','Цвет, толщина и прозрачность');colorMenuButton.setAttribute('aria-expanded','false');colorMenuButton.innerHTML='<i aria-hidden="true"></i>';
 exitInk.textContent='Aa';exitInk.setAttribute('aria-label','Вернуться к тексту');
 trayHead.replaceChildren(exitInk,inkUndoBtn,inkRedoBtn,inkPaperBtn,colorMenuButton);
 inkPicker.insertBefore(configSection,styleSection);inkPicker.append(trayHead);
 // Exact colour is an in-app panel, not the device's native input[type=color] dialog.
 const precisePanel=document.createElement('section');
 precisePanel.id='svNoteInkPrecise';precisePanel.hidden=true;
 precisePanel.setAttribute('role','group');precisePanel.setAttribute('aria-label','Точная палитра');
 precisePanel.innerHTML=`<header><strong>Точный цвет</strong><button type="button" data-ink-color-cancel aria-label="Закрыть палитру">×</button></header>
 <div class="sv-draw-color-field" tabindex="0" role="group" aria-label="Насыщенность и яркость: перетащите точку или используйте стрелки"><i></i></div>
 <input data-ink-hue type="range" min="0" max="359" value="0" aria-label="Цветовой тон">
 <div class="sv-draw-color-values"><span data-ink-sample aria-hidden="true"></span><label>HEX <input data-ink-hex type="text" maxlength="7" spellcheck="false" autocomplete="off" aria-label="HEX цвета"></label><button type="button" data-ink-color-apply>Готово</button></div>`;
 inkPicker.insertBefore(precisePanel,styleSection);
 const field=precisePanel.querySelector('.sv-draw-color-field'),thumb=field.querySelector('i'),hue=precisePanel.querySelector('[data-ink-hue]'),hexField=precisePanel.querySelector('[data-ink-hex]'),sample=precisePanel.querySelector('[data-ink-sample]'),applyExact=precisePanel.querySelector('[data-ink-color-apply]');
 const clamp01=n=>Math.min(1,Math.max(0,n));
 const hexToHSV=hex=>{
  const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),v=Math.max(r,g,b),min=Math.min(r,g,b),d=v-min;
  const h=!d?0:v===r?60*((g-b)/d+6)%360:v===g?60*((b-r)/d+2):60*((r-g)/d+4);
  return {h,s:v?d/v:0,v};
 };
 const hsvToHex=({h,s,v})=>{
  const c=v*s,x=c*(1-Math.abs((h/60)%2-1)),m=v-c,sector=Math.floor(h/60)%6;
  return '#'+[[c,x,0],[x,c,0],[0,c,x],[0,x,c],[x,0,c],[c,0,x]][sector].map(n=>Math.round((n+m)*255).toString(16).padStart(2,'0')).join('');
 };
 let preciseDraft={h:0,s:0,v:0},colorPointer=null;
 function syncPrecise(updateHex=true){
  const hex=hsvToHex(preciseDraft);
  field.style.setProperty('--sv-color-hue','hsl('+preciseDraft.h+' 100% 50%)');
  thumb.style.left=(preciseDraft.s*100)+'%';thumb.style.top=((1-preciseDraft.v)*100)+'%';
  sample.style.background=hex;thumb.style.background=hex;hue.value=String(Math.round(preciseDraft.h)%360);
  if(updateHex)hexField.value=hex.toUpperCase();
  applyExact.disabled=!validColor(hexField.value);
 }
 function openPrecise(){
  if(!dlg.open)return;resetInkTip();preciseDraft=hexToHSV(penColor);
  configSection.hidden=true;force(configSection,{display:'none'});precisePanel.hidden=false;
  colorMenuButton.setAttribute('aria-expanded','true');syncPrecise();
 }
 function leavePrecise(){
  precisePanel.hidden=true;colorPointer=null;syncConfig(true);syncInkPicker();syncTrayMenus();
 }
 function fieldPoint(event){
  const r=field.getBoundingClientRect();preciseDraft.s=clamp01((event.clientX-r.left)/r.width);preciseDraft.v=1-clamp01((event.clientY-r.top)/r.height);syncPrecise();
 }
 field.addEventListener('pointerdown',event=>{if(event.button>0||colorPointer!==null)return;event.preventDefault();colorPointer=event.pointerId;try{field.setPointerCapture(event.pointerId)}catch{}fieldPoint(event);});
 field.addEventListener('pointermove',event=>{if(colorPointer===event.pointerId){event.preventDefault();fieldPoint(event);}});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])field.addEventListener(event,e=>{if(e.pointerId===colorPointer)colorPointer=null});
 field.addEventListener('keydown',e=>{const step=e.shiftKey ? .1 : .025;if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();if(e.key==='ArrowLeft')preciseDraft.s=clamp01(preciseDraft.s-step);if(e.key==='ArrowRight')preciseDraft.s=clamp01(preciseDraft.s+step);if(e.key==='ArrowUp')preciseDraft.v=clamp01(preciseDraft.v+step);if(e.key==='ArrowDown')preciseDraft.v=clamp01(preciseDraft.v-step);syncPrecise();});
 hue.addEventListener('input',()=>{preciseDraft.h=Number(hue.value);syncPrecise();});
 hexField.addEventListener('input',()=>{const hex=validColor(hexField.value);if(hex){preciseDraft=hexToHSV(hex);syncPrecise(false);}else applyExact.disabled=true;});
 hexField.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();applyExact.click();}});
 precisePanel.querySelector('[data-ink-color-cancel]').addEventListener('click',leavePrecise);
 applyExact.addEventListener('click',()=>{const hex=validColor(hexField.value);if(!hex)return;precisePanel.hidden=true;selectInkColor(hex);leavePrecise();});
 force(inkTools,{display:'none'});
 force(inkPicker,{position:'absolute',inset:'auto 0 0 0',top:'auto',bottom:'0',left:'0',right:'0',transform:'none',width:'100%','max-width':'none','min-width':'0','box-sizing':'border-box',margin:'0',padding:'8px 12px max(2px,env(safe-area-inset-bottom,0px))','border':'0','border-top':'1px solid var(--sv-draw-edge)','border-radius':'20px 20px 0 0','background':'var(--sv-draw-surface)','background-image':'var(--sv-draw-sheen)',color:'var(--sv-draw-text)','box-shadow':'0 -6px 24px var(--sv-draw-shadow),inset 0 1px 0 var(--sv-draw-highlight)','backdrop-filter':'blur(16px)','-webkit-backdrop-filter':'blur(16px)','overflow-x':'hidden','overflow-y':'auto','max-height':'min(370px,64dvh)','z-index':'95','opacity':'1'});
 force(styleSection,{display:'block',margin:'0',padding:'0',width:'100%'});
 force(brushRow,{display:'flex','flex-direction':'row','flex-wrap':'nowrap','align-items':'flex-end','justify-content':'safe center',gap:'2px',width:'100%','min-width':'0','max-width':'680px',margin:'0 auto',padding:'0','overflow-x':'auto','overflow-y':'hidden','scrollbar-width':'none','-webkit-overflow-scrolling':'touch','background':'transparent','border':'0'});
 force(trayHead,{display:'grid','grid-template-columns':'repeat(5,minmax(0,1fr))','align-items':'center','justify-items':'center',gap:'0',width:'100%','max-width':'680px',margin:'0 auto',padding:'4px 0 0','border-top':'1px solid var(--sv-draw-edge)'});
 for(const button of trayHead.querySelectorAll('button')){
  force(button,{display:'grid','place-items':'center',flex:'0 1 44px',width:'44px','min-width':'0','max-width':'44px',height:'44px','min-height':'44px','max-height':'44px',margin:'0',padding:'0',border:'0','border-radius':'50%',background:'transparent','box-shadow':'none',color:'var(--sv-draw-jade)','font-size':'17px',transform:'none'});
  const glyph=button.querySelector('svg');if(glyph)force(glyph,{width:'20px',height:'20px',color:'var(--sv-draw-jade)',stroke:'currentColor',fill:'none'});
 }
 const colorRing=colorMenuButton.querySelector('i');force(colorRing,{display:'block',position:'relative',width:'27px',height:'27px','border-radius':'50%',background:'conic-gradient(#ff453a,#ffcc00,#30d158,#64d2ff,#0a84ff,#bf5af2,#ff453a)'});
 const colorCenter=document.createElement('i');colorRing.append(colorCenter);force(colorCenter,{position:'absolute',inset:'4px','border-radius':'50%',background:'var(--note-markup-ink,#171e29)',border:'1px solid var(--sv-draw-edge)'});
 const markupStyle=document.createElement('style');markupStyle.id='svNotebookBottomMarkup';
 markupStyle.textContent=`
 /* A single tactile jade/pearl tray. The page itself keeps its original paper. */
 #noteReviewDialog{
  --sv-draw-surface:rgba(242,248,244,.97);--sv-draw-sheen:linear-gradient(150deg,#ffffff73,transparent 58%,#d1e4dc6b);
  --sv-draw-text:#193833;--sv-draw-jade:#116653;--sv-draw-edge:#b9d1c8;--sv-draw-shadow:#153d2a15;--sv-draw-highlight:#ffffffb0;
  --sv-draw-muted:#52716a;--sv-draw-card:#ffffffac;--sv-draw-track:#cddfd8;--sv-draw-pearl:#fff;
 }
 html:root[data-theme=dark] #noteReviewDialog{
  --sv-draw-surface:rgba(16,39,48,.98);--sv-draw-sheen:linear-gradient(150deg,#244b4c8f,transparent 65%,#0d222e80);
  --sv-draw-text:#e8f4ef;--sv-draw-jade:#a5dccc;--sv-draw-edge:#355c5c;--sv-draw-shadow:#0005;--sv-draw-highlight:#d5fff024;
  --sv-draw-muted:#b1cec5;--sv-draw-card:#28494c;--sv-draw-track:#305052;--sv-draw-pearl:#d1ede3;
 }
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker .sv-note-markup-head button:disabled{opacity:.33!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker .sv-note-markup-head button svg{filter:drop-shadow(0 -.65px .1px var(--sv-draw-highlight)) drop-shadow(0 1px .45px #0a46305c)!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker .sv-note-markup-head button:not(:disabled){text-shadow:0 -1px 0 var(--sv-draw-highlight),0 1px 1px #0a46305e!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker .sv-note-markup-head button:disabled svg{filter:none!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker .sv-note-markup-range{display:grid!important;grid-template-columns:104px minmax(0,1fr) 44px!important;align-items:center!important;gap:6px!important;font:550 12px/1.2 system-ui!important;color:var(--sv-draw-text)!important;white-space:nowrap!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker .sv-note-markup-range > span{color:var(--sv-draw-text)!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker :is(.sv-note-markup-range,.sv-note-markup-colors)[hidden]{display:none!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker .sv-note-markup-range output{color:var(--sv-draw-text)!important;text-align:right!important;white-space:nowrap!important;font:600 12px/1.2 system-ui!important;font-variant-numeric:tabular-nums}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker input[type=range]{appearance:none!important;-webkit-appearance:none!important;min-width:0!important;width:100%!important;height:24px!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important;box-shadow:none!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker input[type=range]::-webkit-slider-runnable-track{height:5px!important;border-radius:999px!important;background:linear-gradient(to right,#328775 var(--note-range-progress),var(--sv-draw-track) var(--note-range-progress))!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker input[type=range]::-webkit-slider-thumb{-webkit-appearance:none!important;width:19px!important;height:19px!important;margin-top:-7px!important;border:1px solid #6a9c90!important;border-radius:50%!important;background:radial-gradient(circle at 34% 25%,#fff,#d5ede4 43%,#8ab5a7 100%)!important;box-shadow:0 1px 3px #12473738!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker input[type=range]::-moz-range-thumb{width:19px!important;height:19px!important;border:1px solid #6a9c90!important;border-radius:50%!important;background:radial-gradient(circle at 34% 25%,#fff,#d5ede4 43%,#8ab5a7 100%)!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker .sv-note-markup-colors{display:flex!important;justify-content:space-between!important;align-items:center!important;gap:4px!important;min-height:36px!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker .sv-note-markup-colors > button{display:block!important;position:relative!important;flex:0 1 27px!important;width:27px!important;height:27px!important;min-width:0!important;min-height:27px!important;padding:0!important;border:1px solid #ffffff70!important;border-radius:50%!important;background:var(--ink-swatch)!important;box-shadow:inset 0 1px 1px #ffffff42,0 1px 3px #103e3020!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker .sv-note-markup-colors button[aria-pressed=true]{outline:1.6px solid var(--sv-draw-jade)!important;outline-offset:2px!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker .sv-note-markup-colors > button.sv-note-markup-custom{background:conic-gradient(#e66e68,#eacb65,#68b27b,#55b7bf,#527cba,#a47ac0,#e66e68)!important;overflow:hidden!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker .sv-ink-personalization{margin:4px 0 0!important;padding:7px 0 0!important;border-color:var(--sv-draw-edge)!important;gap:5px!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker .sv-ink-personalization > strong{color:var(--sv-draw-muted)!important;opacity:1!important;font-size:12px!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker .sv-ink-personalization > button{color:var(--sv-draw-text)!important;background:var(--sv-draw-card)!important;border:1px solid var(--sv-draw-edge)!important;border-radius:13px!important;min-height:40px!important;font-weight:600!important;box-shadow:inset 0 1px 0 var(--sv-draw-highlight)!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker .sv-smart-ink-style-options button svg{filter:drop-shadow(1px 2px 1px #174b3428)!important;transition:transform .19s cubic-bezier(.2,.8,.2,1)!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker .sv-smart-ink-style-options button[aria-pressed=true] svg{filter:drop-shadow(0 1px 1px #164c4066)!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker .sv-smart-ink-style-options button:focus-visible{outline:2px solid var(--sv-draw-jade)!important;outline-offset:-2px!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > .sv-markup-tool-tooltip{background:linear-gradient(160deg,#2c8a77,#095545)!important;color:#fff!important;border:1px solid #6ea798!important;box-shadow:0 4px 10px #0d4c3830,inset 0 1px 0 #ffffff35!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] > .sv-markup-tool-tooltip::after{border-top-color:#095545!important}
 /* Unified colour picker: no OS modal. Controls stay in the same tray. */
 #noteReviewDialog #svNoteInkPrecise[hidden]{display:none!important}
 html:root body dialog#noteReviewDialog #svNoteInkPrecise:not([hidden]){display:grid!important;gap:7px!important;width:100%!important;max-width:680px!important;margin:0 auto 6px!important;padding:2px 0 6px!important;color:var(--sv-draw-text)!important}
 #noteReviewDialog #svNoteInkPrecise header{display:flex!important;justify-content:space-between!important;align-items:center!important;height:30px!important}
 #noteReviewDialog #svNoteInkPrecise header strong{font:650 13px/1 system-ui!important;color:var(--sv-draw-text)!important}
 #noteReviewDialog #svNoteInkPrecise header button{border:0!important;background:transparent!important;color:var(--sv-draw-jade)!important;font-size:24px!important;width:36px!important;height:32px!important;padding:0!important;line-height:1!important}
 #noteReviewDialog #svNoteInkPrecise .sv-draw-color-field{position:relative!important;height:clamp(72px,15dvh,125px)!important;width:100%!important;border-radius:12px!important;border:1px solid var(--sv-draw-edge)!important;box-sizing:border-box!important;touch-action:none!important;background:linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,transparent),var(--sv-color-hue,#f00)!important}
 #noteReviewDialog #svNoteInkPrecise .sv-draw-color-field:focus-visible{outline:2px solid var(--sv-draw-jade)!important;outline-offset:3px!important}
 #noteReviewDialog #svNoteInkPrecise .sv-draw-color-field i{position:absolute!important;width:20px!important;height:20px!important;border:2px solid #fff!important;border-radius:50%!important;box-sizing:border-box!important;box-shadow:0 0 0 1px #0006,0 1px 4px #0005!important;transform:translate(-50%,-50%)!important;pointer-events:none!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker input[type=range][data-ink-hue]::-webkit-slider-runnable-track{height:8px!important;background:linear-gradient(to right,red,#ff0,#0f0,#0ff,#00f,#f0f,red)!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker input[type=range][data-ink-hue]::-webkit-slider-thumb{margin-top:-5.5px!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker input[type=range][data-ink-hue]::-moz-range-track{height:8px!important;border-radius:8px!important;background:linear-gradient(to right,red,#ff0,#0f0,#0ff,#00f,#f0f,red)!important}
 #noteReviewDialog #svNoteInkPrecise .sv-draw-color-values{display:grid!important;grid-template-columns:36px minmax(0,1fr) auto!important;align-items:center!important;gap:9px!important}
 #noteReviewDialog #svNoteInkPrecise [data-ink-sample]{width:34px!important;height:34px!important;border-radius:10px!important;box-shadow:inset 0 1px 0 #ffffff66!important;border:1px solid var(--sv-draw-edge)!important;box-sizing:border-box!important}
 #noteReviewDialog #svNoteInkPrecise label{display:flex!important;gap:6px!important;align-items:center!important;color:var(--sv-draw-muted)!important;font:500 11px/1 system-ui!important;min-width:0!important}
 #noteReviewDialog #svNoteInkPrecise [data-ink-hex]{width:100%!important;min-width:0!important;max-width:110px!important;height:36px!important;box-sizing:border-box!important;margin:0!important;padding:6px 8px!important;border-radius:9px!important;border:1px solid var(--sv-draw-edge)!important;color:var(--sv-draw-text)!important;background:var(--sv-draw-card)!important;font:600 12px/1 monospace!important;box-shadow:none!important}
 #noteReviewDialog #svNoteInkPrecise [data-ink-color-apply]{height:36px!important;padding:0 14px!important;border-radius:999px!important;background:linear-gradient(145deg,#287b6a,#0d584a)!important;border:0!important;color:#fff!important;font:600 12px/1 system-ui!important}
 #noteReviewDialog #svNoteInkPrecise [data-ink-color-apply]:disabled{opacity:.45!important}
 @media(max-width:350px){html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open] #svSmartInkPicker .sv-note-markup-range{grid-template-columns:92px minmax(0,1fr) 36px!important;font-size:11px!important;gap:4px!important}}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open].sv-smart-inking > #noteReviewTitle{transition:opacity .18s ease!important;pointer-events:none!important}
 html:root body dialog#noteReviewDialog.notes-dialog.note-review-dialog[open].sv-smart-inking.sv-ink-stroking > #noteReviewTitle{opacity:0!important}
 @media(prefers-reduced-motion:reduce){#noteReviewDialog #svSmartInkPicker .sv-smart-ink-style-options button svg{transition:none!important}}
 `;document.head.append(markupStyle);
 const syncConfig=show=>{
  precisePanel.hidden=true;colorPointer=null;configSection.hidden=!show;force(configSection,{display:show?'grid':'none',gap:'5px',width:'100%','max-width':'680px',margin:'0 auto',padding:'4px 0 8px',border:'0'});
  colorMenuButton.setAttribute('aria-expanded',String(show));inkWidthBtn.setAttribute('aria-expanded',String(show));
  if(handwritingButton?.parentElement)force(handwritingButton.parentElement,{display:show&&mode!=='eraser'?'block':'none'});
 };
 // Reuse the original graphite markup tooltip material and behavior. Keep the
 // capsule outside the clipped brush row so edge tools can show their names.
 const toolNames={...INK_STYLES,eraser:'Ластик',oil:'Масляная кисть',line:'Линейка'};
 const inkTip=document.createElement('div');inkTip.className='sv-markup-tool-tooltip';inkTip.setAttribute('aria-hidden','true');dlg.append(inkTip);
 let tipHover=0,tipHold=0,tipHide=0,tipTarget=null,tipDown=null,tipSuppress=null,toolTapGuard=null;
 const toolButton=target=>{
  const button=target?.closest?.('button');
  return button&&!precisePanel.contains(button)&&inkPicker.contains(button)&&button.getAttribute('aria-label')?button:null;
 };
 const tipName=button=>toolNames[button.dataset.svPenStyle]||button.getAttribute('aria-label')||'';
 for(const button of inkPicker.querySelectorAll('button')){
  if(button.dataset.svPenStyle)button.setAttribute('aria-label',tipName(button));
  button.removeAttribute('title');
 }
 function hideInkTip(){
  clearTimeout(tipHide);inkTip.classList.remove('is-visible');tipTarget=null;
 }
 function placeInkTip(){
  if(!tipTarget||!dlg.open||inkPicker.hidden||tipTarget.hidden||!tipTarget.getClientRects().length){hideInkTip();return}
  const bounds=dlg.getBoundingClientRect(),button=tipTarget.getBoundingClientRect();
  const width=inkTip.offsetWidth,height=inkTip.offsetHeight;
  const left=Math.max(bounds.left+8,Math.min(bounds.right-width-8,button.left+button.width/2-width/2));
  inkTip.style.left=left+'px';inkTip.style.top=Math.max(bounds.top+8,button.top-height-9)+'px';
  inkTip.style.setProperty('--sv-tip-arrow',Math.max(9,Math.min(width-9,button.left+button.width/2-left))+'px');
 }
 function showInkTip(button,ms=0){
  if(!button||inkPicker.hidden||!dlg.open||button.hidden||!tipName(button))return;
  clearTimeout(tipHide);tipTarget=button;inkTip.textContent=tipName(button);placeInkTip();
  if(!tipTarget)return;inkTip.classList.add('is-visible');
  if(ms)tipHide=setTimeout(hideInkTip,ms);
 }
 function cancelTipHold(){clearTimeout(tipHold);tipDown=null}
 function resetInkTip(){clearTimeout(tipHover);cancelTipHold();hideInkTip();tipSuppress=null}
 inkPicker.addEventListener('pointerover',event=>{
  if(event.pointerType!=='mouse')return;
  const b=toolButton(event.target);if(!b||b.contains(event.relatedTarget))return;
  clearTimeout(tipHover);tipHover=setTimeout(()=>showInkTip(b),320);
 });
 inkPicker.addEventListener('pointerout',event=>{
  if(event.pointerType!=='mouse')return;
  const b=toolButton(event.target);if(!b||b.contains(event.relatedTarget))return;
  clearTimeout(tipHover);if(tipTarget===b)hideInkTip();
 });
 inkPicker.addEventListener('pointerdown',event=>{
  cancelTipHold();tipSuppress=null;toolTapGuard=null;
  if(event.pointerType==='mouse')return;
  const b=toolButton(event.target);if(!b)return;
  tipDown={b,id:event.pointerId,x:event.clientX,y:event.clientY};
  tipHold=setTimeout(()=>{if(!tipDown)return;tipSuppress={b,until:Date.now()+1500};showInkTip(b,1800)},480);
 });
 dlg.addEventListener('pointermove',event=>{
  if(tipDown&&tipDown.id===event.pointerId&&Math.hypot(event.clientX-tipDown.x,event.clientY-tipDown.y)>9)cancelTipHold();
 });
 for(const type of ['pointerup','pointercancel'])dlg.addEventListener(type,event=>{
  if(tipDown?.id===event.pointerId){
   const b=tipDown.b,held=tipSuppress?.b===b,stationary=Math.hypot(event.clientX-tipDown.x,event.clientY-tipDown.y)<=9;
   if(type==='pointerup'&&held)tipSuppress.until=Date.now()+700;
   cancelTipHold();
   // Android may omit the compatibility click immediately after a captured
   // ink stroke. Handle a stationary finger/stylus tap once, not a scroll or hold.
   if(type==='pointerup'&&!held&&stationary&&b.dataset.svPenStyle&&!b.disabled){
    event.preventDefault();toolTapGuard={b,until:Date.now()+500};b.click();
   }
  }
 },true);
 inkPicker.addEventListener('contextmenu',event=>{if(toolButton(event.target)&&(tipDown||tipSuppress))event.preventDefault()});
 inkPicker.addEventListener('focusin',event=>{const b=toolButton(event.target);if(b?.matches(':focus-visible'))showInkTip(b)});
 inkPicker.addEventListener('focusout',event=>{if(toolButton(event.target)===tipTarget)hideInkTip()});
 dlg.addEventListener('click',event=>{
  const b=toolButton(event.target);if(!b||inkPicker.hidden||precisePanel.contains(b))return;
  if(event.isTrusted&&toolTapGuard?.b===b&&Date.now()<toolTapGuard.until){event.preventDefault();event.stopImmediatePropagation();return}
  if(tipSuppress?.b===b&&Date.now()<tipSuppress.until){tipSuppress=null;event.preventDefault();event.stopImmediatePropagation();return}
  if(b.dataset.svPenStyle&&b.getAttribute('aria-pressed')==='true'){resetInkTip();return;}
  requestAnimationFrame(()=>showInkTip(b,1100));
 },true);
 brushRow.addEventListener('scroll',resetInkTip,{passive:true});
 inkPicker.addEventListener('scroll',resetInkTip,{passive:true});
 window.addEventListener('resize',()=>{if(tipTarget)placeInkTip()},{passive:true});
 dlg.addEventListener('pointerdown',event=>{if(!inkPicker.contains(event.target))resetInkTip()});
 dlg.addEventListener('close',resetInkTip);
 const syncTray=()=>{
  const visible=dlg.open&&mode!=='text';
  inkPicker.hidden=!visible;styleSection.hidden=!visible;force(inkPicker,{display:visible?'flex':'none','flex-direction':'column',gap:'0'});
  if(originalDock){if(visible)force(originalDock,{display:'none'});else if(originalDockDisplay)originalDock.style.setProperty('display',originalDockDisplay,originalDockPriority);else originalDock.style.removeProperty('display');}
  if(!visible){syncConfig(false);resetInkTip();}
  syncGuideControls();renderGuide();
 };
 const syncTrayMenus=()=>{
  if(mode==='text')return;
  const offset=Math.ceil(inkPicker.getBoundingClientRect().height+8),bottom=offset+'px';
  for(const menu of [paperPanel,voiceMenu])force(menu,{bottom,'z-index':'105'});
  force(paperPanel,{top:'auto','max-height':'calc(100% - '+(offset+12)+'px)','overflow-y':'auto'});
 };

 // Personal handwriting is a writing preset/training feature, not a fourth
 // "Create" tile. Move its existing wired button from the Notebook landing
 // into the handwritten pen selector (no new handler or duplicate control).
 const handwritingButton=document.getElementById('notePaperMyHandwriting');
 const handwritingRow=handwritingButton?.closest('.sv-note-personal-ink-row');
 if(handwritingButton){
  handwritingRow?.remove();
  const handwritingSection=document.createElement('div');
  handwritingSection.className='sv-ink-personalization';
  const heading=document.createElement('strong');
  heading.textContent='Личный почерк · бета';
  handwritingButton.classList.add('sv-smart-ink-handwriting-link');
  handwritingButton.title='Запомнить образцы своих букв';
  force(handwritingButton,{background:'var(--sv-draw-card)',color:'var(--sv-draw-text)',border:'1px solid var(--sv-draw-edge)','box-shadow':'inset 0 1px 0 var(--sv-draw-highlight)','border-radius':'13px'});
  handwritingSection.append(heading,handwritingButton);
  configSection.append(handwritingSection);
 }
 // The hidden compatibility toolbar opens the same in-app colour panel.
 const inkColorControl=inkColorBtn;
 const closeInkPicker=()=>{syncConfig(false);inkColorBtn.setAttribute('aria-expanded','false');};
 // The training dialog is modal; do not leave its parent pen menu expanded.
 handwritingButton?.addEventListener('click',closeInkPicker);
 const syncInkPicker=()=>{
  inkColorBtn.style.setProperty('--sv-ink-color',penColor);
  colorRing.style.setProperty('--note-markup-ink',penColor);
  inkPicker.querySelectorAll('[data-sv-pen-style]').forEach(button=>{
   const kind=button.dataset.svPenStyle;
   button.hidden=false;
   force(button,{display:'flex','align-items':'flex-end','justify-content':'center',flex:'1 1 28px',width:'auto','min-width':'26px','max-width':'54px',height:'clamp(65px,18vw,112px)','min-height':'clamp(65px,18vw,112px)','max-height':'112px',margin:'0',padding:'0',border:'0','border-radius':'0',background:'transparent','box-shadow':'none',overflow:'hidden',transform:'none'});
   button.setAttribute('aria-pressed',String(mode==='eraser'?kind==='eraser':kind===inkStyle));
   const key=penColor+':'+(inkOpacities[kind]??1);
   if(button.dataset.artKey!==key){button.innerHTML=noteInstrument(kind,penColor);button.dataset.artKey=key}
   const selected=mode==='eraser'?kind==='eraser':kind===inkStyle;
   force(button,{background:'transparent','background-image':'none','border':'0','box-shadow':'none','border-radius':'0'});
   const glyph=button.querySelector('svg');if(glyph)force(glyph,{display:'block',position:'static',width:'100%','max-width':'48px',height:'100%','min-height':'0','max-height':'112px',margin:'0',padding:'0',transform:selected?'translateY(0)':'translateY(10px)',fill:'initial',stroke:'none','pointer-events':'none'});
  });
  widthRange.value=String(mode==='eraser'?eraserWidth:penWidth);
  opacityRange.closest('label').hidden=mode==='eraser';
  inkPicker.querySelector('.sv-note-markup-colors').hidden=mode==='eraser';
  if(handwritingButton?.parentElement)force(handwritingButton.parentElement,{display:!configSection.hidden&&mode!=='eraser'?'block':'none'});
  opacityRange.value=String(Math.round((inkOpacities[inkStyle]??1)*100));
  inkPicker.querySelector('[data-note-width-value]').textContent=widthRange.value;
  inkPicker.querySelector('[data-note-opacity-value]').textContent=opacityRange.value+'%';
  for(const range of [widthRange,opacityRange])range.style.setProperty('--note-range-progress',(100*(Number(range.value)-Number(range.min))/(Number(range.max)-Number(range.min)))+'%');
  inkPicker.querySelectorAll('[data-note-markup-color]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.noteMarkupColor===penColor)));
  if(!precisePanel.hidden)syncPrecise();
 };
 const syncPaper=()=>{
  dlg.dataset.svPaperStyle=paperStyle;
  paperPanel.querySelectorAll('[data-sv-paper-choice]').forEach(button=>{
   button.setAttribute('aria-pressed',String(button.dataset.svPaperChoice===paperStyle));
  });
 };
 // Animate only this one panel; switching mode or opening another menu still
 // dismisses it synchronously so there is no stale overlay.
 let paperMotion=null,paperClosing=false;
 const cancelPaperMotion=()=>{const pending=paperMotion;paperMotion=null;pending?.cancel();};
 function settlePaper(opening){
  paperPanel.hidden=!opening;paperClosing=false;delete paperPanel.dataset.closing;
 }
 function animatePaper(opening){
  cancelPaperMotion();
  if(!paperPanel.animate||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){settlePaper(opening);return}
  const low={opacity:0,translate:'0 12px'},high={opacity:1,translate:'0 0px'};
  try{
   const motion=paperPanel.animate(opening?[low,high]:[high,low],{duration:opening?190:155,easing:'cubic-bezier(.22,.74,.28,1)',fill:'both'});
   paperMotion=motion;
   motion.finished.then(()=>{
    if(paperMotion!==motion)return;
    paperMotion=null;settlePaper(opening);motion.cancel();
   }).catch(()=>{});
  }catch{settlePaper(opening)}
 }
 const closePaper=(smooth=false)=>{
  paperTrigger.setAttribute('aria-expanded','false');
  inkPaperBtn.setAttribute('aria-expanded','false');
  if(smooth&&!paperPanel.hidden&&dlg.open){
   if(paperClosing)return;
   paperClosing=true;paperPanel.dataset.closing='true';animatePaper(false);
  }else{cancelPaperMotion();settlePaper(false);}
 };
 const paperGrip=paperPanel.querySelector('[data-sv-paper-close]');
 paperGrip.addEventListener('click',()=>closePaper(true));
 let paperDrag=null;
 paperGrip.addEventListener('pointerdown',event=>{
  if(event.button!==0||paperClosing)return;
  paperDrag={id:event.pointerId,x:event.clientX,y:event.clientY};
  try{paperGrip.setPointerCapture(event.pointerId)}catch{}
 });
 paperGrip.addEventListener('pointerup',event=>{
  if(paperDrag?.id!==event.pointerId)return;
  const dx=event.clientX-paperDrag.x,dy=event.clientY-paperDrag.y;paperDrag=null;
  if(dy>=28&&dy>Math.abs(dx)){event.preventDefault();closePaper(true);}
 });
 paperGrip.addEventListener('pointercancel',()=>{paperDrag=null});
 paperGrip.addEventListener('lostpointercapture',()=>{paperDrag=null});
 const closeVoiceMenu=()=>{
  voiceMenu.hidden=true;
  voiceBtn.setAttribute('aria-expanded','false');
 };
 const toggleVoiceMenu=()=>{
  const opening=voiceMenu.hidden;
  closePaper();closeInkPicker();if(!sayviPanel.hidden)closeSayvi();
  voiceMenu.hidden=!opening;syncTrayMenus();
  voiceBtn.setAttribute('aria-expanded',String(opening));
 };
 const togglePaper=()=>{
  if(!sayviPanel.hidden)closeSayvi();
  closeVoiceMenu();closeInkPicker();
  const opening=paperPanel.hidden||paperClosing;
  if(!opening){closePaper(true);return}
  cancelPaperMotion();settlePaper(true);syncTrayMenus();
  paperTrigger.setAttribute('aria-expanded','true');
  inkPaperBtn.setAttribute('aria-expanded','true');
  animatePaper(true);
 };
 const toggleInkPicker=kind=>{closePaper();closeVoiceMenu();if(!sayviPanel.hidden)closeSayvi();syncConfig(configSection.hidden&&precisePanel.hidden);syncInkPicker();syncTrayMenus();};
 inkWidthBtn.addEventListener('click',()=>toggleInkPicker('width'));
 colorMenuButton.addEventListener('click',()=>{if(mode==='eraser'){mode='pen';syncButtons();syncConfig(true);syncInkPicker();syncTrayMenus();return;}toggleInkPicker('width');});
 inkPicker.querySelectorAll('[data-sv-pen-style]').forEach(button=>button.addEventListener('click',()=>{
  const next=button.dataset.svPenStyle;
   if(active)return;
   const alreadySelected=mode==='eraser'?next==='eraser':inkStyle===next;
   if(alreadySelected){toggleInkPicker('width');return;}
   if(next==='eraser'){mode='eraser';syncButtons();return;}
   if(!INK_STYLE_NAMES.has(next))return;
   inkWidths[inkStyle]=penWidth;
   if(next==='marker'&&penColor==='#171e29')penColor='#e3b83c';
   else if(inkStyle==='marker'&&penColor==='#e3b83c')penColor='#171e29';
   inkStyle=next;penWidth=inkWidths[next]||5;mode='pen';
  syncButtons();
  if(strokes.length)save();
 }));
 inkColorControl.addEventListener('click',()=>{if(configSection.hidden)toggleInkPicker('width');openPrecise();});
 exitInk.addEventListener('click',()=>setMode('text',true));
 widthRange.addEventListener('input',()=>{if(mode==='eraser')eraserWidth=Number(widthRange.value);else{penWidth=Number(widthRange.value);inkWidths[inkStyle]=penWidth;}syncInkPicker()});
 opacityRange.addEventListener('input',()=>{inkOpacities[inkStyle]=Number(opacityRange.value)/100;syncInkPicker()});
 for(const range of [widthRange,opacityRange])range.addEventListener('change',()=>{if(strokes.length)save()});
 inkPicker.querySelectorAll('[data-note-markup-color]').forEach(button=>button.addEventListener('click',()=>selectInkColor(button.dataset.noteMarkupColor)));
 customInk.addEventListener('click',openPrecise);
 function selectInkColor(value,persist=true){
  const next=validColor(value);if(!next)return;
  penColor=next;
  syncInkPicker();
  if(persist&&strokes.length)save();
 }

 function selectPaper(next){
  if(!PAPER_STYLES.has(next))return;
  if(next===paperStyle){closePaper(true);return}
  const editor=window.SEYVEO_NOTES_EDITOR,api=window.SEYVEO_NOTES_API;
  const id=editor?.ensureRecord?.();
  if(!id||!api){report('Не удалось сохранить стиль бумаги.');return}
  const list=api.getNotes();
  if(!list.some(note=>note.id===id)){report('Заметка не найдена.');return}
  if(!api.putNotes(list.map(note=>note.id===id?{...note,notePaperStyle:next,updatedAt:Date.now()}:note))){
   report('Не удалось сохранить стиль бумаги.');return;
  }
  noteId=id;paperStyle=next;syncPaper();resize();closePaper(true);('Стиль бумаги сохранён.');
  window.setTimeout(()=>{
   const status=document.getElementById('noteReviewStatus');
   if(dlg.open&&status?.textContent==='Стиль бумаги сохранён.')report('');
  },1700);
 }
 paperPanel.querySelectorAll('[data-sv-paper-choice]').forEach(button=>
  button.addEventListener('click',()=>selectPaper(button.dataset.svPaperChoice)));
 paperTrigger.addEventListener('click',togglePaper);
 inkPaperBtn.addEventListener('click',togglePaper);
 voiceBtn.addEventListener('click',toggleVoiceMenu);
 voiceMenu.addEventListener('click',event=>{
  const action=event.target.closest('[data-sv-voice-action]')?.dataset.svVoiceAction;
  if(!action)return;
  closeVoiceMenu();
  if(action==='record'){
   if(!window.SEYVEO_NOTE_VOICE?.start)report('Запись голоса сейчас недоступна.');
   else void window.SEYVEO_NOTE_VOICE.start();
   return;
  }
  if(action==='dictate'){
   if(mode!=='text')setMode('text');
   dlg.querySelector('[data-note-tool="voice"]')?.click();
  }
 });
 // Tap erases individual marks. A deliberate hold offers bulk cleanup with
 // confirmation; no permanent trash button clutters the handwriting palette.
 let eraserHoldTimer=0,eraserHoldTriggered=false;
 inkEraser.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;
  eraserHoldTriggered=false;clearTimeout(eraserHoldTimer);
  eraserHoldTimer=window.setTimeout(()=>{eraserHoldTriggered=true;clearHandwriting();},650);
 });
 for(const type of ['pointerup','pointercancel','pointerleave'])
  inkEraser.addEventListener(type,()=>clearTimeout(eraserHoldTimer));
 inkEraser.addEventListener('contextmenu',event=>event.preventDefault());
 inkEraser.addEventListener('click',event=>{
  if(eraserHoldTriggered){event.preventDefault();eraserHoldTriggered=false;return;}
  setMode(mode==='eraser'?'pen':'eraser');
 });
 inkUndoBtn.addEventListener('click',()=>travelHistory());
 inkRedoBtn.addEventListener('click',()=>travelHistory(true));
 document.addEventListener('pointerdown',event=>{
  if(!dlg.open||voiceMenu.hidden||voiceMenu.contains(event.target)||voiceBtn.contains(event.target))return;
  closeVoiceMenu();
 },true);
 document.addEventListener('pointerdown',event=>{
  if(!dlg.open||paperPanel.hidden||paperPanel.contains(event.target)||paperTrigger?.contains(event.target)||inkTools.contains(event.target)||inkPaperBtn.contains(event.target))return;
  closePaper(true);
 },true);
 document.addEventListener('pointerdown',event=>{
  if(!dlg.open||(configSection.hidden&&precisePanel.hidden)||inkPicker.contains(event.target)||inkTools.contains(event.target)||draw.contains(event.target)||event.target.closest?.('#svSmartNoteInkSafeArea'))return;
  closeInkPicker();
 },true);
 dlg.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&(!paperPanel.hidden||!configSection.hidden||!precisePanel.hidden||!voiceMenu.hidden||mode!=='text')){
   event.preventDefault();event.stopImmediatePropagation();if(paperPanel.hidden&&configSection.hidden&&precisePanel.hidden&&voiceMenu.hidden)setMode('text');else{closePaper();closeInkPicker();closeVoiceMenu();}
  }
 },true);

 const W=840,STROKE_LIMIT=1000,POINT_LIMIT=1200,BYTE_LIMIT=900000;
 // The old canvas lived INSIDE the 20px-padded text form, so handwriting
 // stopped at an invisible four-sided rectangle. Mount one canvas directly
 // on the full-screen page; header and dock remain higher stacking layers.
 const ink=document.createElement('canvas');ink.id='svSmartNoteInkCanvas';
 ink.className='sv-smart-ink-canvas';ink.setAttribute('aria-label','Рукопись на всей странице');
 ink.hidden=true;dlg.append(ink);
 // An invisible hit region guards the heading, but reaches the physical
 // left, right and bottom edges. The dock's real buttons intercept their taps.
 const inkSafeArea=document.createElement('div');inkSafeArea.id='svSmartNoteInkSafeArea';
 inkSafeArea.className='sv-smart-ink-safe-area';inkSafeArea.hidden=true;
 inkSafeArea.setAttribute('aria-hidden','true');dlg.append(inkSafeArea);
 const ctx=ink.getContext('2d');if(!ctx)return;
 let strokes=[],redo=[],mode='text',active=null,pointerId=null,noteId='';
 const syncInkHistory=()=>{
  // One source of truth for undo/redo, including Sayvi smoothing proposals.
  inkUndoBtn.disabled=!strokes.length&&!smoothUndo;
  inkRedoBtn.disabled=!redo.length&&!smoothRedo;
 };
 // A single note owns an expandable vertical sheet. Stored Y coordinates
 // are document coordinates, while this canvas is only its visible window.
 let inkScrollY=0,inkPageHeight=0;
 let legacyPaperPending=null;
 let legacyRuleOrigin=null;
 const touchPointers=new Map();let multiTouchPan=false,panLastY=0;
 let smoothUndo=null,smoothRedo=null;
 let inkToolsRevealTimer=0;
 const resetInkToolsVisibility=()=>{
  clearTimeout(inkToolsRevealTimer);
  dlg.classList.remove('sv-ink-stroking');inkTools.removeAttribute('aria-hidden');
 };
 const revealInkToolsSoon=()=>{
  clearTimeout(inkToolsRevealTimer);
  inkToolsRevealTimer=window.setTimeout(()=>{
   dlg.classList.remove('sv-ink-stroking');inkTools.removeAttribute('aria-hidden');
  },800);
 };
 const getTarget=()=>rich&&!rich.hidden?rich:textarea;
 const mixedNote=()=>Boolean(textarea.value.trim());
 function syncMixed(){const mixed=mixedNote();dlg.dataset.nbMixed=String(mixed);ink.hidden=mode==='text'&&(!mixed||!strokes.length);return mixed;}
 const report=text=>{const el=document.getElementById('noteReviewStatus');if(el){el.textContent=text;el.hidden=!text}};
 const buttons=[textBtn,draw,eraserBtn];
 function syncButtons(){
  const heading=document.getElementById('noteReviewTitle');
  if(heading)heading.textContent=dlg.hasAttribute('data-scan-document')?'Сканирование':mode==='text'?'Заметка':mixedNote()?'Разметка':'Рисование';
  if(modeLabel)modeLabel.textContent=mode==='text'?'Печатный текст':'Рукописный ввод';
  textBtn.setAttribute('aria-pressed',String(mode==='text'));
  draw.setAttribute('aria-pressed',String(mode!=='text'));
  eraserBtn.setAttribute('aria-pressed',String(mode==='eraser'));
  inkEraser.setAttribute('aria-pressed',String(mode==='eraser'));
  const chosen=INK_COLORS.find(([value])=>value===penColor);
  inkColorControl.setAttribute('aria-label','Цвет пера: '+(chosen?.[1]||'Свой цвет'));
  inkWidthBtn.setAttribute('aria-label',INK_STYLES[inkStyle]+' · выбор инструмента и толщины');
  const icons={
   pen:'<path d="M4 18c3-3 5-8 7-7 2 0 .4 5 5 3"/><path d="m16 7 3-3 2 2-3 3-3 1z"/>',
   marker:'<path d="m5 17 10-12 4 3-10 12H5v-3Z"/><path d="m12 8 4 4"/>',
   calligraphy:'<path d="M4 20c4-2 6-6 10-10l6-7 2 2-6 7C12 16 9 19 4 20Z"/><path d="m14 10 4 3"/>'
  };
  inkWidthBtn.innerHTML=icon(icons[inkStyle]||icons.pen);
  syncInkPicker();
 }
 function geometry(){
  const rect=dlg.getBoundingClientRect();
  if(!rect.width||!rect.height)return null;
  return {rect,width:rect.width,height:rect.height};
 }
 function syncPaperOffset(){
  const g=geometry();if(!g)return;
  const textScroll=mode==='text'||mixedNote()?(getTarget().scrollTop||0):0;
  const isLegacyRule=mode!=='text'&&paperStyle==='lined'&&Number.isFinite(legacyRuleOrigin);
  const scale=g.width/W;
  const pitch=isLegacyRule?66*scale:24;
  const phase=isLegacyRule?legacyRuleOrigin*scale-(parseFloat(getComputedStyle(paperSheet).top)||0):0;
  paperSheet.style.setProperty('--sv-note-rule-pitch',pitch+'px');
  paperSheet.style.setProperty('--sv-note-paper-scroll',(phase-textScroll-inkScrollY*scale)+'px');
 }
 // Version 1 ink used text-field coordinates, including its title offset and
 // side padding. Convert saved strokes ONCE in memory before saving version 2,
 // keeping existing notes in the same visual place after the rebuild.
 function migrateLegacyInk(list){
  const page=dlg.getBoundingClientRect(),field=getTarget().getBoundingClientRect();
  if(!page.width||!field.width)return list;
  const ratio=field.width/page.width;
  const offsetX=(field.left-page.left)*W/page.width;
  const offsetY=(field.top-page.top)*W/page.width;
  return list.map(stroke=>({
   ...stroke,width:stroke.width*ratio,
   points:stroke.points.map(p=>[
    Math.round((p[0]*ratio+offsetX)*10)/10,
    Math.round((p[1]*ratio+offsetY)*10)/10,...p.slice(2)
   ])
  }));
 }
 function resize(){
  if(!dlg.open)return;
  const g=geometry();if(!g)return;
  const viewportHeight=g.height*W/g.width;
  inkPageHeight=Math.max(inkPageHeight,viewportHeight);
  inkScrollY=Math.max(0,Math.min(inkScrollY,inkPageHeight-viewportHeight));
  ink.style.left='0px';ink.style.top='0px';
  ink.style.width=g.width+'px';ink.style.height=g.height+'px';
  const field=getTarget().getBoundingClientRect();
  const mixed=syncMixed();
  // Ink extends to the device's safe top edge. The two isolated navigation
  // controls remain above the hit surface; the clear space between them draws.
  if(mixed){
   const top=Math.max(0,field.top-g.rect.top);
   paperSheet.style.top=top+'px';
   inkSafeArea.style.top=top+'px';
   inkSafeArea.style.setProperty('bottom',Math.max(0,g.rect.bottom-field.bottom)+'px','important');
  }else if(mode==='text'){
   inkSafeArea.style.removeProperty('bottom');
   paperSheet.style.top=Math.max(0,Math.ceil(field.top-g.rect.top+30))+'px';
   inkSafeArea.style.top=Math.max(0,Math.ceil(field.top-g.rect.top+32))+'px';
  }else{
   inkSafeArea.style.removeProperty('bottom');
   paperSheet.style.top='env(safe-area-inset-top, 0px)';
   inkSafeArea.style.top='env(safe-area-inset-top, 0px)';
  }
  syncPaperOffset();
  paperSheet.hidden=paperStyle==='plain';
  const dpr=Math.min(2,window.devicePixelRatio||1);
  const w=Math.max(1,Math.round(g.width*dpr)),h=Math.max(1,Math.round(g.height*dpr));
  if(ink.width!==w||ink.height!==h){ink.width=w;ink.height=h;}
  render();
 }
 function drawStroke(s){
  if(!s?.points?.length)return;
  ctx.save();
  if(window.SEYVEO_PAINT_BRUSHES?.stroke?.(ctx,s)){ctx.restore();return;}
  ctx.globalCompositeOperation=s.tool==='eraser'?'destination-out':'source-over';ctx.globalAlpha=s.tool==='eraser'?1:(s.opacity??1);
  ctx.lineWidth=s.width||5;ctx.lineCap='round';ctx.lineJoin='round';
  ctx.strokeStyle=ctx.fillStyle=validColor(s.color)||'#171e29';
  ctx.beginPath();const pts=s.points;
  ctx.moveTo(pts[0][0],pts[0][1]);
  if(pts.length===1){ctx.arc(pts[0][0],pts[0][1],ctx.lineWidth/2,0,Math.PI*2);ctx.fill();}
  else {for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);ctx.stroke();}
  ctx.restore();
 }
 function render(){
  const width=ink.width,height=ink.height;
  if(!width||!height)return;
  const g=geometry();if(!g)return;
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,width,height);
  const mixed=mixedNote(),field=getTarget(),box=field.getBoundingClientRect();
  const safe=mixed?box:inkSafeArea.getBoundingClientRect();
  ctx.save();ctx.beginPath();
  ctx.rect((safe.left-g.rect.left)*width/g.width,(safe.top-g.rect.top)*width/g.width,
   safe.width*width/g.width,safe.height*width/g.width);
  ctx.clip();
  const scale=width/W,pixelScale=width/g.width;
  const drawAt=stroke=>{
   // New mixed strokes are anchored to the text field; the original
   // full-sheet points retain their old absolute coordinate system.
   const offset=stroke.textAnchor?(box.top-g.rect.top-field.scrollTop)*pixelScale:-((mixed?field.scrollTop*W/g.width:inkScrollY)*scale);
   ctx.setTransform(scale,0,0,scale,0,offset);
   drawStroke(stroke);
  };
  strokes.forEach(drawAt);if(active)drawAt(active);
  ctx.restore();ctx.setTransform(1,0,0,1,0,0);
  syncInkHistory();renderGuide();
 }
 function point(event){
  const g=geometry();if(!g)return [0,0,50];
  const k=W/g.width;
  return [Math.round(Math.max(0,Math.min(W,(event.clientX-g.rect.left)*k))*10)/10,
   Math.round(Math.max(0,mixedNote()?(event.clientY-getTarget().getBoundingClientRect().top+getTarget().scrollTop)*k:(event.clientY-g.rect.top)*k+inkScrollY)*10)/10,
   Math.round(Math.min(100,Math.max(1,(event.pressure||.5)*100)))];
 }
 function scrollInk(deltaPixels){
  const g=geometry();if(!g||mode==='text'||!Number.isFinite(deltaPixels))return;
  if(mixedNote()){const field=getTarget();field.scrollTop+=deltaPixels;syncPaperOffset();render();return;}
  const viewportHeight=g.height*W/g.width;
  const desired=Math.max(0,inkScrollY+deltaPixels*W/g.width);
  // Add another half-screen of paper on demand, without a fixed page count.
  if(deltaPixels>0&&desired+viewportHeight>inkPageHeight){
   inkPageHeight=Math.ceil((desired+viewportHeight+viewportHeight*.25)/(viewportHeight*.5))*(viewportHeight*.5);
  }
  const next=Math.min(desired,Math.max(0,inkPageHeight-viewportHeight));
  if(next===inkScrollY)return;
  inkScrollY=next;syncPaperOffset();render();
 }
 function save(){
  const api=window.SEYVEO_NOTES_API,editor=window.SEYVEO_NOTES_EDITOR;
  const id=editor?.ensureRecord?.();if(!id||!api)return false;
  const list=api.getNotes(),old=list.find(n=>n.id===id);if(!old)return false;
  const inlineInk={version:2,width:W,pageHeight:Math.ceil(inkPageHeight),...(Number.isFinite(legacyRuleOrigin)?{ruleOrigin:legacyRuleOrigin}:{}),strokes:strokes.map(s=>({
   tool:s.tool,width:s.width,color:validColor(s.color)||'#171e29',
   ...(Number.isFinite(s.opacity)?{opacity:s.opacity}:{}),
   ...(s.pressureSensitive===true?{pressureSensitive:true}:{}),
   ...(s.textAnchor===true?{textAnchor:true}:{}),
   points:s.points.map(p=>p.slice())}))};
  if(JSON.stringify(inlineInk).length>BYTE_LIMIT){report('Слишком много рукописного текста на этом листе.');return false}
  const next=list.map(n=>{
   if(n.id!==id)return n;
   const result={...n,inlineInk,inkPenColor:penColor,inkPenWidth:penWidth,
    inkPenStyle:inkStyle,inkEraserWidth:eraserWidth,inkPenWidths:{...inkWidths},inkPenOpacities:{...inkOpacities},notePaperStyle:paperStyle,inkGuide:drawingGuide,updatedAt:Date.now()};
   if(legacyPaperPending&&n.paper){
    result.legacyPaper=n.paper;delete result.paper;
   }
   return result;
  });
  if(!api.putNotes(next)){report('Не удалось сохранить рукопись.');return false}
  legacyPaperPending=null;noteId=id;return true;
 }
 function finish(event){
  if(pointerId===null||!active||event&&event.pointerId!==pointerId)return;
  const appended=strokes.length<STROKE_LIMIT&&active.points.length>0;
  if(appended){strokes.push(active);redo=[];smoothUndo=null;smoothRedo=null;}
  pointerId=null;active=null;render();
  if(appended&&!save()){strokes.pop();render();} // Never show a stroke that could not be saved.
  revealInkToolsSoon();
 }
 function travelHistory(isRedo=false){
  if(active)return;
  if(!isRedo&&smoothUndo){const current=strokes;strokes=smoothUndo;smoothRedo=current;smoothUndo=null;render();save();return}
  if(isRedo&&smoothRedo){const current=strokes;strokes=smoothRedo;smoothUndo=current;smoothRedo=null;render();save();return}
  if(isRedo){if(!redo.length)return;strokes.push(redo.pop());}
  else {if(!strokes.length)return;redo.push(strokes.pop());}
  render();save();
 }
 function clearHandwriting(){
  if(!strokes.length){report('Рукопись уже чистая.');return;}
  if(!window.confirm('Удалить все нарисованные штрихи на этом листе? Печатный текст и вложения останутся.'))return;
  const previous=strokes;
  strokes=[];redo=[];render();
  if(!save()){strokes=previous;render();report('Не удалось очистить рукопись.');return;}
  smoothUndo=previous;smoothRedo=null;
  report('Рукопись очищена. Стрелка отмены вернёт штрихи.');
 }
 const averageTouchY=()=>[...touchPointers.values()].reduce((sum,y)=>sum+y,0)/Math.max(1,touchPointers.size);
 inkSafeArea.addEventListener('pointerdown',event=>{
  if(mode==='text'||event.button>0)return;
  if(!configSection.hidden||!precisePanel.hidden)closeInkPicker();
  if(event.pointerType==='touch'){
   touchPointers.set(event.pointerId,event.clientY);
   if(touchPointers.size>=2){
    // The second finger changes a tentative ink stroke into a paper pan.
    multiTouchPan=true;panLastY=averageTouchY();active=null;pointerId=null;
    resetInkToolsVisibility();
    try{inkSafeArea.setPointerCapture(event.pointerId)}catch{}
    event.preventDefault();render();return;
   }
   if(multiTouchPan)return;
  }
  if(pointerId!==null||event.isPrimary===false)return;
  if(strokes.length>=STROKE_LIMIT){report('Лимит рукописи в этой заметке. Сохраните её и создайте следующую.');return}
  event.preventDefault();pointerId=event.pointerId;
  closePaper();closeInkPicker();closeVoiceMenu();if(!sayviPanel.hidden)closeSayvi();
  clearTimeout(inkToolsRevealTimer);
  dlg.classList.add('sv-ink-stroking');inkTools.setAttribute('aria-hidden','true');
  active={tool:mode==='eraser'?'eraser':inkStyle,
   width:mode==='eraser'?eraserWidth:penWidth,color:penColor,
   ...(mixedNote()?{textAnchor:true}:{}),
   ...(mode!=='eraser'?{opacity:inkOpacities[inkStyle]??1,pressureSensitive:event.pointerType==='pen'}:{}),
   points:[point(event)]};
  try{inkSafeArea.setPointerCapture(event.pointerId)}catch{}
  render();
 });
 inkSafeArea.addEventListener('pointermove',event=>{
  if(event.pointerType==='touch'&&touchPointers.has(event.pointerId)){
   touchPointers.set(event.pointerId,event.clientY);
   if(multiTouchPan){
    event.preventDefault();
    if(touchPointers.size>=2){const current=averageTouchY();scrollInk(panLastY-current);panLastY=current;}
    return;
   }
  }
  if(!active||event.pointerId!==pointerId)return;
  event.preventDefault();
  const safe=inkSafeArea.getBoundingClientRect();
  if(event.clientX<safe.left||event.clientX>safe.right||event.clientY<safe.top||event.clientY>safe.bottom){finish(event);return;}
  const p=point(event),last=active.points.at(-1);
  if(active.tool==='line'){active.points=[active.points[0],p];render();return;}
  if(Math.hypot(p[0]-last[0],p[1]-last[1])>=1&&active.points.length<POINT_LIMIT){active.points.push(p);render();}
 });
 function endInkPointer(event){
  if(event.pointerType==='touch'){
   touchPointers.delete(event.pointerId);
   if(multiTouchPan){
    if(touchPointers.size<2)panLastY=averageTouchY();
    if(!touchPointers.size)multiTouchPan=false;
    return;
   }
  }
  if(event.type==='pointerup'&&active?.tool==='line'&&event.pointerId===pointerId){active.points=[active.points[0],point(event)];}
  finish(event);
 }
 inkSafeArea.addEventListener('pointerup',endInkPointer);
 inkSafeArea.addEventListener('pointercancel',endInkPointer);
 inkSafeArea.addEventListener('lostpointercapture',endInkPointer);
 inkSafeArea.addEventListener('wheel',event=>{
  if(mode==='text')return;
  event.preventDefault();scrollInk(event.deltaY);
 },{passive:false});
 function setMode(next,focus=false){
  if(!['text','pen','eraser'].includes(next))return;
  resetInkToolsVisibility();
  touchPointers.clear();multiTouchPan=false;pointerId=null;active=null;
  if(next!=='text'&&!sayviPanel.hidden)closeSayvi();
  mode=next;dlg.classList.toggle('sv-smart-inking',next!=='text');
  if(next!=='text')window.SEYVEO_NOTE_TEXT_ACTIONS?.close?.();
  inkTools.hidden=true;
  closePaper();closeInkPicker();closeVoiceMenu();
  syncMixed();inkSafeArea.hidden=next==='text';
  if(next!=='text'&&dlg.contains(document.activeElement))document.activeElement?.blur?.();
  syncButtons();syncTray();resize();
  if(next==='text'){for(const menu of [paperPanel,voiceMenu]){menu.style.removeProperty('bottom');menu.style.removeProperty('z-index');}for(const key of ['top','max-height','overflow-y'])paperPanel.style.removeProperty(key);}else syncTrayMenus();
  if(focus&&next==='text')getTarget().focus({preventScroll:true});
 }
 // A focused editor is always typing, even if the user had previously
 // selected the pen. Prevent the keyboard and ink rail from being active
 // simultaneously after tapping the title or text body on iOS.
 dlg.addEventListener('focusin',event=>{
  if(mode!=='text'&&event.target.matches?.('#svNoteTitle,#noteReviewText,#svNoteRichEditor'))setMode('text');
 });
 function load(id){
  resetInkToolsVisibility();
  closeSayvi();closePaper();closeInkPicker();closeVoiceMenu();sayviStatus.textContent='';clearSayviPreview();
  window.SEYVEO_NOTE_TEXT_ACTIONS?.close?.();
  pointerId=null;active=null;mode='text';dlg.classList.remove('sv-smart-inking');noteId=id||'';redo=[];smoothUndo=null;smoothRedo=null;
  touchPointers.clear();multiTouchPan=false;inkScrollY=0;inkPageHeight=0;
  paperSheet.hidden=true;
  const savedNote=id?window.SEYVEO_NOTES_API?.getNotes()?.find(n=>n.id===id):null;
  const note=savedNote?(window.SEYVEO_NOTEBOOK_SCREEN?.alignExample?.(savedNote)||savedNote):null;
  drawingGuide=guides?.normalize(note?.inkGuide)||null;
  legacyPaperPending=note?.noteKind==='handwriting'&&note.paper&&!note.inlineInk?note.paper:null;
  legacyRuleOrigin=Number.isFinite(note?.inlineInk?.ruleOrigin)?note.inlineInk.ruleOrigin:null;
  paperStyle=normalizePaper(note?.notePaperStyle||(legacyPaperPending?.pattern==='lines'?'lined':legacyPaperPending?.pattern==='grid'?'grid':'plain'));syncPaper();
  penColor=validColor(note?.inkPenColor)||'#171e29';
  eraserWidth=INK_WIDTHS.includes(Number(note?.inkEraserWidth))?Number(note.inkEraserWidth):35;
  inkStyle=INK_STYLE_NAMES.has(note?.inkPenStyle)?note.inkPenStyle:'pen';
  inkWidths={...baseWidths};inkOpacities={...baseOpacities};
  for(const tool of INK_STYLE_NAMES){const v=Number(note?.inkPenOpacities?.[tool]);if(Number.isFinite(v)&&v>=.1&&v<=1)inkOpacities[tool]=v;}
  if(note?.inkPenWidths&&typeof note.inkPenWidths==='object')
   for(const tool of INK_STYLE_NAMES){
    const savedWidth=Number(note.inkPenWidths[tool]);
    if(INK_WIDTHS.includes(savedWidth))inkWidths[tool]=savedWidth;
   }
  penWidth=INK_WIDTHS.includes(Number(note?.inkPenWidth))?Number(note.inkPenWidth):inkWidths[inkStyle];
  inkWidths[inkStyle]=penWidth;
  const sourceInk=note?.inlineInk?.strokes||legacyPaperPending?.strokes;
  strokes=Array.isArray(sourceInk)?sourceInk.slice(0,STROKE_LIMIT)
   .map(s=>({tool:s.tool==='eraser'?'eraser':INK_STYLE_NAMES.has(s.tool)?s.tool:'pen',
    width:Number.isFinite(Number(s.width))?Math.max(1,Math.min(70,Number(s.width))):5,
    color:validColor(s.color)||'#171e29',
    ...(Number.isFinite(Number(s.opacity))?{opacity:Math.max(.1,Math.min(1,Number(s.opacity)))}:{}),
    ...(s.pressureSensitive===true?{pressureSensitive:true}:{}),
    ...(s.textAnchor===true?{textAnchor:true}:{}),
    points:Array.isArray(s.points)?s.points.slice(0,POINT_LIMIT).map(p=>p.slice(0,3)):[]})):[];
  if(legacyPaperPending&&strokes.length){
   // Legacy paper coordinates start at the sheet edge; notebook ink starts
   // beneath its title. Translate the complete stroke set without scaling.
   const g=geometry(),field=getTarget().getBoundingClientRect();
   const offset=g?Math.max(0,(field.top-g.rect.top+40)*W/g.width):240;
   strokes=strokes.map(s=>({...s,points:s.points.map(p=>[p[0],p[1]+offset,...p.slice(2)])}));
   if(legacyPaperPending.pattern==='lines')legacyRuleOrigin=offset;
  }else if(strokes.length&&Number(note?.inlineInk?.version||1)<2)strokes=migrateLegacyInk(strokes);
  const lastPointY=strokes.reduce((max,stroke)=>Math.max(max,...stroke.points.map(point=>Number(point[1])||0)),0);
  inkPageHeight=Math.max(0,Number(note?.inlineInk?.pageHeight)||0,Number(legacyPaperPending?.height)||0,lastPointY+100,drawingGuide?drawingGuide.frame.y+drawingGuide.frame.height:0);
  syncMixed();inkSafeArea.hidden=true;inkTools.hidden=true;dlg.classList.remove('sv-smart-inking');syncButtons();syncTray();
  requestAnimationFrame(resize);
 }
 dlg.addEventListener('seyveo:smart-note-open',event=>load(event.detail?.id||null));
 dlg.addEventListener('close',()=>{resetInkToolsVisibility();closeSayvi();closePaper();closeInkPicker();closeVoiceMenu();mode='text';ink.hidden=true;inkSafeArea.hidden=true;inkTools.hidden=true;pointerId=null;active=null;touchPointers.clear();multiTouchPan=false;dlg.classList.remove('sv-smart-inking');syncTray();});
 dlg.addEventListener('input',()=>{if(dlg.open){syncMixed();requestAnimationFrame(resize);}});
 dlg.addEventListener('scroll',()=>{
  syncPaperOffset();
  render();
 },true);
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;
 observer?.observe(dlg);observer?.observe(form);observer?.observe(textarea);if(rich)observer?.observe(rich);
 window.visualViewport?.addEventListener('resize',resize);
 window.addEventListener('resize',resize);
 // Capture ahead of the legacy drawing launcher: a pen now writes directly
 // on this very note, rather than navigating to the separate art tablet.
 dlg.addEventListener('click',event=>{
  const btn=event.target.closest?.('[data-note-tool="draw"]');if(!btn)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(dlg.hasAttribute('data-scan-document')){window.SEYVEO_NOTES_EDITOR?.openDrawing();return;}
  if(mode==='text')setMode('pen');else syncTray();
 },true);
 textBtn.addEventListener('click',()=>{
  if(mode!=='text'){setMode('text',true);return}
  closePaper();closeInkPicker();closeVoiceMenu();
  window.SEYVEO_NOTE_TEXT_ACTIONS?.close?.();
  if(window.SEYVEO_NOTE_RICH?.showInspector?.())return;
  if(formatButton){formatButton.click();return;}
  const editing=rich&&!rich.hidden?rich:textarea;
  editing?.focus({preventScroll:true});
 });
 eraserBtn.addEventListener('click',()=>setMode('eraser'));
 sayviBtn.addEventListener('click',()=>{
  closePaper();closeInkPicker();closeVoiceMenu();
  if(!sayviPanel.hidden){closeSayvi();return}
  sayviPanel.hidden=false;sayviBtn.setAttribute('aria-expanded','true');
  clearSayviPreview();sayviStatus.textContent='Выбери, что Сэйви должна сделать с этой заметкой.';
 });
 sayviPanel.querySelector('[data-sv-sayvi-close]').addEventListener('click',closeSayvi);
 const noteBody=()=>String(getTarget()===textarea?textarea.value:getTarget().innerText||'').trim();
 const previewText=(value,kind,source,warning)=>{
  sayviProposal={kind,source};sayviPreview.value=value;sayviPreview.hidden=false;
  sayviInkPreview.hidden=true;sayviApply.hidden=false;
  sayviApply.textContent=kind==='recognize'?'Добавить текст':'Применить к тексту';
  sayviStatus.textContent=warning||'Проверь предложенный текст. Исходная заметка пока не изменена.';
 };
 const smoothPoints=points=>{
  if(points.length<5)return points.map(p=>p.slice());
  const next=points.map(p=>p.slice());
  for(let i=2;i<points.length-2;i++){
   const a=points[i-1],b=points[i],c=points[i+1];
   const len1=Math.hypot(b[0]-a[0],b[1]-a[1]),len2=Math.hypot(c[0]-b[0],c[1]-b[1]);
   if(len1<.3||len2<.3||Math.max(len1,len2)>40)continue;
   const strength=.42,limit=Math.min(3,Math.min(len1,len2)*.5);
   const clamp=n=>Math.max(-limit,Math.min(limit,n));
   next[i][0]=Math.round((b[0]+clamp(((a[0]+c[0])/2-b[0])*strength))*10)/10;
   next[i][1]=Math.round((b[1]+clamp(((a[1]+c[1])/2-b[1])*strength))*10)/10;
  }
  return next;
 };
 const isWritingStroke=s=>['pen','pencil','marker','calligraphy'].includes(s.tool);
 const inkBounds=list=>{
  const box={minX:Infinity,minY:Infinity,maxX:-Infinity,maxY:-Infinity};
  for(const s of list)if(isWritingStroke(s))for(const p of s.points){
   box.minX=Math.min(box.minX,p[0]);box.maxX=Math.max(box.maxX,p[0]);
   box.minY=Math.min(box.minY,p[1]);box.maxY=Math.max(box.maxY,p[1]);
  }
  return box;
 };
 function previewSmoothedInk(list){
  const canvas=sayviInkPreview,c=canvas.getContext('2d');if(!c)return;
  const {minX,minY,maxX,maxY}=inkBounds(list);
  if(!Number.isFinite(minX))return;
  const scale=Math.min((canvas.width-24)/Math.max(1,maxX-minX),(canvas.height-24)/Math.max(1,maxY-minY),3);
  c.clearRect(0,0,canvas.width,canvas.height);c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height);
  c.save();c.translate(12,12);c.scale(scale,scale);c.translate(-minX,-minY);
  for(const s of list){if(!isWritingStroke(s)||!s.points.length)continue;
   c.beginPath();c.moveTo(s.points[0][0],s.points[0][1]);
   for(const p of s.points.slice(1))c.lineTo(p[0],p[1]);
   c.strokeStyle=validColor(s.color)||'#1a2630';c.lineWidth=s.width||5;c.lineCap='round';c.lineJoin='round';c.stroke();
  }
  c.restore();
 }
 let ocrLoader=null;
 function loadOcr(){
  if(window.Tesseract?.createWorker)return Promise.resolve(window.Tesseract);
  if(ocrLoader)return ocrLoader;
  ocrLoader=new Promise((resolve,reject)=>{
   const script=document.createElement('script');
   script.src=new URL('assets/seyveo-ocr-tesseract.min.js',document.baseURI).href;script.async=true;
   script.onload=()=>window.Tesseract?.createWorker?resolve(window.Tesseract):reject(Error('Распознавание недоступно.'));
   script.onerror=()=>reject(Error('Не удалось загрузить распознавание.'));
   document.head.append(script);
  }).catch(error=>{ocrLoader=null;throw error});
  return ocrLoader;
 }
 function inkPng(){
  const pen=strokes.filter(s=>isWritingStroke(s)&&s.points.length);
  if(!pen.length)throw Error('Сначала напиши что-нибудь от руки.');
  const box=inkBounds(pen);
  const minX=Math.max(0,box.minX-32),maxX=Math.min(W,box.maxX+32);
  const minY=Math.max(0,box.minY-32),maxY=box.maxY+32;
  if(maxY<=minY||maxX<=minX)throw Error('Рукопись вне области распознавания.');
  // Rasterise only the stroke bounds, downsampled to the OCR budget. A long
  // scrollable page must never allocate a 25,000px bitmap or lose lower ink.
  const width=maxX-minX,height=maxY-minY;
  const scale=Math.min(2,2600/Math.max(width,height));
  const raw=document.createElement('canvas');
  raw.width=Math.max(1,Math.round(width*scale));
  raw.height=Math.max(1,Math.round(height*scale));
  const c=raw.getContext('2d');if(!c)throw Error('Не удалось прочитать рукопись.');
  c.setTransform(scale,0,0,scale,-minX*scale,-minY*scale);
  for(const s of strokes){if(!s.points.length)continue;
   c.save();c.globalCompositeOperation=s.tool==='eraser'?'destination-out':'source-over';
   c.strokeStyle='#111';c.fillStyle='#111';c.lineWidth=s.width||5;c.lineCap='round';c.lineJoin='round';
   c.beginPath();c.moveTo(s.points[0][0],s.points[0][1]);
   if(s.points.length===1){c.arc(s.points[0][0],s.points[0][1],c.lineWidth/2,0,Math.PI*2);c.fill();}
   else{for(const p of s.points.slice(1))c.lineTo(p[0],p[1]);c.stroke()}c.restore();
  }
  const out=document.createElement('canvas');
  out.width=raw.width;out.height=raw.height;
  const x=out.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,out.width,out.height);
  x.drawImage(raw,0,0);
  return out.toDataURL('image/png');
 }
 async function recognizeInk(){
  if(!strokes.some(s=>isWritingStroke(s)&&s.points.length))throw Error('Сначала напиши что-нибудь от руки.');
  sayviStatus.textContent='Читаю рукопись на этом устройстве…';
  if(!strokes.some(s=>s.tool==='eraser')&&typeof navigator.createHandwritingRecognizer==='function'&&typeof window.HandwritingStroke==='function'){
   let recognizer;
   try{
    recognizer=await navigator.createHandwritingRecognizer({languages:['ru']});
    const drawing=recognizer.startDrawing({recognitionType:'text',alternatives:2});
    for(const s of strokes.filter(isWritingStroke)){
     const stroke=new window.HandwritingStroke();
     s.points.forEach((p,i)=>stroke.addPoint({x:p[0],y:p[1],t:i*12}));drawing.addStroke(stroke);
    }
    const predictions=await drawing.getPrediction();drawing.clear();
    const native=String(predictions?.[0]?.text||'').trim();if(native)return {text:native,confidence:null};
   }catch{}finally{try{recognizer?.finish()}catch{}}
  }
  const lib=await loadOcr();let worker;
  try{
   sayviStatus.textContent='Распознаю буквы…';
   worker=await lib.createWorker(['rus','eng'],1,{
    workerPath:new URL('assets/seyveo-ocr-worker.min.js',document.baseURI).href,
    corePath:new URL('assets/seyveo-ocr-core-lstm.wasm.js',document.baseURI).href,
    langPath:new URL('assets/',document.baseURI).href,gzip:false
   });
   await worker.setParameters?.({tessedit_pageseg_mode:'11'});
   const result=await worker.recognize(inkPng());
   return {text:String(result?.data?.text||'').trim(),confidence:result?.data?.confidence};
  }finally{try{await worker?.terminate()}catch{}}
 }
 async function correctText(){
  const body=noteBody();if(!body){sayviStatus.textContent='Сначала напечатай текст или распознай рукопись.';return}
  const assistant=window.SEYVEO_EDITOR_ASSISTANT;
  if(!assistant?.available()){
   sayviStatus.textContent=assistant?.unavailable||'Сэйви пока недоступна.';return;
  }
  if(body.length>2800){sayviStatus.textContent='Для проверки ошибок нужна заметка до 2800 знаков. Текст не изменён.';return;}
  const controller=new AbortController();sayviAbort=controller;
  const timeout=setTimeout(()=>controller.abort(),45000);
  try{
   sayviStatus.textContent='Проверяю ошибки…';
   const message= capsule.documentPrompt('correct',body);
   const fixed=await assistant.ask(message,{signal:controller.signal});
   if(controller.signal.aborted||sayviPanel.hidden||!dlg.open)return;
   if(fixed.length>8000)throw Error('Ответ слишком длинный для заметки.');
   previewText(fixed,'correct',body);
  }finally{clearTimeout(timeout);if(sayviAbort===controller)sayviAbort=null}
 }
 sayviPanel.querySelectorAll('[data-sv-sayvi-action]').forEach(btn=>btn.addEventListener('click',async()=>{
  if(sayviBusy)return;clearSayviPreview();sayviBusy=true;
  const action=btn.dataset.svSayviAction;
  try{
   if(action==='recognize'){
    const found=await recognizeInk();
    if(!sayviPanel.hidden&&dlg.open){
     if(!found.text)throw Error('Рукопись не удалось прочитать. Попробуй написать крупнее.');
     previewText(found.text.slice(0,8000),'recognize',null,
      found.confidence!=null&&found.confidence<55?'Распознавание неуверенное. Проверь буквы, имена и числа.':'Проверь распознанные слова — штрихи сохранены.');
    }
   }else if(action==='correct')await correctText();
   else if(action==='format'){
    const original=noteBody();if(!original)throw Error('Сначала напечатай текст.');
    const formatted=original.replace(/[ \t]+$/gm,'').replace(/[ \t]{2,}/g,' ').replace(/\n{3,}/g,'\n\n');
    if(formatted===original)throw Error('Текст уже оформлен аккуратно.');
    previewText(formatted,'format',original);
   }else if(action==='smooth'){
    if(!strokes.some(s=>isWritingStroke(s)&&s.points.length>=5))throw Error('Для выравнивания нужны несколько рукописных штрихов.');
    const proposed=strokes.map(s=>isWritingStroke(s)?{...s,points:smoothPoints(s.points)}:{...s,points:s.points.map(p=>p.slice())});
    sayviProposal={kind:'smooth',source:JSON.stringify(strokes),strokes:proposed};
    previewSmoothedInk(proposed);sayviInkPreview.hidden=false;
    sayviApply.hidden=false;sayviApply.textContent='Применить выравнивание';
    sayviStatus.textContent='Предпросмотр сглаживания линий. Почерк сохраняется; проверь результат.';
   }
  }catch(error){if(!sayviPanel.hidden&&dlg.open)sayviStatus.textContent=error?.name==='AbortError'?'Сэйви не ответила вовремя.':error?.message||'Действие недоступно.'}
  finally{sayviBusy=false}
 }));
 sayviApply.addEventListener('click',()=>{
  const proposal=sayviProposal;if(!proposal||sayviBusy)return;
  if(proposal.kind==='smooth'){
   if(JSON.stringify(strokes)!==proposal.source){sayviStatus.textContent='Штрихи изменились. Повтори выравнивание.';return}
   const previous=strokes;strokes=proposal.strokes;
   render();if(!save()){strokes=previous;render();sayviStatus.textContent='Не удалось сохранить выравнивание.';return}
   smoothUndo=previous;smoothRedo=null;
   closeSayvi();setMode('pen');report('Линии выровнены. Кнопка отмены вернёт исходную рукопись.');return;
  }else{
   const value=sayviPreview.value.trim();if(!value){sayviStatus.textContent='Сначала проверь текст в предпросмотре.';return}
   const original=noteBody(),richMode=window.SEYVEO_NOTE_RICH?.isActive?.();
   if(proposal.kind!=='recognize'&&original!==proposal.source){sayviStatus.textContent='Текст изменился. Повтори действие.';return}
   const insertion='\n\n'+value;
   if((proposal.kind==='recognize'||richMode)&&textarea.value.length+insertion.length>8000){sayviStatus.textContent='Заметка заполнена. Сократи текст в предпросмотре.';return}
   if(proposal.kind==='recognize'||richMode){
    if(richMode)window.SEYVEO_NOTE_RICH.insertText(insertion);
    else{textarea.value+=insertion;textarea.dispatchEvent(new Event('input',{bubbles:true}));}
   }else{textarea.value=value;textarea.dispatchEvent(new Event('input',{bubbles:true}));}
   sayviStatus.textContent=richMode&&proposal.kind!=='recognize'?'Исправленный вариант добавлен рядом с исходным.':'Текст применён к заметке.';
  }
  clearSayviPreview();
 });
 tableBtn.addEventListener('click',()=>{
  setMode('text');
  const text='\n| Столбец 1 | Столбец 2 |\n| --- | --- |\n|   |   |\n';
  if(window.SEYVEO_NOTE_RICH?.isActive?.()){
   window.SEYVEO_NOTE_RICH.insertText(text);return;
  }
  const start=textarea.selectionStart,end=textarea.selectionEnd;
  textarea.setRangeText(text,start,end,'end');textarea.dispatchEvent(new Event('input',{bubbles:true}));
  textarea.focus({preventScroll:true});
 });
 dlg.addEventListener('keydown',event=>{
  if(!dlg.open||mode==='text'||event.target===hexField||!((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='z'))return;
  event.preventDefault();travelHistory(event.shiftKey);
 });
 window.SEYVEO_SMART_NOTE_INK=Object.freeze({version:17,isDrawing:()=>mode!=='text',open:()=>setMode('pen'),text:()=>setMode('text'),clearHandwriting,getStrokes:()=>strokes.length,getPaperStyle:()=>paperStyle});
 syncButtons();syncConfig(false);syncTray();
})();
