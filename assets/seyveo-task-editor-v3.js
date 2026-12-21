/* SEYVEO · Manual task editor v3. A single screen, no shadow header or dock.
   The validated Personal Tasks store owns create, update and persistence. */
(()=>{
 'use strict';
 const dialog=document.getElementById('personalTaskDialog');
 const sheet=dialog?.querySelector('.personal-task-sheet');
 const form=document.getElementById('personalTaskForm');
 const date=document.getElementById('personalTaskDue');
 const days=document.getElementById('svNewTaskCalendarDays');
 const title=document.getElementById('personalTaskTitle');
 const hasDate=document.getElementById('svNewTaskHasDate');
 const settings=document.getElementById('svNewTaskDateSettings');
 const monthLabel=document.getElementById('svNewTaskMonthLabel');
 const smartPreview=document.getElementById('svNewTaskSmartPreview');
 const smartDetails=document.getElementById('svNewTaskSmartDetails');
 const calendarButton=document.getElementById('svNewTaskCalendarButton');
 const calendarPopover=document.getElementById('svNewTaskCalendarPopover');
 const timeInput=document.getElementById('personalTaskTime');
 const voiceButton=document.getElementById('svNewTaskVoice');
 const readPhrase=window.SEYVEO_TASK_SMART_NL;
 const readSignals=window.SEYVEO_TASK_SMART_SIGNALS;
 const repeatHint=window.SEYVEO_TASK_REPEAT_HINT;
 const readPlan=window.SEYVEO_TASK_SMART_PLAN;
 if(!dialog||!form||!date||!days||!title||!hasDate)return;
 const mainSection=title.closest('.sv-new-task-main');
 const extraFields=()=>[...form.querySelectorAll('.sv-task-extra-field')];
 const titleCapsule=title.closest('.sv-task-title-capsule');
 // The real textarea remains the input, including iOS keyboard, selection,
 // dictation and undo. A noninteractive mirror paints only recognized ranges.
 const phraseMirror=document.createElement('div');
 phraseMirror.className='sv-task-phrase-mirror';phraseMirror.setAttribute('aria-hidden','true');phraseMirror.hidden=true;
 titleCapsule?.prepend(phraseMirror);
 const clearPhrase=document.createElement('button');clearPhrase.type='button';clearPhrase.className='sv-task-phrase-clear';
 clearPhrase.setAttribute('aria-label','Очистить текст дела');clearPhrase.hidden=true;
 clearPhrase.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="currentColor" stroke="none"/><path d="m9 9 6 6m0-6-6 6" stroke="white" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>';
 titleCapsule?.after(clearPhrase);
 let mirrorFrame=0,composing=false;
 function refreshPhraseChrome(){
  if(!titleCapsule||!dialog.open)return;
  const active=Boolean(title.value)&&!(titleCapsule.classList.contains('is-grouped')&&!titleCapsule.classList.contains('is-editing'));
  clearPhrase.hidden=!active;
  titleCapsule.classList.toggle('sv-task-has-clear',active);
  if(mirrorFrame)return;
  mirrorFrame=requestAnimationFrame(()=>{
   mirrorFrame=0;
   const value=title.value;
   const grouped=titleCapsule.classList.contains('is-grouped')&&!titleCapsule.classList.contains('is-editing');
   const ranges=!grouped&&!composing&&value?window.SEYVEO_TASK_SMART_RANGES?.(value,new Date(),window.SEYVEO_TASK_PLACES?.extract?.(value))||[]:[];
   phraseMirror.hidden=!ranges.length;
   titleCapsule.classList.toggle('sv-task-phrase-colored',Boolean(ranges.length));
   if(!ranges.length)return;
   const rect=title.getBoundingClientRect(),parent=titleCapsule.getBoundingClientRect(),style=getComputedStyle(title);
   if(rect.width<2||rect.height<2){phraseMirror.hidden=true;titleCapsule.classList.remove('sv-task-phrase-colored');return}
   Object.assign(phraseMirror.style,{
    left:(rect.left-parent.left-titleCapsule.clientLeft)+'px',top:(rect.top-parent.top-titleCapsule.clientTop)+'px',
    width:title.clientWidth+'px',height:title.clientHeight+'px',
    font:style.font,letterSpacing:style.letterSpacing,lineHeight:style.lineHeight,
    textAlign:style.textAlign,padding:style.padding,wordSpacing:style.wordSpacing,
    textIndent:style.textIndent,direction:style.direction
   });
   const fragment=document.createDocumentFragment();let cursor=0;
   for(const range of ranges){
    fragment.append(document.createTextNode(value.slice(cursor,range.start)));
    const mark=document.createElement('span');mark.dataset.kind=range.kind;mark.textContent=value.slice(range.start,range.end);fragment.append(mark);
    cursor=range.end;
   }
   fragment.append(document.createTextNode(value.slice(cursor)+'\u200b'));
   phraseMirror.replaceChildren(fragment);phraseMirror.scrollTop=title.scrollTop;phraseMirror.scrollLeft=title.scrollLeft;
  });
 }
 title.addEventListener('scroll',()=>{phraseMirror.scrollTop=title.scrollTop;phraseMirror.scrollLeft=title.scrollLeft},{passive:true});
 title.addEventListener('compositionstart',()=>{composing=true;phraseMirror.hidden=true;titleCapsule?.classList.remove('sv-task-phrase-colored')});
 title.addEventListener('compositionend',()=>{composing=false;refreshPhraseChrome()});
 clearPhrase.addEventListener('click',()=>{
  title.value='';manualDate=false;manualTime=false;manualPriority=false;manualRepeat=false;closeQuickWheel(false);
  window.SEYVEO_TASK_PLACE_EDITOR?.reset?.();
  title.dispatchEvent(new Event('input',{bubbles:true}));title.focus({preventScroll:true});
 });
 if(typeof ResizeObserver==='function')new ResizeObserver(refreshPhraseChrome).observe(title);
 const groupedPreview=document.createElement('div');
 groupedPreview.className='sv-task-one-field-summary';
 groupedPreview.hidden=true;
 groupedPreview.setAttribute('aria-label','Распознанные дела в одном поле');
 title.insertAdjacentElement('afterend',groupedPreview);
 const groupedHint=document.createElement('div');
 groupedHint.className='sv-task-one-field-hint';
 groupedHint.hidden=true;
 title.insertAdjacentElement('afterend',groupedHint);
 const taskCountText=n=>n===1?'дело':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?'дела':'дел';
 function refreshOneField(){
  const values=title.value.trim();
  const items=!isEditing()&&values?draftsForSave():[];
  const multiple=items.length>1;
  const focused=document.activeElement===title;
  titleCapsule?.classList.toggle('is-grouped',multiple);
  titleCapsule?.classList.toggle('is-editing',focused);
  groupedHint.hidden=!multiple||!focused;
  groupedPreview.hidden=!multiple||focused;
  refreshPhraseChrome();
  if(!multiple){groupedPreview.replaceChildren();groupedHint.replaceChildren();return}
  groupedHint.replaceChildren();
  const badge=document.createElement('span');badge.className='sv-task-one-field-hint-dot';
  groupedHint.append(badge,document.createTextNode('Сэйви распознала '+items.length+' '+taskCountText(items.length)));
  if(focused)return;
  groupedPreview.replaceChildren();
  for(const item of items){
   const row=document.createElement('div');row.className='sv-task-one-field-item';
   const dot=document.createElement('span');dot.className='sv-task-one-field-dot is-'+(item.category==='work'?'work':'personal');
   dot.setAttribute('aria-hidden','true');
   const name=document.createElement('span');name.className='sv-task-one-field-name';name.textContent=item.title;
   row.append(dot,name);groupedPreview.append(row);
  }
 }
 groupedPreview.addEventListener('click',()=>title.focus({preventScroll:true}));
 title.addEventListener('focus',()=>{refreshOneField();sizePhrase()});
 title.addEventListener('blur',()=>queueMicrotask(()=>{refreshOneField();sizePhrase();queueKeyboardPosition()}));
 const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
 const iso=(y,m,d)=>[y,String(m+1).padStart(2,'0'),String(d).padStart(2,'0')].join('-');
 let shownYear=new Date().getFullYear(),shownMonth=new Date().getMonth();
 let previewDate='';
 const dayAgenda=document.createElement('div');
 dayAgenda.className='sv-task-day-agenda';
 dayAgenda.hidden=true;dayAgenda.setAttribute('role','region');
 dayAgenda.setAttribute('aria-label','Дела выбранного дня');
 dayAgenda.setAttribute('aria-live','polite');
 calendarPopover?.append(dayAgenda);
 const calendarHead=document.createElement('header');
 calendarHead.className='sv-task-calendar-sheet-head';
 const calendarGrip=document.createElement('span');calendarGrip.className='sv-task-calendar-grip';calendarGrip.setAttribute('aria-hidden','true');
 const calendarDone=document.createElement('button');calendarDone.type='button';calendarDone.className='sv-task-calendar-done';calendarDone.textContent='Готово';
 calendarDone.addEventListener('click',()=>{setCalendarOpen(false);calendarButton?.focus({preventScroll:true})});
 const calendarTitle=document.createElement('strong');calendarTitle.textContent='Календарь';
 calendarHead.append(calendarGrip,calendarTitle,calendarDone);
 calendarPopover?.prepend(calendarHead);
 const calendarShade=document.createElement('div');calendarShade.className='sv-task-calendar-shade';calendarShade.hidden=true;calendarShade.setAttribute('aria-hidden','true');
 calendarPopover?.before(calendarShade);
 calendarShade.addEventListener('click',()=>setCalendarOpen(false));

 /* The dots come from the user's actual saved tasks and calendar events.
    Never fabricate busy days to imitate the Apple reference. */
 function monthMarkers(){
  const result=new Map();
  const add=(key,tone)=>{
   if(!/^\d{4}-\d{2}-\d{2}$/.test(key||'')||!key.startsWith(iso(shownYear,shownMonth,1).slice(0,7)))return;
   const list=result.get(key)||[];
   if(list.length>=3)return;
   list.push(tone);result.set(key,list);
  };
  const read=key=>{
   try{const rows=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(rows)?rows:[]}
   catch{return []}
  };
  for(const item of read('seyveo-calendar-events-v1')){
   if(!item||typeof item.title!=='string')continue;
   add(item.date,item.kind==='business'?'blue':'orange');
  }
  const tones=new Set(['blue','purple','orange','green','red','yellow']);
  for(const item of read('seyveo-personal-tasks-v1')){
   if(!item||typeof item.title!=='string'||item.done===true)continue;
   add(item.due,tones.has(item.tone)?item.tone:item.category==='work'?'blue':'purple');
  }
  return result;
 }
 function savedDayEntries(day){
  const read=key=>{
   try{const data=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(data)?data:[]}
   catch{return []}
  };
  const entries=[];
  for(const entry of read('seyveo-calendar-events-v1')){
   if(entry?.date!==day||typeof entry.title!=='string')continue;
   entries.push({id:entry.id,title:entry.title,date:entry.date,time:entry.time||entry.startTime||'',duration:entry.duration||0,travel:entry.travel||0,tone:entry.kind==='business'?'blue':'orange',category:entry.kind==='business'?'work':'personal'});
  }
  for(const entry of read('seyveo-personal-tasks-v1')){
   if(entry?.due!==day||entry.done===true||typeof entry.title!=='string')continue;
   entries.push({id:entry.id,title:entry.title,date:entry.due,time:entry.time||'',duration:entry.duration||0,travel:entry.travel||0,tone:['blue','purple','orange','green','red','yellow'].includes(entry.tone)?entry.tone:entry.category==='work'?'blue':'purple',category:entry.category==='work'?'work':'personal'});
  }
  return entries.sort((a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99'));
 }
 // Synchronize only a uniquely recognized time in a single task.
 function syncTimePhrase(value){
  if(isEditing()||extraFields().some(field=>field.value.trim()))return;
  const raw=title.value;
  if(!raw.trim()||!window.SEYVEO_TASK_SMART_RANGES)return;
  const plan=window.SEYVEO_TASK_SMART_PLAN?.(raw);
  if(plan?.items?.length!==1)return;
  const oldTime=readPhrase?.(raw)?.time||'';
  if(oldTime===value)return;
  const ranges=window.SEYVEO_TASK_SMART_RANGES(raw,new Date(),window.SEYVEO_TASK_PLACES?.extract?.(raw)).filter(item=>item.kind==='time');
  if(ranges.length!==1||!oldTime)return;
  const {start,end}=ranges[0];
  const prefix=raw.slice(start,end).match(/^(в|к|на)\s+/iu)?.[1]||'в';
  const next=(raw.slice(0,start)+(value?prefix+' '+value:'')+raw.slice(end)).replace(/\s{2,}/g,' ').trim();
  if(next===raw)return;
  title.value=next;
  categorySource=[next,...extraFields().map(field=>field.value)].join('\u001f');
  title.dispatchEvent(new Event('input',{bubbles:true}));
 }
 // Replace only the recognized date, not a venue address or another task.
 function syncDatePhrase(value){
  if(isEditing()||extraFields().some(field=>field.value.trim()))return;
  const raw=title.value;
  const plan=window.SEYVEO_TASK_SMART_PLAN?.(raw);
  const parsed=readPhrase?.(raw);
  if(!raw.trim()||plan?.items?.length!==1||!parsed?.date||parsed.date===value)return;
  const ranges=window.SEYVEO_TASK_SMART_RANGES?.(raw,new Date(),window.SEYVEO_TASK_PLACES?.extract?.(raw))?.filter(item=>item.kind==='date')||[];
  if(ranges.length!==1)return;
  const {start,end}=ranges[0];
  const replacement=value?value.split('-').reverse().join('.'):'';
  const next=(raw.slice(0,start)+replacement+raw.slice(end)).replace(/\s{2,}/g,' ').trim();
  if(next===raw)return;
  title.value=next;
  categorySource=[next,...extraFields().map(field=>field.value)].join('\u001f');
  title.dispatchEvent(new Event('input',{bubbles:true}));
 }
 function renderTimeConflict(parent){
   if(isEditing()||!date.value||!timeInput?.value)return;
   const all=savedDayEntries(date.value);
   const planner=window.SEYVEO_CALENDAR_TIME;
   const options={duration:0,travel:0};
   const issue=planner?.issue(all,date.value,timeInput.value,null,options);
   const match=issue?.item||all.find(item=>item.time===timeInput.value);
   if(!match)return;
   const notice=document.createElement('section');notice.className='sv-task-time-conflict';
   notice.setAttribute('aria-label','Проверка времени');
   const label=document.createElement('strong');label.textContent=match.time===timeInput.value?match.time+' · Время занято':'Возможное пересечение · '+match.time;
   const description=document.createElement('p');description.className='sv-task-conflict-name';description.textContent=match.title;description.title=match.title;
   notice.append(label,description);
   const suggestions=planner?.suggestions(all,date.value,timeInput.value,null,new Date(),options)||[];
   if(suggestions.length){
    const hint=document.createElement('p');hint.textContent='Варианты · уточни длительность';
    const actions=document.createElement('div');actions.className='sv-task-time-options';
    for(const value of suggestions){
     const button=document.createElement('button');button.type='button';button.textContent=value;
     button.addEventListener('click',()=>{manualTime=true;timeInput.value=value;timeInput.dispatchEvent(new Event('change',{bubbles:true}));});
     actions.append(button);
    }
    notice.append(hint,actions);
   }
   parent.append(notice);
 }
 function chooseCalendarDate(value){
  manualDate=true;
  date.value=value;date.dispatchEvent(new Event('change',{bubbles:true}));
  setCalendarOpen(false);
 }
 function renderDayAgenda(value){
  previewDate=value;
  dayAgenda.replaceChildren();
  const items=savedDayEntries(value);
  dayAgenda.hidden=false;
  const [y,m,d]=value.split('-').map(Number);
  const heading=document.createElement('div');heading.className='sv-task-day-agenda-heading';
  const label=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'}).format(new Date(y,m-1,d));
  heading.textContent=label+' · '+items.length+' '+(items.length===1?'дело':items.length<5?'дела':'дел');
  dayAgenda.append(heading);
  if(!items.length){heading.textContent=label+' · дел нет';}
  const list=document.createElement('div');list.className='sv-task-day-agenda-list';
  for(const entry of items){
   const row=document.createElement('div');
   row.className='sv-task-day-agenda-item is-tone-'+entry.tone;
   const dot=document.createElement('span');dot.className='sv-task-day-agenda-dot';dot.setAttribute('aria-hidden','true');
   const titleText=document.createElement('span');titleText.className='sv-task-day-agenda-title';titleText.textContent=entry.title;
   row.append(dot,titleText);
   if(/^([01]\d|2[0-3]):[0-5]\d$/.test(entry.time)){
    const timeText=document.createElement('time');timeText.textContent=entry.time;row.append(timeText);
   }
   list.append(row);
  }
  dayAgenda.append(list);
 }
 function moveCalendarMonth(direction){
  const next=new Date(shownYear,shownMonth+direction,1);
  shownYear=next.getFullYear();shownMonth=next.getMonth();
  previewDate='';dayAgenda.hidden=true;dayAgenda.replaceChildren();draw();
 }
 function setCalendarOpen(open){
  if(!calendarButton||!calendarPopover)return;
  calendarPopover.hidden=!open;calendarShade.hidden=!open;sheet?.classList.toggle('sv-task-calendar-open',open);
  calendarButton.setAttribute('aria-expanded',String(open));
  previewDate='';dayAgenda.hidden=true;dayAgenda.replaceChildren();
  if(open){
   const [year,month]=(date.value||today()).split('-').map(Number);
   shownYear=year;shownMonth=month-1;renderDayAgenda(date.value||today());draw();
  }
 }
 function draw(){
  const heading=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric'}).format(new Date(shownYear,shownMonth,1)).replace(/\s*г\.$/u,'');
  monthLabel.textContent=heading.charAt(0).toLocaleUpperCase('ru-RU')+heading.slice(1);
  days.replaceChildren();
  const markers=monthMarkers();
  const first=(new Date(shownYear,shownMonth,1).getDay()+6)%7;
  const count=new Date(shownYear,shownMonth+1,0).getDate();
  for(let i=0;i<first;i++){const empty=document.createElement('span');empty.className='sv-new-task-empty-day';days.append(empty)}
  for(let d=1;d<=count;d++){
   const button=document.createElement('button');button.type='button';
   const value=iso(shownYear,shownMonth,d);
   button.dataset.iso=value;
   button.setAttribute('aria-label',new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric'}).format(new Date(shownYear,shownMonth,d)));
   if(value===(date.value||today())){button.classList.add('is-selected');button.setAttribute('aria-current','date')}
   if(value===today())button.classList.add('is-today');
   if(value===previewDate)button.classList.add('is-agenda-preview');
   const number=document.createElement('span');number.className='sv-task-cal-number';number.textContent=String(d);
   const marks=document.createElement('span');marks.className='sv-task-cal-marks';marks.setAttribute('aria-hidden','true');
   const dayMarks=markers.get(value)||[];
   if(dayMarks.length)button.setAttribute('aria-label',button.getAttribute('aria-label')+' · есть дела, нажми для просмотра');
   for(const tone of dayMarks){
    const mark=document.createElement('i');mark.className='sv-task-cal-mark sv-task-cal-'+tone;
    marks.append(mark);
   }
   button.append(number,marks);
   button.addEventListener('click',()=>{
    manualDate=true;
    date.value=value;
    date.dispatchEvent(new Event('change',{bubbles:true}));
    renderDayAgenda(value);
    draw();
   });
   days.append(button);
  }
 }
 function sync(){
  const valid=/^\d{4}-\d{2}-\d{2}$/.test(date.value);
  hasDate.checked=valid;
  settings.hidden=!valid;
  if(valid){const [year,month]=date.value.split('-').map(Number);shownYear=year;shownMonth=month-1}
  draw();
 }
 let manualDate=false,manualTime=false,manualPriority=false,manualRepeat=false;
 let quickDateOpen=false;
 let quickWheelMode='date';
 let wheelDraft=null;
 const wheelShade=document.createElement('div');wheelShade.className='sv-task-calendar-shade sv-task-wheel-shade';wheelShade.hidden=true;
 const wheelHost=document.createElement('div');wheelHost.className='sv-task-wheel-sheet-host';wheelHost.hidden=true;
 sheet.append(wheelShade,wheelHost);
 wheelShade.addEventListener('click',()=>closeQuickWheel());
 function closeQuickWheel(refresh=true){
  quickDateOpen=false;wheelDraft=null;wheelShade.hidden=true;wheelHost.hidden=true;wheelHost.replaceChildren();
  if(refresh)updateSmartPreview();
 }
 function openQuickWheel(mode='date'){
  if(quickDateOpen){closeQuickWheel();return}
  setCalendarOpen(false);title.blur();quickDateOpen=true;quickWheelMode=mode;
  wheelDraft={date:date.value,time:timeInput?.value||''};
  wheelShade.hidden=false;wheelHost.hidden=false;renderQuickWheel();updateSmartPreview();
 }
 function renderQuickWheel(){if(quickDateOpen&&wheelDraft)wheelHost.replaceChildren(makeWheelEditor());}
 function acceptQuickWheel(){
  if(!wheelDraft)return;
  const next={...wheelDraft};const changedDate=next.date!==date.value,changedTime=next.time!==(timeInput?.value||'');
  closeQuickWheel(false);
  if(changedDate){manualDate=true;date.value=next.date;}
  if(changedTime&&timeInput){manualTime=true;timeInput.value=next.time;}
  if(changedDate)date.dispatchEvent(new Event('change',{bubbles:true}));
  if(changedTime)timeInput?.dispatchEvent(new Event('change',{bubbles:true}));
  updateSmartPreview();
 }
 /* The native keyboard belongs to the phone. Follow its visual viewport so
    the small controls stay immediately above it, without moving the editor. */
 let keyboardFrame=0,lastKeyboardInset=-1;
 function updateKeyboardPosition(){
  if(!dialog.open||!sheet)return;
  const viewport=window.visualViewport;
  // Measure the layout height, not the animated position of the sheet.
  // On open, a slide can move its bottom by a whole screen without a resize;
  // treating that as a keyboard leaves the form clipped even after the slide.
  const exposed=viewport?viewport.height:window.innerHeight;
  const bottom=exposed+Math.max(0,viewport?.offsetTop||0);
  const remaining=viewport&&Math.abs(viewport.scale-1)>.02?0:Math.max(0,sheet.clientHeight-bottom);
  const inset=remaining>2?Math.ceil(remaining):0;
  const headerHeight=sheet.querySelector('.sv-new-task-header')?.offsetHeight||0;
  sheet.classList.toggle('sv-task-keyboard-compact',inset>0&&bottom-headerHeight<150);
  if(Math.abs(inset-lastKeyboardInset)<3)return;
  lastKeyboardInset=inset;
  sheet.style.setProperty('--sv-task-keyboard-inset',inset+'px');
  sheet.classList.toggle('sv-task-keyboard-visible',inset>110);
 }
 function queueKeyboardPosition(){
  if(keyboardFrame)return;
  keyboardFrame=requestAnimationFrame(()=>{keyboardFrame=0;updateKeyboardPosition()});
 }
 window.visualViewport?.addEventListener('resize',queueKeyboardPosition);
 window.visualViewport?.addEventListener('scroll',queueKeyboardPosition);
 window.addEventListener('resize',queueKeyboardPosition);
 window.addEventListener('resize',sizePhrase);
 dialog.addEventListener('focusin',queueKeyboardPosition);
 dialog.addEventListener('focusout',queueKeyboardPosition);
 window.addEventListener('pageshow',queueKeyboardPosition);
 const isEditing=()=>document.getElementById('personalTaskDialogTitle')?.textContent?.startsWith('Изменить');
 function createText(kind,text){
  const node=document.createElement('span');node.className='sv-task-smart-'+kind;
  node.textContent=text;return node;
 }
 function selectedCategory(){return form.querySelector('input[name="personalTaskCategory"]:checked')?.value==='work'?'work':'personal';}
 function selectedType(){return form.querySelector('input[name="personalTaskType"]:checked')?.value==='event'?'event':'task';}
 function proposedPlan(){
  if(isEditing())return null;
  return window.SEYVEO_TASK_AI?.plan(title.value.trim())||(typeof readPlan==='function'?readPlan(title.value):null);
 }
 const categoryOverrides=new Map();
 let categorySource='';
 function draftsForSave(){
  const source=[title.value,...extraFields().map(field=>field.value)].join('\u001f');
  if(source!==categorySource){categorySource=source;categoryOverrides.clear()}
  const plan=proposedPlan();
  const separate=extraFields().map(field=>field.value.trim()).filter(Boolean);
  if(!plan?.items?.length&&!separate.length)return [];
  const classifier=window.SEYVEO_TASK_CLASSIFY;
  const candidates=plan?.items?.length?plan.items.map(item=>({...item,leadMinutes:plan.leadMinutes||0})):[{
   title:effectiveTitle(),date:date.value||'',time:timeInput?.value||'',leadMinutes:0
  }];
  for(const raw of separate){
   const extraPlan=window.SEYVEO_TASK_SMART_PLAN?.(raw);
   const parsed=extraPlan?.items?.length?extraPlan.items:[{title:raw,date:'',time:''}];
   candidates.push(...parsed.map(item=>({...item,leadMinutes:extraPlan?.leadMinutes||0})));
  }
  return candidates.map((item,index)=>({
   title:item.title,
   date:manualDate?date.value:item.date||'',time:manualTime?(timeInput?.value||''):item.time||'',
   category:categoryOverrides.get(index)||classifier?.category?.(item.title)||selectedCategory(),
   entryType:classifier?.type?.(item.title)||selectedType(),
   tone:['orange','green','purple','yellow','red','blue'][index%6],
   remindBefore:item.leadMinutes||0
  }));
 }
 function batchNeedsReview(){
  const plan=proposedPlan();
  if(plan?.needsReview)return true;
  const parse=window.SEYVEO_TASK_SMART_PLAN;
  if(extraFields().some(field=>parse?.(field.value.trim())?.needsReview))return true;
  return draftsForSave().length>12;
 }
 function effectiveTitle(){
  const planned=proposedPlan();
  if(planned?.items?.length)return planned.items[0].title;
  const phrase=typeof readPhrase==='function'?readPhrase(title.value):null;
  const raw=(phrase?.title||title.value).trim().replace(/\s+/g,' ');
  const cleaned=raw.replace(/^(?:срочно|немедленно|очень\s+важно|важно)\s*[:,!—–-]?\s*/iu,'').trim();
  const result=cleaned||raw;
  return result.charAt(0).toLocaleUpperCase('ru-RU')+result.slice(1);
 }
 function sizePhrase(){
  if(!dialog.open||!title.getClientRects().length||
   (titleCapsule?.classList.contains('is-grouped')&&!titleCapsule.classList.contains('is-editing')))return;
  const minimum=window.matchMedia('(max-width:649px)').matches?24:56;
  // Reserve the clear button before measuring: it changes line wrapping.
  refreshPhraseChrome();
  const focused=document.activeElement===title;
  const line=parseFloat(getComputedStyle(title).lineHeight)||24;
  const limit=focused?Math.max(6*line,Math.min(220,window.innerHeight*.32)):Infinity;
  const previousScroll=title.scrollTop;
  title.style.overflowY='hidden';
  title.style.height='0px';
  const measured=title.scrollHeight;
  const height=Math.ceil(Math.max(minimum,Math.min(limit,measured))+2);
  title.style.height=height+'px';
  title.style.overflowY=measured>limit?'auto':'hidden';
  title.scrollTop=focused&&measured>limit?previousScroll:0;
  refreshPhraseChrome();
 }
 const wheelMonths=Array.from({length:12},(_,i)=>new Intl.DateTimeFormat('ru-RU',{month:'long'}).format(new Date(2020,i,1)));
 const padWheel=n=>String(n).padStart(2,'0');
 function makeWheelColumn(label,choices,value,change){
  const column=document.createElement('div');column.className='sv-task-wheel-column';column.setAttribute('aria-label',label);
  return window.SEYVEO_WHEEL.mount(column,choices,value,change);
 }
 function makeWheelEditor(){
  const editor=document.createElement('div');editor.className='sv-task-smart-wheel-edit';
  const head=document.createElement('header');head.className='sv-task-wheel-sheet-head';
  const grip=document.createElement('span');grip.className='sv-task-calendar-grip';grip.setAttribute('aria-hidden','true');
  const heading=document.createElement('strong');heading.textContent='Дата и время';
  head.append(grip,heading);editor.append(head);
  const tabs=document.createElement('div');tabs.className='sv-task-wheel-tabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Что исправить');
  for(const [mode,label] of [['date','Дата'],['time','Время']]){
   const button=document.createElement('button');button.type='button';button.textContent=label;
   button.classList.toggle('is-active',quickWheelMode===mode);button.setAttribute('aria-pressed',String(quickWheelMode===mode));
   button.addEventListener('click',()=>{if(quickWheelMode!==mode){quickWheelMode=mode;renderQuickWheel()}});
   tabs.append(button);
  }
  editor.append(tabs);
  const body=document.createElement('div');body.className='sv-task-wheel-body';
  body.classList.toggle('is-time',quickWheelMode==='time');
  if(quickWheelMode==='date'){
   const chosen=/^\d{4}-\d{2}-\d{2}$/.test(wheelDraft.date)?wheelDraft.date:today();
   const [year,month,day]=chosen.split('-').map(Number);
   const picked={year,month,day};
   let dayWheel=null;
   const dayHost=document.createElement('div');dayHost.className='sv-task-wheel-host';
   function commitDate(){
    picked.day=Math.min(picked.day,new Date(picked.year,picked.month,0).getDate());
    if(wheelDraft)wheelDraft.date=[picked.year,padWheel(picked.month),padWheel(picked.day)].join('-');
   }
   function drawDayWheel(){
    const daysInMonth=new Date(picked.year,picked.month,0).getDate();
    picked.day=Math.min(picked.day,daysInMonth);
    dayWheel=makeWheelColumn('Число',Array.from({length:daysInMonth},(_,index)=>({value:index+1,label:String(index+1)})),picked.day,day=>{picked.day=day;commitDate()});
    dayHost.replaceChildren(dayWheel.node);
   }
   const months=makeWheelColumn('Месяц',wheelMonths.map((label,i)=>({value:i+1,label:label.charAt(0).toLocaleUpperCase('ru-RU')+label.slice(1)})),picked.month,value=>{picked.month=value;drawDayWheel();commitDate()});
   const years=makeWheelColumn('Год',Array.from({length:201},(_,index)=>({value:1900+index,label:String(1900+index)})),picked.year,value=>{picked.year=value;drawDayWheel();commitDate()});
   drawDayWheel();body.append(months.node,dayHost,years.node);
  }else{
   const [hour,minute]=(wheelDraft.time||'09:00').split(':').map(Number);
   const picked={hour,minute};
   function commitTime(){
    if(wheelDraft)wheelDraft.time=padWheel(picked.hour)+':'+padWheel(picked.minute);
   }
   body.append(
    makeWheelColumn('Часы',Array.from({length:24},(_,value)=>({value,label:padWheel(value)})),picked.hour,value=>{picked.hour=value;commitTime()}).node,
    makeWheelColumn('Минуты',Array.from({length:60},(_,value)=>({value,label:padWheel(value)})),picked.minute,value=>{picked.minute=value;commitTime()}).node
   );
  }
  editor.append(body);
  const actions=document.createElement('div');actions.className='sv-task-wheel-actions';
  const clear=document.createElement('button');clear.type='button';clear.className='sv-task-wheel-clear';
  clear.textContent=quickWheelMode==='date'?'Без даты':'Без времени';
  clear.addEventListener('click',()=>{
   if(!wheelDraft)return;
   if(quickWheelMode==='date'){wheelDraft.date='';wheelDraft.time='';}
   else wheelDraft.time='';
   acceptQuickWheel();
  });
  const done=document.createElement('button');done.type='button';done.className='sv-task-smart-quick-done';done.textContent='Готово';
  done.addEventListener('click',()=>{
   if(wheelDraft&&quickWheelMode==='date'&&!wheelDraft.date)wheelDraft.date=today();
   if(wheelDraft&&quickWheelMode==='time'&&!wheelDraft.time)wheelDraft.time='09:00';
   acceptQuickWheel();
  });
  actions.append(clear,done);editor.append(actions);
  return editor;
 }
 const schedule=document.getElementById('svTaskSchedule');
 const scheduleWhen=document.getElementById('svTaskScheduleWhen');
 const scheduleNotice=document.getElementById('svTaskScheduleNotice');
 const repeatControl=document.getElementById('personalTaskRepeat');
 const leadControl=document.getElementById('personalTaskLead');
 const scheduleMenus=[repeatControl,leadControl].filter(Boolean).map(control=>window.SEYVEO_MENU_SELECT?.mount(control));
 let manualLead=false;
 function leadLabel(value){
  return value%60===0?'За '+value/60+' ч':'За '+value+' мин';
 }
 function setLead(value){
  value=Number(value);
  if(!leadControl)return;
  if(!Number.isInteger(value)||value< -1||value>1440)value=0;
  leadControl.querySelectorAll('[data-smart-lead]').forEach(option=>{if(Number(option.value)!==value)option.remove()});
  if(![...leadControl.options].some(option=>Number(option.value)===value)){
   const option=new Option(leadLabel(value),String(value));option.dataset.smartLead='';leadControl.append(option);
  }
  leadControl.value=String(value);
 }
 function updateSchedule(visible){
  if(!schedule)return;
  schedule.hidden=!visible;
  const hasDay=Boolean(date.value),hasTime=Boolean(timeInput?.value);
  if(repeatControl)repeatControl.disabled=!hasDay;
  if(leadControl)leadControl.disabled=!hasDay||!hasTime;
  scheduleNotice.hidden=!hasDay||!hasTime||!Number(leadControl?.value);
  scheduleWhen.hidden=hasDay&&hasTime;
  scheduleWhen.textContent=hasDay?'Указать время для напоминания':'Указать дату для повтора';
  for(const menu of scheduleMenus)menu?.refresh();
 }
 document.getElementById('svTaskManualWhen')?.addEventListener('click',()=>openQuickWheel('date'));
 scheduleWhen?.addEventListener('click',()=>openQuickWheel(date.value?'time':'date'));
 leadControl?.addEventListener('change',()=>{manualLead=true;updateSmartPreview()});
 function updateSmartPreview(){
  if(!smartPreview||!smartDetails)return;
  refreshOneField();
  const raw=title.value.trim().replace(/\s+/g,' ');
  const empty=!raw;
  const manualWhen=document.getElementById('svTaskManualWhen');
  if(manualWhen){
   manualWhen.hidden=!empty;
   manualWhen.setAttribute('aria-expanded',String(quickDateOpen&&empty));
   const dateLabel=date.value?new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'}).format(new Date(date.value+'T12:00:00')):'';
   manualWhen.firstElementChild.textContent=[dateLabel,timeInput?.value||''].filter(Boolean).join(' · ')||'Дата и время';
  }
  const parsed=typeof readPhrase==='function'?readPhrase(title.value):null;
  const plan=proposedPlan();
  const recognized=Boolean(parsed||date.value||timeInput?.value||plan?.items?.length>1||extraFields().some(field=>field.value.trim())||Boolean(window.SEYVEO_TASK_PLACES?.extract?.(raw))||/(?:встреч|встрет|свидан|переговор|совещан|пообед|поужин)/iu.test(raw));
  // Show structured cards only when Sayvi has something useful to extract.
  // A plain phrase remains a simple input; manual details are then available.
  smartPreview.hidden=empty;
  dialog.classList.toggle('sv-task-needs-manual',!empty&&!recognized);
  smartPreview.classList.toggle('is-empty',empty);
  smartDetails.replaceChildren();
  if(empty||!recognized){updateSchedule(!empty);return;}
  const drafts=empty?[]:draftsForSave();
  const multi=drafts.length>1;
  updateSchedule(!multi);
  const displayed=drafts.length?drafts:[{title:effectiveTitle(),category:selectedCategory(),entryType:selectedType(),tone:'orange'}];
  const category=displayed[0].category,kind=displayed[0].entryType;
  smartPreview.classList.toggle('is-work',category==='work');
  smartPreview.classList.toggle('is-multi',multi);
  const summaryGroup=document.createElement('div');summaryGroup.className='sv-task-smart-summary';
  if(!multi)smartDetails.append(summaryGroup);
  for(const item of displayed){
   const displayTitle=window.SEYVEO_TASK_PLACE_EDITOR?.compactTitle?.(item.title)||item.title;
   // The editable smart phrase already names an existing task. For a new
   // single task, keep the interpreted title only if it adds information.
   const clean=value=>String(value||'').trim().replace(/\s+/g,' ');
   if(!multi&&(isEditing()||clean(displayTitle)===raw))continue;
   const main=document.createElement('button');main.type='button';main.className='sv-task-smart-main';
   main.setAttribute('aria-label',empty?'Ввести название дела':'Изменить название дела');
   main.addEventListener('click',()=>title.focus({preventScroll:true}));
   const copy=document.createElement('div');copy.className='sv-task-smart-item-copy';
   copy.append(createText('name',displayTitle));
   if(multi){
    const whenText=item.date?new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short'}).format(new Date(item.date+'T12:00:00')):'';
    if(whenText||item.time)copy.append(createText('item-detail',[whenText,item.time].filter(Boolean).join(' · ')));
   }
   if(!empty&&multi){
    const dot=document.createElement('span');dot.className='sv-task-smart-dot is-'+item.category;

    dot.setAttribute('aria-hidden','true');main.append(dot);
   }
   main.append(copy);
   if(multi){
    const row=document.createElement('div');row.className='sv-task-smart-row';
    const badge=document.createElement('span');
    badge.className='sv-task-smart-category-label is-'+(item.category==='work'?'work':'personal');
    badge.textContent=item.category==='work'?'Работа':'Личное';
    badge.setAttribute('aria-label','Тип дела: '+badge.textContent);
    row.append(main,badge);smartDetails.append(row);
   }else summaryGroup.append(main);
  }
  if(!multi){
  const when=document.createElement('button');when.type='button';when.className='sv-task-smart-when';
  when.setAttribute('aria-label',multi?'Изменить дату и время обоих дел':'Изменить дату и время дела');
  when.setAttribute('aria-expanded',String(quickDateOpen));
  const whenDate=document.createElement('span');whenDate.className='sv-task-smart-when-date';
  const whenTime=document.createElement('span');whenTime.className='sv-task-smart-when-time';
  const differingDates=multi&&new Set(displayed.map(item=>(item.date||'')+' '+(item.time||''))).size>1;
  if(differingDates){
   whenDate.textContent='Разные даты';whenTime.textContent='По карточкам';
  }else if(date.value){
   const [year,month,day]=date.value.split('-').map(Number);
   whenDate.textContent=new Intl.DateTimeFormat('ru-RU',{weekday:'short',day:'numeric',month:'short',year:'numeric'}).format(new Date(year,month-1,day));
  }else whenDate.textContent='Добавить дату';
  if(!differingDates)whenTime.textContent=timeInput?.value||'Время';
  const arrow=document.createElement('span');arrow.className='sv-task-smart-when-arrow';arrow.textContent='›';arrow.setAttribute('aria-hidden','true');
  when.append(whenDate,whenTime,arrow);
  when.addEventListener('click',event=>openQuickWheel(event.target.closest('.sv-task-smart-when-time')?'time':'date'));
  summaryGroup.append(when);
  // Only identify an actual suggestion that made it into the visible field.
  // An accepted rewrite of the title is not a date/time recommendation.
  if(plan?.fromLocalAI===true){
   const suggestedDate=!manualDate&&Boolean(date.value)&&date.value===plan.date&&date.value!==parsed?.date;
   const suggestedTime=!manualTime&&Boolean(timeInput?.value)&&timeInput.value===plan.time&&timeInput.value!==parsed?.time;
   if(suggestedDate||suggestedTime){
    const text=suggestedDate&&suggestedTime?'Сэйви предложила дату и время: '+whenTime.textContent:
      suggestedDate?'Сэйви предложила дату':'Сэйви предложила время: '+whenTime.textContent;
    const hint=createText('schedule-source',text);
    hint.id='svTaskScheduleSuggestionSource';
    when.setAttribute('aria-describedby',hint.id);
    summaryGroup.append(hint);
   }
  }
   renderTimeConflict(smartDetails);

  }
  const meta=document.createElement('div');meta.className='sv-task-smart-meta';
  if(!multi&&!empty){
   if(category==='work')meta.append(createText('category','Работа'));
   if(kind==='event')meta.append(createText('kind','Событие'));
  }
  if(batchNeedsReview())smartDetails.append(createText('notice','Больше 12 дел за один раз. Сохрани часть списка отдельно, чтобы ничего не потерять.'));
  const lead=plan?.leadMinutes||0;
  if(multi&&lead)meta.append(createText('lead',leadLabel(lead)));
  const priority=document.getElementById('personalTaskPriority')?.value;
  if(priority&&priority!=='none')meta.append(createText('priority',({low:'Без спешки',medium:'Важно',high:'Срочно'})[priority]||'Приоритет'));
  const repeat=repeatControl?.value;
  if(meta.childElementCount)smartDetails.append(meta);
  const hint=repeatHint?.(raw);
  if(!multi&&!isEditing()&&date.value&&repeatControl&&['monthly','yearly'].includes(hint)&&(repeat==='none'||repeat===hint)){
   const box=document.createElement('div');box.className='sv-task-repeat-suggestion';
   const enabled=repeat===hint;
   box.append(createText('repeat-label',enabled?'Повтор выбран':'Сэйви предлагает повтор'));
   const button=document.createElement('button');button.type='button';
   button.textContent=enabled?'Без повтора':hint==='yearly'?'Каждый год':'Каждый месяц '+Number(date.value.slice(8,10))+'-го';
   button.addEventListener('click',()=>{
    manualRepeat=true;
    repeatControl.value=enabled?'none':hint;
    if(!enabled&&hint==='yearly'){
     const event=form.querySelector('input[name="personalTaskType"][value="event"]');
     if(event)event.checked=true;
    }
    updateSmartPreview();
   });
   box.append(button);smartDetails.append(box);
  }
  if(multi&&lead)smartDetails.append(createText('notice','Напоминание появится в открытом SEYVEO.'));
  if(timeInput?.value&&!date.value)smartDetails.append(createText('notice','Укажи дату для напоминания по времени.'));
 }
 function applyPhrase(){
  const parsed=typeof readPhrase==='function'?readPhrase(title.value):null;
  const combined=proposedPlan();
  const signals=typeof readSignals==='function'?readSignals(title.value):{priority:'none',repeat:'none'};
  if(!manualDate&&(!isEditing()||parsed?.date)){
   const next=parsed?.date||combined?.date||'';
   if(date.value!==next){date.value=next;date.dispatchEvent(new Event('change',{bubbles:true}));}
  }
  if(timeInput&&!manualTime&&(!isEditing()||parsed?.time)){
   const next=parsed?.time||combined?.time||'';
   if(timeInput.value!==next){timeInput.value=next;timeInput.dispatchEvent(new Event('change',{bubbles:true}));}
  }
  const priority=document.getElementById('personalTaskPriority');
  if(priority&&!manualPriority&&(!isEditing()||signals.priority!=='none'))priority.value=signals.priority;
  const repeat=document.getElementById('personalTaskRepeat');
  if(repeat&&!manualRepeat&&(!isEditing()||signals.repeat!=='none'))repeat.value=signals.repeat;
  if(!manualLead&&!isEditing())setLead(combined?.leadMinutes||parsed?.leadMinutes||0);
  if(!isEditing()&&signals.repeat==='yearly'&&/(?:день|дня)\s+рожден(?:ия|ие)/iu.test(title.value)){
   const event=form.querySelector('input[name="personalTaskType"][value="event"]');
   if(event)event.checked=true;
  }
  updateSmartPreview();
 }
 title.addEventListener('input',event=>{if(event.isTrusted){const parsed=readPhrase?.(title.value);if(manualDate&&parsed?.date&&parsed.date!==date.value)manualDate=false;if(manualTime&&parsed?.time&&parsed.time!==timeInput?.value)manualTime=false;}sizePhrase();applyPhrase()});
 dialog.addEventListener('sv-task-ai-updated',()=>{applyPhrase();sizePhrase()});
 calendarButton?.addEventListener('click',()=>{
  title.blur();if(quickDateOpen)closeQuickWheel();setCalendarOpen(Boolean(calendarPopover?.hidden));
 });
 dialog.addEventListener('pointerdown',event=>{
  if(!calendarPopover?.hidden&&!calendarPopover.contains(event.target)&&!calendarButton?.contains(event.target)&&event.target!==calendarShade)setCalendarOpen(false);
 },true);
 dialog.addEventListener('cancel',event=>{
  if(quickDateOpen){event.preventDefault();event.stopImmediatePropagation();closeQuickWheel();return}
  if(!calendarPopover?.hidden){event.preventDefault();event.stopImmediatePropagation();setCalendarOpen(false)}
 },{capture:true});
 date.addEventListener('change',event=>{if(event.isTrusted)manualDate=true;if(manualDate)syncDatePhrase(date.value);updateSmartPreview();});
 timeInput?.addEventListener('change',event=>{if(event.isTrusted)manualTime=true;if(manualTime)syncTimePhrase(timeInput.value);updateSmartPreview();});
 document.getElementById('personalTaskPriority')?.addEventListener('change',event=>{if(event.isTrusted)manualPriority=true;updateSmartPreview();});
 document.getElementById('personalTaskRepeat')?.addEventListener('change',event=>{if(event.isTrusted||event.detail?.svMenuSelect)manualRepeat=true;updateSmartPreview();});
 for(const selector of ['input[name="personalTaskType"]','input[name="personalTaskCategory"]','#svNewTaskListChoice']){
  form.querySelectorAll(selector).forEach(control=>control.addEventListener('change',updateSmartPreview));
 }
 /* Sayvi dictation changes only the draft; the checkmark is still the writer. */
 const voiceStatus=document.getElementById('svNewTaskVoiceStatus');
 const musicButton=document.getElementById('svNewTaskMusic'),searchButton=document.getElementById('svNewTaskSearch');
 const draftReturn=document.createElement('button');draftReturn.id='svTaskSearchReturn';
 draftReturn.type='button';draftReturn.textContent='Вернуться к делу';draftReturn.hidden=true;document.body.append(draftReturn);
 let searchVisit=null;
 function restoreFromSearch(){
  const visit=searchVisit;if(!visit||visit.restoring)return;
  if(document.body.classList.contains('seyveo-browser-open')){
   window.SEYVEO_BROWSER?.close?.();
   if(visit.kind==='browser')return;
  }
  visit.restoring=true;
  const show=()=>requestAnimationFrame(()=>{
   if(searchVisit!==visit)return;
   searchVisit=null;draftReturn.hidden=true;
   if(!dialog.open)dialog.showModal();
   form.scrollTop=visit.scroll;syncMusicButton();queueKeyboardPosition();
   searchButton?.focus({preventScroll:true});
   requestAnimationFrame(()=>{if(!searchVisit)delete dialog.dataset.svTaskPlayerPreview;});
  });
  if(location.hash!==visit.route){window.addEventListener('hashchange',show,{once:true});location.hash=visit.route;}
  else show();
 }
 function suspendForSearch(kind){
  if(!dialog.open||searchVisit)return;
  searchVisit={route:location.hash,scroll:form.scrollTop,kind};
  dialog.dataset.svTaskPlayerPreview='suspending';
  dialog.close();draftReturn.hidden=false;
 }
 draftReturn.addEventListener('click',restoreFromSearch);
 document.addEventListener('seyveo:browser-close',()=>{if(searchVisit?.kind==='browser')restoreFromSearch();});
 dialog.addEventListener('sv-task-search-return',restoreFromSearch);
 searchButton?.addEventListener('click',()=>{
  const search=window.SEYVEO_GLOBAL_SEARCH;
  if(!dialog.open||!search?.open)return;
  if(search.isOpen()){search.close({restoreFocus:true});return;}
  stopVoice();closeQuickWheel(false);setCalendarOpen(false);title.blur();
  if(search.open({studioDialog:dialog,scope:'task-editor',source:searchButton,
   onNavigate:suspendForSearch,onClose:()=>{
    sheet.inert=false;
    searchButton.setAttribute('aria-expanded','false');
   }})){
   sheet.inert=true;
   searchButton.setAttribute('aria-expanded','true');
  }
 });
 let recognition=null,voiceTimer=0,playerVisit=null;
 function sayVoiceState(message,timeout=0){
  clearTimeout(voiceTimer);
  if(!voiceStatus)return;
  voiceStatus.textContent=message;voiceStatus.hidden=!message;
  if(timeout)voiceTimer=setTimeout(()=>sayVoiceState(''),timeout);
 }
 function stopVoice(){
  const rec=recognition;recognition=null;
  try{rec?.abort()}catch{}
  voiceButton?.setAttribute('aria-pressed','false');
  voiceButton?.setAttribute('aria-label','Сэйви: продиктовать дело');
  sayVoiceState('');
 }
 function applyDictation(transcript,selection){
  const before=title.value;
  const replace=selection&&before===selection.text&&selection.start!==selection.end;
  const next=replace
   ?before.slice(0,selection.start)+transcript+before.slice(selection.end)
   :[before.trim(),transcript].filter(Boolean).join(' ');
  // Preserve the text already in the draft; announce when there is no room.
  if(next.length>title.maxLength&&title.maxLength>0){
   sayVoiceState('В деле больше нет места для текста.',4500);return;
  }
  title.value=next;
  // A new spoken date or time wins over an older value in a saved task.
  // Leave the field untouched when no corresponding detail was dictated.
  const parsed=readPhrase?.(transcript);
  const plan=window.SEYVEO_TASK_SMART_PLAN?.(transcript);
  if((plan?.items?.length||0)<=1){
   if(parsed?.date){manualDate=true;date.value=parsed.date;}
   if(parsed?.time&&timeInput){manualTime=true;timeInput.value=parsed.time;}
   const lead=plan?.leadMinutes||parsed?.leadMinutes;
   if(lead){manualLead=true;setLead(lead);}
   sync();
  }
  const signals=readSignals?.(transcript);
  if(signals?.repeat&&signals.repeat!=='none'&&repeatControl){
   manualRepeat=true;repeatControl.value=signals.repeat;
  }
  title.dispatchEvent(new Event('input',{bubbles:true}));
  sayVoiceState('Добавлено в дело. Проверь и нажми галочку.',4500);
 }
 // Remember a selection before clicking Sayvi takes focus off the textarea.
 let voiceSelection=null;
 voiceButton?.addEventListener('pointerdown',()=>{
  voiceSelection=document.activeElement===title?{text:title.value,start:title.selectionStart,end:title.selectionEnd}:null;
 },{passive:true});
 voiceButton?.addEventListener('click',()=>{
  if(recognition){try{recognition.stop()}catch{stopVoice()}return;}
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Recognition){
   title.focus({preventScroll:true});
   sayVoiceState('В этом браузере можно диктовать через микрофон клавиатуры.',5000);
   return;
  }
  closeQuickWheel(false);setCalendarOpen(false);title.blur();
  const selection=voiceSelection;voiceSelection=null;
  let rec;
  try{rec=new Recognition()}catch{sayVoiceState('Диктовка недоступна.',4500);return;}
  recognition=rec;rec.lang='ru-RU';rec.interimResults=false;rec.maxAlternatives=1;
  let outcome=false;
  voiceButton.setAttribute('aria-pressed','true');
  voiceButton.setAttribute('aria-label','Сэйви: закончить диктовку');
  sayVoiceState('Сэйви слушает…');
  rec.onresult=event=>{
   if(recognition!==rec||!dialog.open||outcome)return;
   const transcript=String(event.results?.[0]?.[0]?.transcript||'').trim();
   if(transcript){outcome=true;applyDictation(transcript,selection);}
  };
  rec.onerror=event=>{
   if(recognition!==rec||!dialog.open||outcome)return;
   outcome=true;
   sayVoiceState(event.error==='not-allowed'||event.error==='service-not-allowed'
    ?'Разреши доступ к микрофону или введи текст вручную.'
    :'Сэйви не расслышала. Попробуй ещё раз.',4500);
  };
  rec.onend=()=>{
   if(recognition!==rec)return;
   recognition=null;voiceButton.setAttribute('aria-pressed','false');
   voiceButton.setAttribute('aria-label','Сэйви: продиктовать дело');
   if(!outcome)sayVoiceState('Не удалось записать речь. Можно попробовать ещё раз.',4500);
  };
  try{rec.start()}catch{stopVoice();sayVoiceState('Диктовка недоступна.',4500)}
 });
 const audio=document.getElementById('sayviMusicAudio');
 function syncMusicButton(){
  if(!musicButton)return;
  const playing=window.SEYVEO_MUSIC?.state?.().playing||
   Boolean(audio?.currentSrc&&!audio.paused&&!audio.ended&&!audio.error);
  musicButton.hidden=!playing;
 }
 for(const event of ['play','playing','pause','ended','emptied','error'])audio?.addEventListener(event,syncMusicButton);
 document.addEventListener('seyveo:music-state',syncMusicButton);
 function restoreTaskAfterPlayer(){
  const visit=playerVisit;if(!visit||visit.restoring)return;
  visit.restoring=true;
  // Route rendering, including its hashchange handlers, settles first.
  requestAnimationFrame(()=>{
   if(playerVisit!==visit)return;
   playerVisit=null;
   if(!dialog.open)dialog.showModal();
   form.scrollTop=visit.scroll;
   syncMusicButton();queueKeyboardPosition();
   (musicButton&&!musicButton.hidden?musicButton:voiceButton)?.focus({preventScroll:true});
   requestAnimationFrame(()=>{if(!playerVisit)delete dialog.dataset.svTaskPlayerPreview;});
  });
 }
 // Treat the player as a visit, not as dismissing the task. Reuse the
 // same live DOM and local draft so selected files and places survive.
 dialog.addEventListener('close',event=>{
  if(dialog.dataset.svTaskPlayerPreview==='suspending'){
   event.stopImmediatePropagation();
   dialog.dataset.svTaskPlayerPreview='away';
   if(playerVisit?.returnRequested)restoreTaskAfterPlayer();
  }
 },{capture:true});
 function requestPlayerReturn(){
  if(!playerVisit)return;
  if(dialog.dataset.svTaskPlayerPreview==='suspending')playerVisit.returnRequested=true;
  else restoreTaskAfterPlayer();
 }
 window.addEventListener('seyveo:shared-player-return',requestPlayerReturn);
 window.addEventListener('hashchange',()=>{
  if(!playerVisit)return;
  const route=location.hash||'#home';
  if(route!=='#home'&&route!=='#sayvi-music')requestPlayerReturn();
  else if(route===playerVisit.origin&&playerVisit.origin!=='#home')requestPlayerReturn();
 });
 musicButton?.addEventListener('click',()=>{
  const player=window.SEYVEO_HOME_MUSIC_WHEEL;
  if(playerVisit||!dialog.open||musicButton.hidden||!player?.open)return;
  stopVoice();closeQuickWheel(false);setCalendarOpen(false);
  playerVisit={origin:location.hash||'#home',scroll:form.scrollTop};
  dialog.dataset.svTaskPlayerPreview='suspending';
  dialog.close();
  try{if(!player.open())requestPlayerReturn()}catch{requestPlayerReturn()}
 });
 syncMusicButton();
 date.addEventListener('change',sync);
 hasDate.addEventListener('change',()=>{
  manualDate=true;
  if(!hasDate.checked)date.value='';
  else date.value=today();
  date.dispatchEvent(new Event('change',{bubbles:true}));
 });
 document.getElementById('svNewTaskPrevMonth')?.addEventListener('click',()=>{
  moveCalendarMonth(-1);
 });
 document.getElementById('svNewTaskNextMonth')?.addEventListener('click',()=>{
  moveCalendarMonth(1);
 });
 /* On phones the month is navigated by a horizontal finger swipe.
    Vertical gestures still scroll the task editor normally. */
 const calendarSurface=dialog.querySelector('.sv-new-task-calendar');
 let calendarTouch=null,lastCalendarSwipe=0;
 calendarSurface?.addEventListener('touchstart',event=>{
  if(calendarPopover?.hidden||event.touches.length!==1){calendarTouch=null;return}
  const point=event.touches[0];
  calendarTouch={id:point.identifier,x:point.clientX,y:point.clientY,time:Date.now()};
 },{passive:true});
 calendarSurface?.addEventListener('touchend',event=>{
  if(!calendarTouch)return;
  const start=calendarTouch;calendarTouch=null;
  if(calendarPopover?.hidden)return;
  const point=Array.from(event.changedTouches).find(p=>p.identifier===start.id);
  if(!point)return;
  const dx=point.clientX-start.x,dy=point.clientY-start.y;
  if(Math.abs(dx)<42||Math.abs(dx)<Math.abs(dy)*1.4||Date.now()-start.time>1400)return;
  lastCalendarSwipe=Date.now();moveCalendarMonth(dx<0?1:-1);
  event.preventDefault();
 },{passive:false});
 calendarSurface?.addEventListener('click',event=>{
  if(Date.now()-lastCalendarSwipe<450){event.preventDefault();event.stopPropagation()}
 },true);
 calendarSurface?.addEventListener('touchcancel',()=>{calendarTouch=null},{passive:true});
 for(const name of ['seyveo:tasks-changed','seyveo:personal-tasks-changed','seyveo:calendar-changed']){
  window.addEventListener(name,()=>{if(dialog.open){if(!calendarPopover?.hidden){renderDayAgenda(previewDate||date.value||today());draw()}updateSmartPreview()}});
 }
 const observer=new MutationObserver(()=>{
  if(!dialog.open)return;
  if(dialog.dataset.svTaskPlayerPreview){syncMusicButton();return;}
  syncMusicButton();
  manualDate=Boolean(dialog.dataset.svCalendarDate);manualTime=false;manualPriority=false;manualRepeat=false;manualLead=false;quickDateOpen=false;
  setCalendarOpen(false);closeQuickWheel(false);
  queueKeyboardPosition();
  date.dispatchEvent(new Event('change',{bubbles:true}));
  sizePhrase();
  updateSmartPreview();
 });
 observer.observe(dialog,{attributes:true,attributeFilter:['open']});
 window.addEventListener('seyveo:task-place-updated',()=>{if(dialog.open)updateSmartPreview()});
 dialog.addEventListener('sv-task-editor-sync',()=>{
  if(dialog.dataset.svCalendarDate)manualDate=true;
  sync();updateSmartPreview();sizePhrase();
 });
 dialog.addEventListener('close',()=>{
  delete dialog.dataset.svCalendarDate;
  manualLead=false;setLead(0);
  stopVoice();
  setCalendarOpen(false);
  if(keyboardFrame){cancelAnimationFrame(keyboardFrame);keyboardFrame=0}
  lastKeyboardInset=-1;
  sheet?.style.removeProperty('--sv-task-keyboard-inset');
  sheet?.classList.remove('sv-task-keyboard-visible','sv-task-keyboard-compact');
  closeQuickWheel(false);
  title.style.height='';title.style.overflowY='';
  if(mirrorFrame){cancelAnimationFrame(mirrorFrame);mirrorFrame=0}
  phraseMirror.hidden=true;clearPhrase.hidden=true;composing=false;
  titleCapsule?.classList.remove('sv-task-phrase-colored','sv-task-has-clear');
  mainSection?.querySelectorAll('.sv-task-manual-extra-row').forEach(row=>row.remove());
  categoryOverrides.clear();categorySource='';
  form.scrollTop=0;
 });
 window.SEYVEO_TASK_SCREEN=Object.freeze({version:12,sync,setLead,titleForSave:()=>window.SEYVEO_TASK_PLACE_EDITOR?.compactTitle?.(effectiveTitle(),true)||effectiveTitle(),draftsForSave,needsReview:batchNeedsReview});
})();
