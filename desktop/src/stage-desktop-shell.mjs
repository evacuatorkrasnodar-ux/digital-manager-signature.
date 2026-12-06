import {cp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {stageRuntime} from './stage-signature-runtime.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
export function stageDesktopRuntime(source){
 let s=stageRuntime(source);
 const replace=(from,to)=>{if(!s.includes(from))throw new Error('Desktop hook missing: '+from.slice(0,80));s=s.replace(from,to);};
 replace("https://cdnjs.cloudflare.com/ajax/libs/model-viewer/3.5.0/model-viewer.min.js","assets/vendor/model-viewer.min.js");
 replace("f+' Hz',-12,12,1,()=>values[i]","f+' Hz',-6,6,1,()=>values[i]");
 replace("['gain','Усиление',-12,12,.1]","['gain','Усиление',-6,6,.1]");
 replace("['−12 dB','+12 dB']","['−6 dB','+6 dB']");
 replace("['+12','+6','0','−6','−12']","['+6','+3','0','−3','−6']");
 replace("input.min='-12';input.max='12';input.step='.1'","input.min='-6';input.max='6';input.step='.1'");
 replace("(12-24*clamp((e.clientY-r.top)/r.height,0,1))*10)/10,-12,12","(6-12*clamp((e.clientY-r.top)/r.height,0,1))*10)/10,-6,6");
 replace("v=clamp(Number(input.value),-12,12)","v=clamp(Number(input.value),-6,6)");
 replace("((gain+12)/24*100)","((gain+6)/12*100)");
 replace("clamp(Math.round(value*10)/10,-12,12)","clamp(Math.round(value*10)/10,-6,6)");
 replace("function apply(){syncLabSharedVolume(true);","function apply(){values=values.map(v=>clamp(v,-6,6));studio31Manual.forEach(b=>b.gain=clamp(b.gain,-6,6));syncLabSharedVolume(true);");
 replace("function updateTime(){","function updateTime(){if(nativeDesktopSpectrum){syncNativeDesktopPlayer();return;}");
 replace("function syncPlayerIcon(){const paused=audio.paused;","function syncPlayerIcon(){const paused=nativeDesktopSpectrum?nativeDesktopSpectrum.paused:audio.paused;");
 replace("function syncLabTrackArtwork(){","function syncLabTrackArtwork(){if(nativeDesktopSpectrum){syncNativeDesktopPlayer();return;}");
 replace("const factOrder=[$('rate'),meterOutputs[0],proFields[0],meterOutputs[1],proFields[1],$('peak'),$('clip'),$('headroom'),proFields[2],proFields[3]];","const factOrder=[$('rate'),meterOutputs[0],proFields[0],meterOutputs[1],proFields[1],$('peak'),$('clip'),$('headroom'),proFields[2],proFields[3]];nativeFactOutputs=factOrder;");
 replace("let garageThumbRunning=false,garageThumbEpoch=0,garageThumbCancel=null;","let garageThumbRunning=false,garageThumbEpoch=0,garageThumbCancel=null,desktopGarageSuspended=false;");
 replace("  // Avoid a second full decoded vehicle while the desktop showroom is open.\n  if(ngDesktop.matches&&ngVisible()&&ngViewer)return;\n  garageThumbRunning=true;const epoch=garageThumbEpoch;","  // Generate only missing previews, serially, with the showroom released.\n  if(!Object.keys(localCarModels).some(id=>!hasGarageThumb(id)&&!garageThumbFailed.has(id)))return;\n  garageThumbRunning=true;const epoch=garageThumbEpoch;\n  if(ngDesktop.matches&&ngVisible()){desktopGarageSuspended=true;if(ngViewer||ngKey)ngDispose();}");
 replace("  finally{garageThumbRunning=false;if(!garageCatalogLayer.hidden&&epoch!==garageThumbEpoch)queueGarageThumbs()}","  finally{garageThumbRunning=false;if(!garageCatalogLayer.hidden&&epoch!==garageThumbEpoch)queueGarageThumbs();if(!garageThumbRunning&&desktopGarageSuspended){desktopGarageSuspended=false;void ngRefresh();}}");
 replace(" async function ngRefresh(){\n  newGarage.hidden=!ngVisible();"," async function ngRefresh(){\n  if(desktopGarageSuspended)return;\n  newGarage.hidden=!ngVisible();");
 replace("resetMenu.append(bandReset,reset,studioReset,studioUndo,studioRedo,studioHistoryStatus);","const resetLabel=document.createElement('span'),historyLabel=document.createElement('span');\n resetLabel.className=historyLabel.className='sv-menu-group-caption';resetLabel.textContent='Сброс';historyLabel.textContent='История';\n studioReset.innerHTML=labPlayerIcon('<path d=\"M4 10a8 8 0 1 1 2 7M4 4v6h6\"/>')+'<span>Весь звук</span>';\n resetMenu.append(resetLabel,bandReset,reset,studioReset,historyLabel,studioUndo,studioRedo,studioHistoryStatus);");
 replace(".sv-lab-glass-select-menu,.sv-eq-reset-menu,.sv-studio-car-menu,.sv-acoustic-menu,.sv-acoustic-menu-panel):not([hidden]){\n  background:var(--sv-cold-white-face)",".sv-lab-glass-select-menu,.sv-studio-car-menu,.sv-acoustic-menu,.sv-acoustic-menu-panel):not([hidden]){\n  background:var(--sv-cold-white-face)");
 replace("border-bottom:1px solid rgba(33,109,104,.13)!important;border-radius:0!important;background:transparent!important;background-image:none!important;box-shadow:none!important;color:#26343e!important;","border-bottom:0!important;border-radius:11px!important;background:transparent!important;background-image:none!important;box-shadow:none!important;color:#26343e!important;");
 replace(" :host([data-sv-lab-layout]) .sv-eq-reset-menu>button:disabled"," :host([data-sv-lab-layout]) .sv-eq-reset-menu:not([hidden]){border:0!important;background:transparent!important;background-image:none!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;}\n :host([data-sv-lab-layout]) .sv-eq-reset-menu>.sv-menu-group-caption{display:block;color:#63727d!important;font-size:11px!important;font-weight:550!important;line-height:16px!important;padding:4px 8px 0!important;}\n :host([data-sv-lab-layout]) .sv-eq-reset-menu>.sv-menu-group-caption:not(:first-child){border-top:1px solid rgba(134,146,156,.16);margin-top:5px;padding-top:8px!important;}\n :host([data-sv-lab-layout]) .sv-eq-reset-menu>button:not(:disabled):active{background:rgba(134,146,156,.10)!important;box-shadow:inset 0 1px 3px rgba(28,38,48,.12)!important;transform:none!important;}\n :host([data-sv-lab-layout]) .sv-eq-reset-menu>button:disabled");
 replace(" :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-responsive[data-environment] .sv-lab-column :is(.sv-studio31-selector,.sv-spatial-segments,.sv-studio-monitor-strip,.sv-peq-ab),"," :host(#svSoundLabFrame[data-sv-lab-layout]) #svLabHelpPopover:has(.sv-eq-reset-menu:not([hidden])){\n  border-radius:24px!important;padding:8px 12px 12px!important;\n }\n :host(#svSoundLabFrame[data-sv-lab-layout]) #svLabHelpPopover:has(.sv-eq-reset-menu:not([hidden])) .sv-lab-help-text{display:none!important;}\n :host(#svSoundLabFrame[data-sv-lab-layout]) #svLabHelpPopover .sv-lab-help-close{color:#53616a!important;background:transparent!important;box-shadow:none!important;border:0!important;}\n :host(#svSoundLabFrame[data-sv-lab-layout]) :is(.sv-garage-floating-menu,.sv-lab-glass-select-menu,.sv-lab-source-flyout,.sv-studio-car-menu) > button:not(:disabled):active{box-shadow:inset 0 1px 3px rgba(28,38,48,.12)!important;transform:none!important;}\n :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-responsive[data-environment] .sv-lab-column :is(.sv-studio31-selector,.sv-spatial-segments,.sv-studio-monitor-strip,.sv-peq-ab),");
 replace("const queueClose=labPlayerButton('Закрыть очередь','<path d=\"m6 9 6 6 6-6\"/>');","const queueClose=labPlayerButton('Закрыть очередь','<path d=\"M2 12h20\"/>');");
 replace("const volumeClose=labPlayerButton('Закрыть управление громкостью','<path d=\"m6 9 6 6 6-6\"/>');","const volumeClose=labPlayerButton('Закрыть управление громкостью','<path d=\"M2 12h20\"/>');");
 replace("`;labRoot.append(queueSurfaceFinish);","\n @layer svApprovedGlass {\n :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-floating-queue .sv-lab-player-icon,\n :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-floating-queue .sv-lab-player-icon:is(:hover,:active,[aria-pressed=true],[aria-expanded=true]){\n  position:relative!important;background:transparent!important;background-image:none!important;border:0!important;box-shadow:none!important;transform:none!important;scale:1!important;filter:none!important;animation:none!important;\n }\n :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-floating-queue .sv-lab-player-icon:not(:disabled){color:#34434d!important;opacity:1!important;}\n :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-floating-queue .sv-lab-player-icon:not(:disabled) svg{color:inherit!important;stroke:currentColor!important;}\n :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-floating-queue .sv-lab-player-icon:disabled{opacity:.30!important;}\n :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-floating-queue :is(.sv-lab-more-actions,.sv-lab-player-volume) .sv-lab-player-icon:not(:disabled):is([aria-pressed=true],[aria-expanded=true]){color:#216d68!important;}\n :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-floating-queue :is(.sv-lab-more-actions,.sv-lab-player-volume) .sv-lab-player-icon:not(:disabled):is([aria-pressed=true],[aria-expanded=true])::after{content:''!important;display:block!important;position:absolute;bottom:4px;left:calc(50% - 2px);width:4px;height:4px;border-radius:50%;background:currentColor!important;box-shadow:none!important;pointer-events:none;}\n :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-floating-queue .sv-lab-player-icon:focus-visible{outline:2px solid #216d68!important;outline-offset:-3px!important;}\n :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-floating-queue .sv-lab-queue-head{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:0!important;}\n :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-floating-queue .sv-lab-queue-close{order:-1;}\n :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-floating-queue .sv-lab-volume-close{order:-2;}\n :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-floating-queue :is(.sv-lab-queue-close,.sv-lab-volume-close):not([hidden]){display:grid!important;place-items:center!important;align-self:center!important;flex:0 0 32px!important;width:64px!important;min-width:64px!important;height:32px!important;min-height:32px!important;max-height:32px!important;margin:0 auto!important;padding:0!important;border-radius:16px!important;}\n :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-floating-queue .sv-lab-player-volume .sv-lab-volume-close{flex:1 0 100%!important;width:100%!important;max-width:none!important;}\n :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-floating-queue :is(.sv-lab-queue-close,.sv-lab-volume-close)>svg{width:36px!important;height:12px!important;min-width:36px!important;max-width:36px!important;stroke-width:2.5!important;color:#9da7ad!important;stroke:currentColor!important;}\n :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-floating-queue .sv-lab-player-queue:not([hidden])+.sv-lab-player-volume .sv-lab-volume-close{display:none!important;}\n }\n`;labRoot.append(queueSurfaceFinish);");
 const seed="async function seedDesktopGarage(){\n const marker='__seyveo_desktop_seed_v1';\n if(await garageOp('readonly',store=>store.get(marker)))return;\n const response=await fetch('assets/default-garage/manifest.json',{cache:'no-store'});\n if(!response.ok)return;\n const manifest=await response.json();\n if(manifest.version===1&&Array.isArray(manifest.entries)&&manifest.entries.length===0)return;\n if(manifest.version!==1||!Array.isArray(manifest.entries)||manifest.entries.length!==3)throw Error('Неверный встроенный гараж');\n const keys=await garageOp('readonly',store=>store.getAllKeys()),records=[],seen=new Set();\n for(const e of manifest.entries){\n  if(!garageValidSlot(e.slot)||seen.has(e.slot)||typeof e.name!=='string'||typeof e.credit!=='string'||!/^[-a-z0-9]+\\.glb$/.test(e.file)||!Number.isInteger(e.size)||e.size<20||e.size>100*1024*1024)throw Error('Неверная встроенная модель');\n  seen.add(e.slot);if(keys.includes(e.slot))continue;\n  const r=await fetch('assets/default-garage/'+e.file);if(!r.ok)throw Error('Встроенная модель недоступна');\n  const file=await r.blob();if(file.size!==e.size)throw Error('Размер встроенной модели не совпадает');\n  await validateTransferGLB(file);records.push({slot:e.slot,name:e.name,credit:e.credit,file});\n }\n const db=await openGarage();\n await new Promise((resolve,reject)=>{\n  const tx=db.transaction('models','readwrite'),store=tx.objectStore('models');\n  const check=store.get(marker);\n  check.onsuccess=()=>{if(check.result)return;\n   for(const record of records){const exists=store.get(record.slot);exists.onsuccess=()=>{if(!exists.result)store.put({name:record.name,credit:record.credit,file:record.file},record.slot)}}\n   store.put({version:1},marker);\n  };\n  tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Перенос отменён'));\n });\n}\n";
 replace("async function restoreGarage(){",seed+"async function restoreGarage(){\n try{await seedDesktopGarage()}catch(e){console.warn('Встроенный гараж:',e)}");
  const hook='function paintScope(data){';
 if(s.split(hook).length!==2)throw new Error('Scope hook changed; audit actual runtime');
 const registration='Object.defineProperty(labRoot.host,"seyveoReadNativeSignature",{value:nativeSignatureSnapshot,configurable:true});';
 if(s.split(registration).length!==2)throw new Error('Native snapshot hook missing');
 s=s.replace(registration,registration+`
 let nativeDesktopSpectrum=null,nativeFactOutputs=null;
 Object.defineProperty(labRoot.host,"seyveoPresentNativeSpectrum",{configurable:true,value:value=>{
   nativeDesktopSpectrum=value;
   syncNativeDesktopPlayer();syncNativeDesktopFacts();
   if(isOpen()&&mode==='spectrum')paintScope(null);
   const target=$('modeNote');
   if(target&&value&&mode==='spectrum')target.textContent='Windows DSP · цифровой FFT · профиль '+value.applied+'/'+value.requested+(value.warnings?.length?' · '+value.warnings.join('; '):'');
   else if(target&&!value&&mode==='spectrum')target.textContent='Спектр · Web Audio';
 }});
 function syncNativeDesktopPlayer(){
   const p=nativeDesktopSpectrum;
   if(!p){syncPlayerIcon();return;}
   trackName.classList.remove('sv-lab-player-brand');
   trackName.textContent=p.track||'Локальная музыка';headerSubtitle.textContent=p.paused?'Пауза · Windows DSP':'Windows DSP';
   trackArtwork.style.setProperty('display','grid','important');
   syncPlayerIcon();
   seek.disabled=true;seek.value=p.duration>0?Math.round(p.position/p.duration*1000):0;
   seek.style.setProperty('--lab-progress',(seek.value/10)+'%');time.textContent=fmt(p.position)+' / '+fmt(p.duration);
   seek.title='Положение декодера; перемотка пока не подключена';
 }
 function syncNativeDesktopFacts(){
   const p=nativeDesktopSpectrum,f=nativeFactOutputs;if(!p||!f)return;
   const val=v=>Number.isFinite(v)?v.toFixed(1)+' dBFS':'—';
   const peak=v=>Number.isFinite(v)&&v>0?20*Math.log10(v):null;
   const l=p.paused?null:peak(p.peaks?.left),r=p.paused?null:peak(p.peaks?.right);
   const max=l===null?r:r===null?l:Math.max(l,r);
   const values=[(p.sampleRate/1000).toFixed(1)+' кГц','—',p.paused?'—':val(p.meter?.afterDb),'—',p.paused?'—':val(peak(p.peaks?.input)),val(max),p.paused?'—':'Нет пика 0 dBFS','−12 dB',p.paused?'—':Number.isFinite(p.reduction)?p.reduction.toFixed(1)+' dB':'—',p.paused?'—':Number.isFinite(p.peaks?.correlation)?p.peaks.correlation.toFixed(2):'—'];
   f.forEach((node,i)=>{if(node&&node.textContent!==values[i])node.textContent=values[i]});
   const rows=labRoot.querySelectorAll('.sv-peq-stereo-meter>div');
   [l,r].forEach((v,i)=>{const row=rows[i];if(!row)return;row.querySelector('output').textContent=val(v);row.querySelector('i').style.width=(Number.isFinite(v)?clamp((v+60)/60,0,1)*100:0)+'%';});
 }
 function paintNativeDesktopSpectrum(){
   const {x,w,h}=canvas('scope');x.clearRect(0,0,w,h);
   const left=35,right=w-12,top=13,bottom=h-23,span=right-left,height=bottom-top;
   if(span<=0||height<=0)return;
   x.fillStyle='#fff';x.fillRect(0,0,w,h);x.font='10px system-ui';x.textAlign='right';
   for(const db of [0,-25,-50,-75,-100]){
     const y=bottom-(db+100)/100*height;
     x.strokeStyle='rgba(46,70,69,.12)';x.beginPath();x.moveTo(left,y);x.lineTo(right,y);x.stroke();
     x.fillStyle='#50635f';x.fillText(String(db),left-5,y+3);
   }
   const bands=nativeDesktopSpectrum.bands,bw=span/bands.length;
   const bars=bands.map((b,i)=>[left+(i+.5)*bw,nativeDesktopSpectrum.paused||b.db===null?0:clamp((b.db+100)/100,0,1)*height]);
   svPaintLiquidSpectrum(x,bars,bottom,bw,height);
   x.fillStyle='#50635f';x.textAlign='center';
   bands.forEach((b,i)=>{if(i%5===0||i===30)x.fillText(b.hz>=1000?b.hz/1000+'k':String(b.hz),left+(i+.5)*bw,bottom+15);});
 }
 `);
 replace(" studioPerfCost=studioPerfCost*.85+(performance.now()-tickStart)*.15;"," if(nativeDesktopSpectrum){syncNativeDesktopFacts();syncNativeDesktopPlayer();}studioPerfCost=studioPerfCost*.85+(performance.now()-tickStart)*.15;");
 return s.replace(hook,hook+"if(nativeDesktopSpectrum&&mode==='spectrum'){paintNativeDesktopSpectrum();return;}");
}
// The page contains literal </body></html> inside a note-printing JS string.
 // Insert only before the final document closing tags, never inside a script.
export function stageDesktopIndex(html){
 const end=/<\/body>\s*<\/html>\s*$/i.exec(html);
 if(!end||html.includes('src="desktop-native-ui.mjs"'))throw new Error('Index entry changed or already staged');
 return html.slice(0,end.index)+'<script type="module" src="desktop-native-ui.mjs"></script>\n'+html.slice(end.index);
}
export async function stageDesktop(){
 const dest=resolve(root,'desktop/staging/web');
 await rm(dest,{recursive:true,force:true});await mkdir(dest,{recursive:true});
 for(const folder of ['assets','knowledge','lab'])await cp(resolve(root,folder),resolve(dest,folder),{recursive:true});
 for(const file of ['index.html','sayvi-chat-new.html','seyveo-sound-lab.html','seyveo-3d-test.html','manifest.webmanifest'])await cp(resolve(root,file),resolve(dest,file));
 const vendor=resolve(dest,'assets/vendor');await mkdir(vendor,{recursive:true});
 const sourceVendor=process.env.SEYVEO_VENDOR_DIR;if(!sourceVendor)throw new Error('Pinned local 3D libraries required');
 for(const name of ['three.module.js','model-viewer.min.js','three-LICENSE','model-viewer-LICENSE'])await cp(resolve(sourceVendor,name),resolve(vendor,name));
 const orb=resolve(dest,'seyveo-3d-test.html');
 const orbHtml=await readFile(orb,'utf8');
 const three='https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
 if(!orbHtml.includes(three))throw new Error('3D module source changed');
 await writeFile(orb,orbHtml.replaceAll(three,'./assets/vendor/three.module.js'));
 const defaultGarage=resolve(dest,'assets/default-garage');await mkdir(defaultGarage,{recursive:true});
 if(process.env.SEYVEO_PRIVATE_GARAGE_DIR)await cp(resolve(process.env.SEYVEO_PRIVATE_GARAGE_DIR),defaultGarage,{recursive:true});
 else await writeFile(resolve(defaultGarage,'manifest.json'),JSON.stringify({version:1,entries:[]}));
  const runtime=resolve(dest,'assets/seyveo-soundlab-runtime.js');
 await writeFile(runtime,stageDesktopRuntime(await readFile(runtime,'utf8')));
 const index=resolve(dest,'index.html');
 const html=await readFile(index,'utf8');
 await writeFile(index,stageDesktopIndex(html.replaceAll(three,'./assets/vendor/three.module.js')));
 for(const file of ['desktop-native-ui.mjs','signature-native-session.mjs','audio-bridge.mjs'])await cp(resolve(root,'desktop/src',file),resolve(dest,file));
 console.log('Offline Signature snapshot staged');
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await stageDesktop();
