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
 d.addEventListener('seyveo:studio-ready',event=>{
  const root=event.detail,quick=root?.querySelector?.('.sv-quick-studio-body');
  if(!quick||quick.querySelector('[data-studio-diagnostic]')||!window.SEYVEO_SOUND_LAB?.mountInPlayer)return;
  const button=d.createElement('button');button.type='button';button.setAttribute('data-studio-diagnostic','');button.textContent='Диагностика звука ›';button.onclick=openDiagnostics;
  const adaptive=quick.querySelector('[data-studio-adaptive]');if(adaptive)adaptive.after(button);else quick.append(button);
  const style=d.createElement('style');style.textContent=':host .sv-quick-studio [data-studio-diagnostic]{display:block!important;width:100%!important;min-height:44px!important;margin:2px 0 0!important;padding:4px 0!important;background:transparent!important;box-shadow:none!important;border:0!important;color:var(--qs-muted)!important;text-align:left!important;font-size:13px!important;font-weight:500!important}';root.append(style);
 });
})();
