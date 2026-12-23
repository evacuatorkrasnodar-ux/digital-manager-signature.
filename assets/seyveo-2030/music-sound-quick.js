/* Compact view of the existing Adaptive Sound controls. No DSP changes. */
(()=>{
 'use strict';
 const d=document,get=id=>d.getElementById(id);
 const dialog=get('svSmartMusicSheet'),body=get('svSmartMusicBody'),close=get('svSmartMusicClose');
 if(!dialog||!body||!close)return;
 let activeModes=null,switcher=null,stateLabel=null,detail=null,metrics=null,info=null;
 const text=(node,value)=>{if(node&&node.textContent!==value)node.textContent=value};
 function update(){
  if(!dialog.open||dialog.dataset.musicSheet!=='sound'||!switcher)return;
  const adaptive=get('svModeAdaptive'),pure=get('svModePure'),s=window.SEYVEO_ADAPTIVE_SOUND?.state?.();
  const on=!!s&&!(s.musicPure??s.pure);
  switcher.disabled=!s||!adaptive||!pure||adaptive.disabled||pure.disabled;
  switcher.setAttribute('aria-checked',String(on));
  const phase=s?.phase;
  const labels={pure:'Исходная громкость',waiting:'Ожидание записи',analysing:'Анализ записи…',limited:'Запись без коррекции',unsupported:'Недоступно на устройстве',idle:'Готов к музыке'};
  const correction=phase==='active'?(Number(s.attenuationDb)<0?'Коррекция '+s.attenuationDb+' дБ':'Коррекция не нужна'):(labels[phase]||'Движок недоступен');
  text(stateLabel,s?.scope==='studio'?'Профиль студии · '+correction:correction);
  text(switcher.querySelector('small'),s?.scope==='studio'?'Для обычного плеера':'Коррекция громкости');
  const measured=Number.isFinite(s?.lufs)&&Number.isFinite(s?.peakDb);
  metrics.hidden=!measured;if(measured)text(metrics,'Громкость '+s.lufs.toFixed(1)+' LUFS · пик '+s.peakDb.toFixed(1)+' dBFS');
 }
 function sync(){
  const modes=get('svAdaptiveModes');
  if(!dialog.open||dialog.dataset.musicSheet!=='sound'||!modes||!body.contains(modes)){
   info?.remove();activeModes=null;switcher=null;return;
  }
  if(activeModes!==modes){
   activeModes=modes;info?.remove();
   // Keep the native mode buttons in DOM: their existing handlers and state
   // remain authoritative. The single switch calls the real selected action.
   switcher=d.createElement('button');switcher.type='button';switcher.id='svSoundQuickSwitch';
   switcher.setAttribute('role','switch');switcher.setAttribute('aria-label','Адаптивный звук');switcher.setAttribute('aria-checked','false');
   switcher.innerHTML='<span><strong>Адаптивный звук</strong><small>Коррекция громкости</small></span><i aria-hidden="true"></i>';
   switcher.addEventListener('click',()=>{(switcher.getAttribute('aria-checked')==='true'?get('svModePure'):get('svModeAdaptive'))?.click();update()});
   modes.before(switcher);
   stateLabel=d.createElement('p');stateLabel.id='svSoundQuickState';stateLabel.setAttribute('role','status');
   switcher.after(stateLabel);
   const source=get('svAdaptiveSourceQuality');if(source)stateLabel.after(source);
   // Explanations and source caveat are still available, without crowding the controls.
   detail=d.createElement('section');detail.id='svSoundQuickInfoPanel';detail.hidden=true;
   detail.innerHTML='<p>Adaptive Sound мягко корректирует громкость и учитывает измеренные пики. Когда он выключен, громкость исходной записи не корректируется. Adaptive Mix работает независимо.</p><p>Профиль Студии звука имеет собственную нормализацию. Радио и неподдерживаемые записи не корректируются.</p><p>Формат и частота относятся к источнику, а не к выходу Bluetooth или ЦАП.</p>';
   metrics=d.createElement('p');metrics.hidden=true;detail.append(metrics);body.append(detail);
   info=d.createElement('button');info.type='button';info.id='svSoundQuickInfo';
   info.setAttribute('aria-label','О звучании');info.setAttribute('aria-expanded','false');info.setAttribute('aria-controls',detail.id);
   info.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.5" r=".7" fill="currentColor" stroke="none"/></svg>';
   info.onclick=()=>{detail.hidden=!detail.hidden;info.setAttribute('aria-expanded',String(!detail.hidden))};
   close.before(info);
   // The old passive diagnostic entry now lives inside the Studio.
   for(const link of body.querySelectorAll('.sv-sound-lab-link')){
    if(link.textContent.trim()==='Диагностика звука')link.setAttribute('data-sv-legacy-diagnostic','');
   }
  }
  update();
 }
 new MutationObserver(sync).observe(dialog,{attributes:true,attributeFilter:['open','data-music-sheet']});
 new MutationObserver(sync).observe(body,{childList:true});
 d.addEventListener('seyveo:adaptive-sound',update);
 d.addEventListener('seyveo:music-state',update);
 dialog.addEventListener('close',sync);
 // Do not surface the old product-name shorthand when normalization is off.
 // The actual Pure/Adaptive engine mode and persisted preferences stay unchanged.
 for(const id of ['svAdaptiveQuickName','svNowAdaptiveSoundState']){
  const label=get(id);if(!label)continue;
  const rename=()=>{if(label.textContent==='Pure Sound')label.textContent='Без коррекции'};
  new MutationObserver(rename).observe(label,{childList:true});
  rename();
 }
 sync();

 // Passive technical report uses the original module, and is restored to
 // Management on close. It is not a new audio graph or measurement.
 let report=null,reportHost=null;
 function openDiagnostics(){
  const engine=window.SEYVEO_SOUND_LAB;
  if(!engine?.mountInPlayer)return;
  if(!report){
   report=d.createElement('dialog');report.id='svStudioPlaybackDiagnostics';report.setAttribute('aria-labelledby','svStudioPlaybackDiagnosticsTitle');
   report.innerHTML='<header><strong id="svStudioPlaybackDiagnosticsTitle">Диагностика звука</strong><button type="button" aria-label="Закрыть диагностику"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header><div class="sv-studio-diagnostic-body"></div>';
   reportHost=report.querySelector('.sv-studio-diagnostic-body');
   report.querySelector('button').onclick=()=>report.close();report.addEventListener('click',e=>{if(e.target===report)report.close()});
   report.addEventListener('close',()=>engine.restore?.());
   get('svSoundLabDialog')?.addEventListener('close',()=>{if(report.open)report.close()});
   d.body.append(report);
  }
  if(report.open)return;
  report.showModal();if(!engine.mountInPlayer(reportHost))report.close();
 }
 // Mirror the existing persistent playback switch; never create a second DSP mode.
 let profileControl=null,profileLink=null;
 const profileNative=()=>get('svNowSoundLabSwitch');
 function paintProfile(){
  const native=profileNative();if(!profileControl||!profileLink?.isConnected||!native)return;
  const enabled=native.getAttribute('aria-checked')==='true',state=window.SEYVEO_MUSIC?.state?.(),active=window.SEYVEO_MOBILE_AUDIO?.studioActive?.();
  profileControl.setAttribute('aria-checked',String(enabled));profileControl.disabled=!!native.disabled;
  profileControl.title=enabled?'Выключить профиль в плеере':'Включить профиль в плеере';
  const status=enabled?(state?.source==='radio'?'Радио · без обработки':state?.source==='remote-pc'?'ПК · без местного DSP':active?'Включён · звук настроен':state?.playing?'Включён · ожидание аудио':'Включён · готов'):'Выключен · настройки сохранены';
  const caption=profileLink.querySelector('small');
  text(caption,enabled?status.replace('звук настроен','настроен').replace('ожидание аудио','ожидание'):'Выключен');
  if(caption)caption.title=status;
  profileLink.setAttribute('aria-label','Profile Lab — профессиональная настройка звука. '+status);
 }
 const nativeProfile=profileNative();
 if(nativeProfile)new MutationObserver(paintProfile).observe(nativeProfile,{attributes:true,attributeFilter:['aria-checked','disabled']});
 d.addEventListener('seyveo:audio-route',paintProfile);
 d.addEventListener('seyveo:music-state',paintProfile);
 d.addEventListener('seyveo:studio-ready',event=>{
  const root=event.detail,quick=root?.querySelector?.('.sv-quick-studio-body');
  if(!quick)return;
  // Relocate the native console button, preserving its original onclick,
  // focus handling and Studio session (no second entry or audio lifecycle).
  const profile=root.querySelector('[data-studio-advanced]'),adaptive=quick.querySelector('[data-studio-adaptive]');
  if(profile&&adaptive&&!profile.hasAttribute('data-profile-lab')){
   profile.setAttribute('data-profile-lab','');
   profile.setAttribute('aria-label','Profile Lab — профессиональная настройка звука');
   profile.removeAttribute('title');
   profile.style.setProperty('color','var(--qs-ink)','important');
   profile.innerHTML='<svg class="sv-profile-lab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M5 3v6m0 4v8M12 3v11m0 4v3M19 3v3m0 4v11"/><rect x="3" y="9" width="4" height="4" rx="1"/><rect x="10" y="14" width="4" height="4" rx="1"/><rect x="17" y="6" width="4" height="4" rx="1"/></svg><span><strong>Profile Lab</strong><small>Профессиональная настройка звука</small></span><svg class="sv-profile-lab-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
   const row=d.createElement('div');row.className='sv-profile-lab-row';
   const control=d.createElement('button');control.type='button';control.setAttribute('data-studio-profile-switch','');
   control.setAttribute('role','switch');control.setAttribute('aria-label','Применять профиль звука в плеере');control.setAttribute('aria-checked','false');
   control.innerHTML='<i aria-hidden="true"></i>';
   control.addEventListener('click',()=>{profileNative()?.click();paintProfile()});
   adaptive.after(row);row.append(profile,control);profileControl=control;profileLink=profile;paintProfile();
  }
  // The passive technical report is available alongside the native
  // sound check in Profile Lab's Sayvi panel; the management entry remains.
  const diagnostic=root.querySelector('.sv-lab-diagnostic-action:not([data-studio-diagnostic])');
  if(!diagnostic||root.querySelector('[data-studio-diagnostic]')||!window.SEYVEO_SOUND_LAB?.mountInPlayer)return;
  const button=d.createElement('button');button.type='button';button.className='sv-lab-diagnostic-action';
  button.setAttribute('data-studio-diagnostic','');button.textContent='Технический отчёт';button.onclick=openDiagnostics;
  diagnostic.after(button);
 });
})();
