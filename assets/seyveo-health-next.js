/* SEYVEO Health · isolated UI; existing local journals. */
(function(){
'use strict';
if(window.SEYVEO_HEALTH)return;
// The native modal must live in the document, not inside the isolated tree.
const dialog=document.createElement('dialog');dialog.id='svHealthNewDialog';dialog.setAttribute('aria-label','Здоровье SEYVEO');dialog.hidden=true;
const host=document.createElement('div');host.id='svHealthNewHost';
for(const [k,v] of Object.entries({'position':'fixed','inset':'0','width':'100%','height':'100%','max-width':'none','max-height':'none','margin':'0','padding':'0','border':'0','border-radius':'0','outline':'none','clip-path':'none','mask':'none','-webkit-mask':'none','filter':'none','backdrop-filter':'none','-webkit-backdrop-filter':'none','animation':'none','transition':'none','overflow':'hidden','background':'#fff','box-shadow':'none','box-sizing':'border-box','min-width':'0','min-height':'0','transform':'none','translate':'none','scale':'1','opacity':'1','visibility':'visible','pointer-events':'auto','display':'none'}))dialog.style.setProperty(k,v,'important');
host.style.cssText='display:block!important;position:relative!important;width:100%!important;height:100%!important;box-sizing:border-box!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;outline:none!important;box-shadow:none!important;pointer-events:auto!important;visibility:visible!important;';
const modalSkin=document.createElement('style');modalSkin.id='svHealthEdgeToEdge';modalSkin.textContent=`
html.sv-health-fullscreen,html.sv-health-fullscreen body{background:#fff!important;background-image:none!important;border:0!important;outline:0!important;box-shadow:none!important;border-radius:0!important}
html.sv-health-fullscreen[data-theme="dark"],html.sv-health-fullscreen[data-theme="dark"] body{background:#181b1c!important}
html:root body > dialog#svHealthNewDialog#svHealthNewDialog[open]{position:fixed!important;inset:0!important;width:100vw!important;height:100dvh!important;max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;outline:0!important;box-shadow:none!important;filter:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;clip-path:none!important;mask:none!important;-webkit-mask:none!important;animation:none!important;transition:none!important}
html:root body > dialog#svHealthNewDialog#svHealthNewDialog::before,html:root body > dialog#svHealthNewDialog#svHealthNewDialog::after{content:none!important;display:none!important}
html:root body > dialog#svHealthNewDialog#svHealthNewDialog::backdrop{background:#fff!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
html:root body > dialog#svHealthNewDialog#svHealthNewDialog[data-health-dark]::backdrop{background:#181b1c!important}
`;document.head.append(modalSkin);
let priorThemeColor=null;
function paintHealthViewport(on){
 const html=document.documentElement,meta=document.querySelector('meta[name="theme-color"]');
 if(on){html.classList.add('sv-health-fullscreen');if(meta){if(priorThemeColor===null)priorThemeColor=meta.getAttribute('content')||'';meta.setAttribute('content',host.hasAttribute('dark')?'#181b1c':'#ffffff');}}
 else{html.classList.remove('sv-health-fullscreen');if(meta&&priorThemeColor!==null)meta.setAttribute('content',priorThemeColor);priorThemeColor=null;}
}
dialog.append(host);document.body.append(dialog);
const root=host.attachShadow({mode:'open'});
const BP='seyveo-life-spaces-v1',WELL='seyveo-private-health-care-v1';
const pad=n=>String(n).padStart(2,'0'),day=(d=new Date())=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const dateText=v=>v&&/^\d{4}-\d{2}-\d{2}$/.test(v)?new Date(v+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short'}):'Дата не указана';
const uid=prefix=>prefix+'-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
const read=(key,fallback)=>{const raw=localStorage.getItem(key);return raw===null?fallback:JSON.parse(raw)};
function bpRows(){const all=read(BP,[]);if(!Array.isArray(all))throw Error('journal');return all.filter(x=>x?.space==='health'&&x.kind==='Давление').map(x=>{const m=/^(\d{2,3})\s*\/\s*(\d{2,3})\b/.exec(x.title||'');return m?{...x,s:+m[1],d:+m[2],p:Number.isInteger(x.bpPulse)?x.bpPulse:null}:null}).filter(x=>x&&x.s>x.d&&x.s>=50&&x.s<=300&&x.d>=30&&x.d<=200).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||(b.recordedAt||0)-(a.recordedAt||0))}
function wellness(){const w=read(WELL,{});if(!w||typeof w!=='object'||Array.isArray(w))throw Error('journal');return {...w,medications:Array.isArray(w.medications)?w.medications:[],sleep:Array.isArray(w.sleep)?w.sleep:[],pulse:Array.isArray(w.pulse)?w.pulse:[],medLogs:w.medLogs&&typeof w.medLogs==='object'?w.medLogs:{},medTakenAt:w.medTakenAt&&typeof w.medTakenAt==='object'?w.medTakenAt:{}}}
function writeWell(change){const w=wellness();change(w);localStorage.setItem(WELL,JSON.stringify(w));window.dispatchEvent(new Event('seyveo:wellness-changed'))}
function pulseRows(){const manual=wellness().pulse.filter(x=>x?.date&&Number.isInteger(x.p)&&x.p>=30&&x.p<=240).map(x=>({...x,source:'Ручной ввод'}));const linked=bpRows().filter(x=>Number.isInteger(x.p)&&x.p>=30&&x.p<=240).map(x=>({...x,source:'Измерение давления'}));return [...manual,...linked].sort((a,b)=>String(b.date).localeCompare(String(a.date))||(b.recordedAt||0)-(a.recordedAt||0))}
function writeBP(s,d,p){const rows=read(BP,[]);if(!Array.isArray(rows)||rows.length>=240)throw Error('limit');rows.push({id:uid('space'),space:'health',kind:'Давление',title:s+'/'+d,date:day(),detail:'',bpPulse:p,recordedAt:Date.now(),repeatOf:'',yearless:false});localStorage.setItem(BP,JSON.stringify(rows));window.dispatchEvent(new Event('seyveo:spaces-changed'))}
const paths={mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1M12 19v3M9 22h6',send:'M12 19V5m-6 6 6-6 6 6',search:'M20 20l-4.5-4.5M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z',back:'M14 5 7 12l7 7',plus:'M12 5v14M5 12h14',heart:'M20 8c0 4-8 10-8 10S4 12 4 8a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 8Z',pressure:'M3 12h4l3-6 4 12 3-6h4',moon:'M20 15a8.5 8.5 0 0 1-11-11 8.5 8.5 0 1 0 11 11Z',pill:'M5 12l7-7a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7Zm4-4 7 7',file:'M7 3h7l4 4v14H7zM14 3v5h4M10 12h5m-5 4h5',chevron:'m9 6 6 6-6 6',chart:'M4 19V5m0 14h16M8 15l4-5 4 3 4-6',share:'M12 15V3m-4 4 4-4 4 4M5 13v7h14v-7',lock:'M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5z'};
const ico=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[n]+'"/></svg>';
root.innerHTML=`<style>
:host{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif}
*,*::before,*::after{box-sizing:border-box}
#healthScreen{--ink:#172522;--muted:#697873;--green:#216d68;--paper:#fff;--soft:#f4f7f6;--line:#e4e9e7;--face:var(--sv-volume-card-face,#f7f8fa);--edge:var(--sv-volume-card-edge,1px solid #d5d9de);--shadow:var(--sv-volume-card-shadow,0 8px 24px #17252212);position:relative;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:var(--paper);color:var(--ink);font:inherit;overflow:hidden;pointer-events:auto;border-radius:0;outline:0;box-shadow:none}
:host([dark]) #healthScreen{--paper:#181b1c;--soft:#242a29;--line:#35403d;--ink:#f2f6f4;--muted:#b3c1bb;--green:#8ed2c3;--face:#282e2e;--edge:1px solid #414a47;--shadow:0 6px 20px #0002}
/* Full-bleed page, with the original content inset and a single fixed matte header. */
.shell{--gutter:clamp(16px,4vw,36px);--head-height:calc(56px + env(safe-area-inset-top,0px));height:100%;display:flex;flex-direction:column;max-width:920px;margin:auto;padding:0 var(--gutter);border:0;border-radius:0;box-shadow:none}
header{position:relative;z-index:3;display:grid;grid-template-columns:44px minmax(0,1fr) 44px;align-items:center;gap:12px;height:var(--head-height);padding:calc(6px + env(safe-area-inset-top,0px)) 0 6px;flex:0 0 var(--head-height);border:0;box-shadow:none;background:transparent}
.health-header-glass{position:absolute;inset:0 calc(-1 * var(--gutter)) -6px;z-index:0;pointer-events:none;background:rgba(248,250,249,.32);-webkit-backdrop-filter:blur(16px) saturate(135%);backdrop-filter:blur(16px) saturate(135%);border:0;border-radius:0;outline:0;box-shadow:none;-webkit-mask-image:linear-gradient(to bottom,#000 0,#000 calc(100% - 18px),transparent 100%);mask-image:linear-gradient(to bottom,#000 0,#000 calc(100% - 18px),transparent 100%)}
header>.circle,header>h1{position:relative;z-index:1}
/* The scroll surface must paint below the actual blur layer, not behind an opaque dock token. */
main{position:relative;z-index:0;background:transparent}
:host([dark]) .health-header-glass{background:rgba(24,27,28,.78)}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.health-header-glass{background:rgba(248,250,249,.84)}:host([dark]) .health-header-glass{background:rgba(24,27,28,.88)}}
@media(prefers-reduced-transparency:reduce){.health-header-glass{background:var(--paper);-webkit-backdrop-filter:none;backdrop-filter:none;-webkit-mask-image:none;mask-image:none;inset-block-end:0}}
header h1{font-size:19px;text-align:center;margin:0;letter-spacing:-.4px;font-weight:650}
button,input,select{font:inherit;color:inherit}button{cursor:pointer;appearance:none;border:0;background:none;-webkit-tap-highlight-color:transparent}
button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--green);outline-offset:3px}
svg{width:22px;height:22px;display:block;flex:none}
.circle,.action,.health-tabs{background:var(--face);border:var(--edge);box-shadow:var(--shadow)}
.circle{width:44px;height:44px;display:grid;place-items:center;border-radius:50%;padding:0}
/* Only the dock has a recessed interaction. Other buttons keep their idle material. */
.circle:active,.action:active{box-shadow:var(--shadow)}
 .health-tabs .tab:active,.health-tabs .tab[aria-pressed=true]{box-shadow:inset 0 2px 5px #17252224,inset 0 -1px 2px #ffffff90}
main{flex:1;min-height:0;overflow:auto;scrollbar-width:none;margin-top:calc(-1 * var(--head-height));padding:calc(var(--head-height) + 10px) 0 calc(var(--dock-size) + var(--dock-bottom) + 24px);scroll-padding-top:calc(var(--head-height) + 10px);scroll-padding-bottom:calc(var(--dock-size) + var(--dock-bottom) + 24px);overscroll-behavior:contain;border:0;outline:0;box-shadow:none}
main::-webkit-scrollbar{display:none}
h2,h3,p{margin:0}h2{font-size:27px;font-weight:650;letter-spacing:-.85px}h3{font-size:17px;font-weight:650;letter-spacing:-.3px}
.muted{color:var(--muted);font-size:13px;line-height:1.55}.intro{margin:4px 0 20px}.intro p{margin-top:5px}
.hero{background:var(--soft);border-radius:24px;padding:18px;margin:0 0 22px;display:flex;gap:14px;align-items:center}
.orb{width:42px;height:42px;flex:none;border-radius:50%;background:radial-gradient(circle at 30% 20%,#f3ffff 0,#c6e4da 27%,#216d68 65%,#0f4640 90%);overflow:hidden}
.hero h3{margin-bottom:4px}.hero p{font-size:13px;color:var(--muted);line-height:1.5}
.sectionHead{display:flex;justify-content:space-between;align-items:center;margin:22px 0 10px}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.metric{min-width:0;text-align:left;background:var(--soft);border:1px solid var(--line);border-radius:20px;padding:14px;min-height:125px;display:flex;flex-direction:column;gap:7px;position:relative}
.metric .top{display:flex;align-items:center;gap:6px;color:var(--muted);font-size:12px}.metric .top svg{width:19px;height:19px;color:var(--green)}
.metric .value{font-size:clamp(22px,6vw,32px);font-weight:620;letter-spacing:-1px;font-variant-numeric:tabular-nums;white-space:nowrap;margin-top:8px}
.metric .unit{font-size:11px;color:var(--muted)}.metric .arrow{position:absolute;right:9px;bottom:12px;color:var(--muted)}.arrow svg{width:16px;height:16px}
.row{display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:13px 0;border-bottom:1px solid var(--line)}
.row:last-child{border-bottom:0}.row .symbol{width:40px;height:40px;display:grid;place-items:center;border-radius:50%;background:var(--soft);color:var(--green);flex:none}
.row .info{flex:1;min-width:0;overflow-wrap:anywhere}.row strong{display:block;font-size:15px;font-weight:600}.row small{display:block;font-size:12px;color:var(--muted);margin-top:3px;line-height:1.4}.row>svg{width:16px;color:var(--muted)}
.action{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:44px;border-radius:999px;color:var(--green);font-weight:600;padding:10px 15px;margin-top:12px}
.action svg{width:18px;height:18px}
/* No footer or backing plate: the two floating controls are independent siblings of the scroll surface. */
.shell{--dock-size:58px;--dock-gap:12px;--dock-bottom:max(10px,env(safe-area-inset-bottom,0px));--dock-total:min(380px,calc(100% - 2 * var(--gutter)))}
.health-tabs,.health-search-native{position:absolute;bottom:var(--dock-bottom);z-index:4}
.health-tabs{left:calc(50% - var(--dock-total) / 2)}
.health-search-native{right:calc(50% - var(--dock-total) / 2)}
.health-search-native::before,.health-search-native::after,.health-tabs::before,.health-tabs::after{content:none;display:none}
.health-tabs{height:var(--dock-size);display:flex;align-items:stretch;border-radius:999px;padding:3px 6px;gap:4px;width:calc(var(--dock-total) - var(--dock-size) - var(--dock-gap));min-width:0}.dock-search{flex:0 0 var(--dock-size);width:var(--dock-size);height:var(--dock-size);color:var(--green)}.dock-search svg{width:24px;height:24px;pointer-events:none}.dock-search{touch-action:manipulation;pointer-events:auto!important}.health-search-native{width:var(--dock-size);height:var(--dock-size);margin:0;padding:0;border:0;outline:0;border-radius:0;background:none;box-shadow:none;pointer-events:auto!important}.health-search-native>summary{list-style:none;cursor:pointer;position:relative;z-index:5;pointer-events:auto!important;touch-action:manipulation}.health-search-native>summary::-webkit-details-marker{display:none}.health-search-native>summary::marker{content:""}.health-search-native[open]>summary{box-shadow:inset 0 2px 5px #17252224,inset 0 -1px 2px #ffffff90}.health-search-native:not([open])>.health-search-sheet{display:none!important}.health-search-sheet{position:absolute;z-index:4;bottom:calc(var(--dock-size) + 12px);right:0;left:auto;transform:none;width:min(440px,calc(100vw - 2 * var(--gutter)));max-height:calc(100dvh - 120px);overflow:auto;overscroll-behavior:contain;background:var(--paper);color:var(--ink);border:1px solid var(--line);border-radius:24px;padding:18px;box-shadow:0 8px 40px #17252226;pointer-events:auto!important}.health-search-sheet .intro{margin:0 0 10px}.health-search-sheet h2{font-size:20px}.tab{min-width:0}
.tab{flex:1;display:grid;justify-items:center;align-content:center;gap:2px;border-radius:999px;padding:6px;font-size:11px;color:var(--muted);min-height:0;line-height:1.15;transition:box-shadow .16s ease,color .16s ease}.tab svg{width:21px;height:21px}.tab[aria-pressed=true]{color:var(--green);font-weight:650}
.panel{padding:18px;background:var(--soft);border-radius:20px;margin-top:14px}.panel h3{margin-bottom:10px}
.fields{display:grid;gap:13px;margin:15px 0}.fields.three{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
label{display:grid;gap:6px;font-size:12px;color:var(--muted);min-width:0}
input,select{width:100%;min-width:0;background:var(--paper);border:1px solid var(--line);border-radius:12px;padding:12px 10px;min-height:44px;font-size:16px}
.fields.three input{text-align:center;font-size:23px;padding:9px 3px;font-variant-numeric:tabular-nums}
.status{color:var(--green);font-size:13px;line-height:1.5;min-height:18px;margin:9px 0}.status.error{color:#b45442}
.alert{padding:12px;border:1px solid #b45442;border-radius:12px;line-height:1.5;font-size:13px;margin-top:12px}.alert[hidden]{display:none}
.period{display:flex;gap:3px;border-radius:999px;background:var(--soft);padding:3px;margin:12px 0;width:max-content;max-width:100%}.period button{border-radius:999px;min-height:40px;padding:8px 13px;font-size:12px}.period button[aria-pressed=true]{background:var(--paper);color:var(--green);font-weight:650}
.plot{display:block;width:100%;height:145px;margin:12px 0;color:var(--green)}.legend{font-size:12px;color:var(--muted);display:flex;gap:14px}
.log{font-variant-numeric:tabular-nums}.mini{border-radius:999px;border:1px solid var(--line);padding:9px 12px;min-height:40px;font-size:12px;color:var(--green);flex:none}
.privacy{font-size:11px;color:var(--muted);line-height:1.55;margin-top:22px}
.search-form{display:grid;grid-template-columns:minmax(0,1fr) 44px;align-items:center;gap:8px;margin:12px 0}.search-form input{border-radius:999px;padding-inline:16px;background:var(--face);border:var(--edge);box-shadow:var(--shadow)}.search-form .circle{color:var(--green);touch-action:manipulation;pointer-events:auto!important}.search-form .circle svg{pointer-events:none}.search-form .circle:disabled{opacity:.55;cursor:wait}.search-form .circle[aria-pressed=true]{color:var(--green);outline:2px solid var(--green);outline-offset:2px}.health-search-submit{grid-column:1/-1;justify-self:end}.health-search-submit[hidden]{display:none!important}.search-form input::placeholder{font-size:clamp(13px,3.8vw,16px)}.search-result{display:block;color:var(--ink);text-decoration:none;padding:14px 0;border-bottom:1px solid var(--line);overflow-wrap:anywhere}.search-result strong{display:block;font-size:15px;line-height:1.4}.search-result small{display:block;color:var(--muted);font-size:12px;line-height:1.5;margin-top:4px}.search-result:focus-visible{outline:2px solid var(--green);outline-offset:3px}.search-hint{margin:12px 0}.search-result:hover strong{color:var(--green)}
@media(min-width:650px){.grid{grid-template-columns:repeat(4,minmax(0,1fr))}.metric{min-height:145px}.hero{padding:22px}.fields.three{max-width:540px}}
@media(max-width:350px){.metric{padding:10px}.metric .value{font-size:21px}.shell{--gutter:12px}}
/* Compact Search: match the shared SEYVEO bottom search, without an idle backing panel. */
.health-search-sheet{display:flex;flex-direction:column;gap:6px;bottom:calc(var(--dock-size) + 10px + var(--health-keyboard-lift,0px));width:min(440px,calc(100vw - 2 * var(--gutter)));max-height:min(65vh,calc(var(--health-visible-height,100dvh) - 100px));padding:0;margin:0;border:0;border-radius:0;outline:0;background:transparent;box-shadow:none;overflow:visible}
.health-search-sheet .search-output{flex:0 1 auto;min-height:0;max-height:min(55vh,calc(var(--health-visible-height,100dvh) - 160px));overflow:auto;overscroll-behavior:contain;background:var(--paper);border:1px solid var(--line);border-radius:24px;padding:10px 12px 8px;box-shadow:0 8px 26px #17252212;scrollbar-width:none}
.health-search-sheet .search-output:empty{display:none}
.health-search-sheet .search-output::-webkit-scrollbar{display:none}
.health-search-sheet .search-output h3{font-size:15px;margin:4px 0}
.health-search-sheet .search-output .privacy{margin:8px 0 2px}
.health-search-sheet .search-result{padding:9px 4px;min-height:44px}
.health-search-sheet .search-result:last-child{border-bottom:0}
.health-search-sheet .search-form{display:grid;grid-template-columns:minmax(0,1fr) 44px;gap:6px;margin:0;flex:none}
.health-search-sheet .search-entry{display:flex;align-items:center;gap:8px;height:44px;min-height:44px;max-height:44px;padding:0 10px;border-radius:999px;background:var(--face);border:var(--edge);box-shadow:var(--shadow);min-width:0;color:var(--green)}
.health-search-sheet .search-entry>svg{width:19px;height:19px;flex:none;pointer-events:none}
.health-search-sheet .search-entry input{flex:1;min-width:0;height:42px;min-height:0;padding:0;border:0;background:transparent;box-shadow:none;outline:none;border-radius:0;appearance:none;color:var(--ink)}
.health-search-sheet .search-entry:focus-within{outline:2px solid var(--green);outline-offset:1px}
.health-search-sheet .search-form .circle{width:44px;height:44px;min-height:44px;max-height:44px}
.health-search-sheet .search-form .circle svg{width:19px;height:19px}
.health-search-sheet .health-search-submit{display:grid;place-items:center;flex:0 0 28px;width:28px;height:28px;min-height:28px;padding:0;border:0;border-radius:50%;background:var(--green);color:var(--paper);box-shadow:none}
.health-search-sheet .health-search-submit svg{width:17px;height:17px}
</style><div id="healthScreen"><div class="shell"><header><div class="health-header-glass" aria-hidden="true"></div><button class="circle" data-go="back" aria-label="Назад">${ico('back')}</button><h1>Здоровье</h1><button class="circle" data-go="add" aria-label="Добавить запись">${ico('plus')}</button></header><main></main><nav class="health-tabs" aria-label="Разделы здоровья"><button class="tab" data-go="summary">${ico('heart')}Сводка</button><button class="tab" data-go="history">${ico('chart')}История</button><button class="tab" data-go="access">${ico('lock')}Доступ</button></nav><details class="health-search-native"><summary class="circle dock-search" aria-label="Живой поиск о здоровье">${ico('search')}</summary><section class="health-search-sheet" aria-label="Поиск о здоровье"></section></details></div></div>`;
const main=root.querySelector('main'),searchDetails=root.querySelector('.health-search-native'),searchSheet=root.querySelector('.health-search-sheet');
host.dataset.healthBuild='document-modal-v16';
let view='summary',dockView='summary',period='7',historyKind='pressure',origin=null,healthRequest=null,stopHealthVoice=()=>{};
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
function append(tag,cls,txt,parent=main){const n=el(tag,cls,txt);parent.append(n);return n}
function title(name,sub){const a=append('div','intro');append('h2','',name,a);append('p','muted',sub,a)}
function section(name){const h=append('div','sectionHead');append('h3','',name,h);return h}
function action(label,go,parent=main,icon='plus'){const b=el('button','action');b.type='button';b.dataset.go=go;b.innerHTML=ico(icon);b.append(document.createTextNode(label));parent.append(b);return b}
function row(name,sub,icon,go,parent=main){const b=el('button','row');b.type='button';b.dataset.go=go;const a=el('span','symbol');a.innerHTML=ico(icon);const t=el('span','info');t.append(el('strong','',name),el('small','',sub));b.append(a,t);b.insertAdjacentHTML('beforeend',ico('chevron'));parent.append(b)}
function metric(parent,name,value,unit,icon,go){const b=el('button','metric');b.type='button';b.dataset.go=go;const t=el('span','top');t.innerHTML=ico(icon);t.append(document.createTextNode(name));const a=el('span','arrow');a.innerHTML=ico('chevron');b.append(t,el('span','value',value),el('span','unit',unit),a);parent.append(b)}
function summary(){const bp=bpRows(),w=wellness(),last=bp[0],sleep=w.sleep.filter(x=>x?.date&&Number.isFinite(Number(x.hours))).slice().sort((a,b)=>b.date.localeCompare(a.date))[0],meds=w.medications.filter(x=>x?.id&&x.name),done=meds.filter(x=>w.medLogs[x.id+'|'+day()]==='taken').length;
 title('Ваше здоровье',new Date().toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'}));
 const hero=append('div','hero'),orb=append('div','orb',undefined,hero);orb.setAttribute('aria-hidden','true');const original=document.querySelector('.sv-sayvi-symbol');if(original){const bg=getComputedStyle(original).backgroundImage;if(bg&&bg!=='none')orb.style.backgroundImage=bg;orb.style.backgroundSize='cover'}const text=append('div','',undefined,hero);append('h3','','Сэйви рядом',text);append('p','',last?'Последнее измерение записано. В истории можно посмотреть динамику.':'Добавьте первое измерение, чтобы начать вести историю здоровья.',text);
 section('Показатели');const g=append('div','grid');
 metric(g,'Давление',last?last.s+'/'+last.d:'—','мм рт. ст.','pressure','pressure');
 const pulse=pulseRows()[0];metric(g,'Пульс',pulse?String(pulse.p):'—','уд/мин','heart','pulse');
 metric(g,'Сон',sleep?String(sleep.hours).replace('.',','):'—','часов','moon','sleep');
 metric(g,'Лекарства',meds.length?done+' / '+meds.length:'—','приёмов сегодня','pill','meds');
 section('Личные записи');row('Медицинский паспорт','Аллергии, сведения и экстренный контакт','file','passport');row('История здоровья','Давление, пульс и сон','chart','history');
 append('p','privacy','Ручной ввод. Записи хранятся в этом браузере без шифрования. Сводка не заменяет консультацию врача.');
}
function form(type,html,label){const f=append('form','panel');f.dataset.form=type;f.innerHTML=html;const b=el('button','action',label);b.type='submit';f.append(b);const s=append('p','status','',f);s.setAttribute('role','status');return f}
function pressure(pulseOnly=false){title(pulseOnly?'Пульс':'Давление',pulseOnly?'Запишите пульс отдельно или вместе с давлением.':'Введите показания тонометра вручную.');const last=bpRows()[0];if(pulseOnly){const p=pulseRows()[0];if(p){const a=append('div','panel');append('h3','','Последнее измерение',a);append('h2','',p.p+' уд/мин',a);append('p','muted',dateText(p.date)+' · '+p.source,a);}
 form('pulse','<div class="fields"><label>Пульс, уд/мин<input name="p" type="number" inputmode="numeric" min="30" max="240" required placeholder="—"></label></div><p class="muted">Дата и время сохраняются автоматически.</p>','Сохранить пульс');
 action('Открыть историю','history',main,'chart');return}
 form('bp','<div class="fields three"><label>Верхнее<input name="s" type="number" inputmode="numeric" min="50" max="300" required placeholder="—"></label><label>Нижнее<input name="d" type="number" inputmode="numeric" min="30" max="200" required placeholder="—"></label><label>Пульс<input name="p" type="number" inputmode="numeric" min="30" max="240" required placeholder="—"></label></div><p class="muted">мм рт. ст. · уд/мин. Дата и время сохраняются автоматически.</p><div class="alert" hidden></div>','Сохранить измерение');
 if(last){section('Последняя запись');append('p','muted',last.s+'/'+last.d+' мм рт. ст. · '+dateText(last.date));}
 action('Открыть историю','history',main,'chart');
}
function selectedRows(){const cutoff=new Date();cutoff.setDate(cutoff.getDate()-Number(period==='all'?0:period)+1);return bpRows().filter(x=>period==='all'||x.date>=day(cutoff))}
function inPeriod(x){if(period==='all')return true;const cutoff=new Date();cutoff.setDate(cutoff.getDate()-Number(period)+1);return x.date>=day(cutoff)&&x.date<=day()}
function history(){title('История','Динамика личных записей');const kinds=append('div','period');kinds.setAttribute('aria-label','Тип записей');for(const [v,t] of [['pressure','Давление'],['pulse','Пульс'],['sleep','Сон']]){const n=append('button','',t,kinds);n.type='button';n.dataset.historyKind=v;n.setAttribute('aria-pressed',String(historyKind===v))}const b=append('div','period');for(const [v,t] of [['7','7 дней'],['30','30 дней'],['all','Всё']]){const n=append('button','',t,b);n.type='button';n.dataset.period=v;n.setAttribute('aria-pressed',String(period===v))}if(historyKind==='pulse'||historyKind==='sleep'){const isPulse=historyKind==='pulse';const list=(isPulse?pulseRows():wellness().sleep.filter(x=>x?.date&&Number.isFinite(Number(x.hours))&&Number(x.hours)>0&&Number(x.hours)<=24).slice().sort((a,b)=>b.date.localeCompare(a.date))).filter(inPeriod);const key=isPulse?'p':'hours',unit=isPulse?'уд/мин':'ч';const panel=append('div','panel');append('h3','',isPulse?'Динамика пульса':'Продолжительность сна',panel);if(list.length){const mean=list.reduce((a,x)=>a+Number(x[key]),0)/list.length;append('h2','',String(isPulse?Math.round(mean):Math.round(mean*10)/10).replace('.',',')+' '+unit,panel);append('p','muted','Среднее за период · '+list.length+' записей',panel);if(list.length>1){const arr=list.slice(0,30).reverse(),vals=arr.map(x=>Number(x[key])),lo=Math.min(...vals),hi=Math.max(...vals);const pts=vals.map((v,i)=>(10+i*280/(vals.length-1))+','+(120-(v-lo)*100/Math.max(hi-lo,1))).join(' ');const chart=append('div','',undefined,panel);chart.innerHTML='<svg class="plot" viewBox="0 0 300 145" role="img" aria-label="График последних измерений"><path d="M10 20H290M10 70H290M10 120H290" stroke="currentColor" opacity=".14" fill="none"/><polyline points="'+pts+'" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linejoin="round" stroke-linecap="round"/></svg>';append('p','muted','До 30 последних записей · в порядке внесения по дате',panel);}}else append('p','muted','Нет записей за выбранный период.',panel);
 section('Записи');for(const x of list){const a=append('div','row'),i=append('div','info',undefined,a);append('strong','',String(x[key]).replace('.',',')+' '+unit,i);append('small','',dateText(x.date)+(x.recordedAt?' · '+new Date(x.recordedAt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):'')+' · '+(isPulse?x.source:({good:'Хорошо',normal:'Обычно',poor:'Беспокойно'}[x.quality]||'Не указано')),i);}action(isPulse?'Записать пульс':'Записать сон',historyKind);return}
 const rows=selectedRows();
 const panel=append('div','panel');append('h3','','Динамика давления',panel);
 if(rows.length){const mean=k=>Math.round(rows.reduce((a,x)=>a+x[k],0)/rows.length);append('h2','',mean('s')+'/'+mean('d'),panel);append('p','muted','Среднее за период · '+rows.length+' записей',panel);
 if(rows.length>=2){const arr=rows.slice(0,30).reverse(),vals=arr.flatMap(x=>[x.s,x.d]),lo=Math.min(...vals)-5,hi=Math.max(...vals)+5;const xx=i=>10+i*280/(arr.length-1),yy=v=>120-(v-lo)*100/(hi-lo);const poly=k=>arr.map((x,i)=>xx(i)+','+yy(x[k])).join(' ');const chart=append('div','',undefined,panel);chart.innerHTML='<svg class="plot" viewBox="0 0 300 145" role="img" aria-label="График верхнего и нижнего давления"><path d="M10 20H290M10 70H290M10 120H290" stroke="currentColor" opacity=".14" fill="none"/><polyline points="'+poly('s')+'" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linejoin="round"/><polyline points="'+poly('d')+'" stroke="#8ca7a1" stroke-width="2.4" fill="none" stroke-linejoin="round"/></svg>';append('div','legend','Верхнее · Нижнее (до 30 последних записей)',panel);}
 }else append('p','muted','Нет измерений за выбранный период.',panel);
 section('Записи');const log=append('div','log');for(const x of rows){const a=append('div','row',undefined,log),info=append('div','info',undefined,a);append('strong','',x.s+'/'+x.d+' мм рт. ст.',info);append('small','',dateText(x.date)+(x.recordedAt?' · '+new Date(x.recordedAt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):''),info);append('span','muted',x.p===null?'—':x.p+' уд/мин',a);}
 action('Добавить измерение','pressure');if(rows.length)action('Скачать отчёт о давлении CSV','export',main,'share');
}
function sleep(){title('Сон','Личный дневник без автоматического считывания.');form('sleep','<div class="fields"><label>Дата пробуждения<input type="date" name="date" required></label><label>Часов сна<input type="number" name="hours" inputmode="decimal" min="0.5" max="24" step="0.5" required></label><label>Самочувствие после сна<select name="quality"><option value="normal">Обычно</option><option value="good">Хорошо</option><option value="poor">Беспокойно</option></select></label></div>','Записать сон');const inp=main.querySelector('[name=date]');inp.max=day();inp.value=day();section('История сна');const list=wellness().sleep.filter(x=>x?.date).slice().sort((a,b)=>b.date.localeCompare(a.date));if(!list.length)append('p','muted','Пока нет записей.');for(const x of list){const a=append('div','row'),i=append('div','info',undefined,a);append('strong','',String(x.hours)+' ч',i);append('small','',dateText(x.date)+' · '+({good:'Хорошо',normal:'Обычно',poor:'Беспокойно'}[x.quality]||'Не указано'),i)}}
function meds(){title('Лекарства','Записывайте только назначения врача. Отмечайте фактический приём.');form('med','<div class="fields"><label>Название<input name="name" maxlength="90" required></label><label>Доза по назначению<input name="dose" maxlength="80" required></label><label>Время<input name="time" type="time" required></label></div>','Добавить назначение');section('Сегодня');const w=wellness(),list=w.medications.filter(x=>x?.id&&x.name).slice().sort((a,b)=>String(a.time).localeCompare(String(b.time)));if(!list.length)append('p','muted','Нет записанных назначений.');for(const x of list){const a=append('div','row'),i=append('div','info',undefined,a);append('strong','',x.name,i);append('small','',String(x.time||'—')+' · '+String(x.dose||''),i);const done=w.medLogs[x.id+'|'+day()]==='taken';const b=append('button','mini',done?'✓ Принято':'Отметить',a);b.type='button';b.dataset.med=x.id;b.setAttribute('aria-pressed',String(done));}}
function access(){title('Доступ','Управление личными данными');row('Медицинский паспорт','Просмотр и редактирование','file','passport');section('Конфиденциальность');append('p','muted','Данные хранятся локально в браузере без шифрования. Apple Health и облачная синхронизация не подключены. Отчёт скачивается только по вашему действию.')}
function add(){title('Новая запись','Выберите, что хотите записать');row('Давление и пульс','Ручное измерение','pressure','pressure');row('Пульс','Отдельное измерение','heart','pulse');row('Сон','Продолжительность и самочувствие','moon','sleep');row('Лекарство','Назначение врача','pill','meds')}

function searchPanel(){
 const out=append('div','search-output',undefined,searchSheet);out.setAttribute('aria-live','polite');
 const f=append('form','search-form',undefined,searchSheet);f.setAttribute('role','search');f.noValidate=true;
 const input=el('input');input.type='search';input.placeholder='Вопрос о здоровье';input.setAttribute('aria-label','Вопрос о здоровье');input.required=true;input.maxLength=240;input.autocomplete='off';input.enterKeyHint='search';
 const mic=el('button','circle');mic.type='button';mic.setAttribute('aria-label','Голосовой ввод');mic.setAttribute('aria-pressed','false');mic.innerHTML=ico('mic');
 const entry=el('div','search-entry');entry.innerHTML=ico('search');entry.append(input);
 const submit=el('button','health-search-submit');submit.type='submit';submit.hidden=true;submit.setAttribute('aria-label','Найти');submit.innerHTML=ico('send');entry.append(submit);f.append(entry,mic);
 const domains=['who.int','nhs.uk','medlineplus.gov','nih.gov','cdc.gov','mayoclinic.org','heart.org','escardio.org','minzdrav.gov.ru','rosminzdrav.ru','rospotrebnadzor.ru','cochrane.org','msdmanuals.com','clevelandclinic.org'];
 function safeSource(row){try{const u=new URL(String(row?.url||'')),h=u.hostname.toLowerCase();if(u.protocol!=='https:'||u.username||u.password||!domains.some(d=>h===d||h.endsWith('.'+d)))return null;const t=String(row.title||'').trim().slice(0,180);if(!t)return null;return {url:u.href,title:t,meta:h,snippet:String(row.snippet||'').replace(/<[^>]*>/g,'').slice(0,260)}}catch{return null}}
 function link(text,sub,url){const a=el('a','search-result');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.append(el('strong','',text),el('small','',sub));out.append(a)}
 function fallback(q){link('Поиск по медицинским сайтам','Откроется браузер · ВОЗ, NHS, MedlinePlus, MSD','https://www.google.com/search?q='+encodeURIComponent(q+' (site:who.int OR site:nhs.uk OR site:medlineplus.gov OR site:msdmanuals.com OR site:minzdrav.gov.ru)'));link('Поиск в русскоязычном MSD','Откроется браузер · справочные материалы','https://www.google.com/search?q='+encodeURIComponent(q+' site:msdmanuals.com/ru'));}
 let recognition=null;
 const voiceState=active=>{mic.setAttribute('aria-pressed',String(active));mic.setAttribute('aria-label',active?'Остановить голосовой ввод':'Голосовой ввод');};
 stopHealthVoice=()=>{const current=recognition;recognition=null;voiceState(false);if(current)try{current.abort()}catch{}};
 mic.addEventListener('click',e=>{
  e.preventDefault();e.stopPropagation();
  if(recognition){try{recognition.stop()}catch{stopHealthVoice()}return;}
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Speech){out.replaceChildren(el('p','muted','Голосовой ввод не поддерживается этим браузером. Введите вопрос или используйте диктовку клавиатуры.'));return;}
  if(!window.confirm('Разрешить голосовой поиск? Браузер может передавать звук своему сервису распознавания речи. Не диктуйте личные данные.'))return;
  if(healthRequest){healthRequest.abort();healthRequest=null;submit.disabled=false;}
  input.blur();
  try{
   const rec=new Speech();recognition=rec;rec.lang='ru-RU';rec.continuous=false;rec.interimResults=false;
   rec.onstart=()=>{if(recognition===rec){voiceState(true);out.replaceChildren(el('p','muted','Сэйви слушает… Не сообщайте личные данные.'));}};
   rec.onresult=e=>{if(recognition!==rec||!searchDetails.open)return;const value=Array.from(e.results).filter(x=>x.isFinal).map(x=>x[0].transcript).join(' ').trim();if(value){input.value=value.slice(0,240);input.dispatchEvent(new Event('input',{bubbles:true}));}};
   rec.onerror=e=>{if(recognition!==rec)return;out.replaceChildren(el('p','muted',e.error==='not-allowed'||e.error==='service-not-allowed'?'Разрешите доступ к микрофону в браузере или введите вопрос вручную.':'Не удалось распознать речь. Попробуйте ещё раз или введите вопрос.'));};
   rec.onend=()=>{if(recognition===rec){recognition=null;voiceState(false);if(out.textContent.startsWith('Сэйви слушает'))out.replaceChildren(el('p','muted','Введите вопрос или повторите диктовку.'));}};
   voiceState(true);rec.start();
  }catch{stopHealthVoice();out.replaceChildren(el('p','muted','Не удалось включить микрофон. Введите вопрос вручную.'));}
 });
 function prepare(e){
  e.preventDefault();e.stopPropagation();
  if(healthRequest)return;
  stopHealthVoice();
  const q=input.value.trim();
  if(q.length<2){out.replaceChildren(el('p','muted','Введите вопрос или тему.'));return;}
  if(/[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\d[\s()+-]*){7,}|(?:^|\s)(?:мой|моя|моё|мои|моей|моего|моих|мной)(?:\s|$)|снилс|номер карты|адрес проживания/iu.test(q)){out.replaceChildren(el('p','muted','Сформулируйте общий вопрос без персональных данных.'));return;}
  out.replaceChildren(el('p','muted','Отправить этот общий вопрос в интернет? Личные записи журнала не передаются.'));
  const yes=append('button','action','Найти в интернете',out);yes.type='button';
  const no=append('button','mini','Отмена',out);no.type='button';no.style.marginTop='8px';
  yes.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(input.value.trim()===q&&!healthRequest)run(q);});
  no.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();out.replaceChildren(el('p','muted','Запрос не отправлен.'));});
 }
 async function run(q){
  if(healthRequest)healthRequest.abort();const controller=new AbortController();healthRequest=controller;
  out.replaceChildren(el('p','muted','Ищу медицинские источники…'));submit.disabled=true;
  const timer=setTimeout(()=>controller.abort(),12000);
  try{
   let payload=null;
   if(window.SEYVEO_SEARCH_HUB?.searchPublic){try{localStorage.setItem('seyveo-public-web-search-consent-v1','yes');payload=await window.SEYVEO_SEARCH_HUB.searchPublic(q+' (site:who.int OR site:nhs.uk OR site:medlineplus.gov OR site:msdmanuals.com OR site:minzdrav.gov.ru OR site:mayoclinic.org)',{signal:controller.signal})}catch{}}
   if(healthRequest!==controller||!searchDetails.open)return;
   const sources=(payload?.status==='results'&&Array.isArray(payload.results)?payload.results:[]).map(safeSource).filter(Boolean).slice(0,6);
   out.replaceChildren();
   if(sources.length){append('h3','','Медицинские источники',out);for(const x of sources)link(x.title,x.meta+(x.snippet?' · '+x.snippet:''),x.url);append('p','privacy','Справочные материалы, не диагноз и не назначение лечения.',out);}
   else{append('p','muted',payload?.status==='results'?'Не найдено результатов из выбранных медицинских источников.':'Сервер живого поиска недоступен. Можно продолжить в браузере.',out);fallback(q);}
  }finally{clearTimeout(timer);if(healthRequest===controller){healthRequest=null;submit.disabled=false;}}
 }
 submit.addEventListener('click',prepare);
 f.addEventListener('submit',prepare);
 input.addEventListener('input',()=>{if(healthRequest){healthRequest.abort();healthRequest=null;submit.disabled=false;}submit.hidden=input.value.trim().length<2;out.replaceChildren();});
}

function resetSearch(){stopHealthVoice();searchDetails.open=false;if(healthRequest){healthRequest.abort();healthRequest=null;}const b=searchSheet.querySelector('button[type=submit]');if(b)b.disabled=false;const out=searchSheet.querySelector('.search-output');if(out)out.replaceChildren();const field=searchSheet.querySelector('input');if(field){field.value='';field.blur();}if(b)b.hidden=true;}
function render(next=view){resetSearch();view=next;if(['summary','history','access'].includes(view))dockView=view;main.replaceChildren();root.querySelector('h1').textContent=({summary:'Здоровье',pressure:'Давление',pulse:'Пульс',history:'История',sleep:'Сон',meds:'Лекарства',access:'Доступ',add:'Новая запись'})[view]||'Здоровье';root.querySelectorAll('.tab').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.go===dockView)));main.scrollTop=0;try{({summary,pressure,pulse:()=>pressure(true),history,sleep,meds,access,add}[view]||summary)()}catch(e){title('Записи недоступны','Не удалось прочитать локальное хранилище. Данные не изменены.');action('Повторить','summary',main,'heart')}}
function open(){if(dialog.open)return;origin=document.activeElement;window.SEYVEO_CLOSE_WORLD_MENU?.();host.toggleAttribute('dark',document.documentElement.dataset.theme==='dark');dialog.toggleAttribute('data-health-dark',host.hasAttribute('dark'));dialog.style.setProperty('background',host.hasAttribute('dark')?'#181b1c':'#fff','important');render('summary');paintHealthViewport(true);dialog.hidden=false;dialog.style.setProperty('display','block','important');try{dialog.showModal()}catch(error){paintHealthViewport(false);dialog.hidden=true;dialog.style.setProperty('display','none','important');console.error('SEYVEO Health: open failed',error);return;}root.querySelector('[data-go=back]')?.focus({preventScroll:true});}
function close(){resetSearch();if(dialog.open)dialog.close();paintHealthViewport(false);dialog.hidden=true;dialog.style.setProperty('display','none','important');if(origin?.isConnected)origin.focus({preventScroll:true})}
function exportCSV(){const rows=selectedRows();const csv='\uFEFFДата;Верхнее;Нижнее;Пульс\n'+rows.map(x=>[x.date,x.s,x.d,x.p??''].join(';')).join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='SEYVEO-health-pressure.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
root.addEventListener('click',e=>{const b=e.composedPath().find(n=>n instanceof HTMLButtonElement&&root.contains(n));if(!b)return;e.stopPropagation();if(b.dataset.historyKind){historyKind=b.dataset.historyKind;render('history');return}if(b.dataset.period){period=b.dataset.period;render('history');return}if(b.dataset.med){try{writeWell(w=>{const k=b.dataset.med+'|'+day();if(w.medLogs[k]==='taken'){delete w.medLogs[k];delete w.medTakenAt[k]}else{w.medLogs[k]='taken';w.medTakenAt[k]=Date.now()}});render('meds')}catch{append('p','status error','Не удалось сохранить отметку.')}return}const go=b.dataset.go;if(go==='back'){view==='summary'?close():render('summary')}else if(go==='passport'){const entry=document.getElementById('svMedicalEntry');if(entry)entry.click();else append('p','status error','Медпаспорт недоступен.')}else if(go==='export'){try{exportCSV()}catch{append('p','status error','Не удалось создать отчёт.')}}else if(go)render(go)});
root.addEventListener('submit',e=>{const f=e.target;if(!f.dataset.form)return;e.preventDefault();const d=new FormData(f),status=f.querySelector('.status');const fail=msg=>{status.classList.add('error');status.textContent=msg};try{if(f.dataset.form==='bp'){const s=Number(d.get('s')),di=Number(d.get('d')),p=Number(d.get('p'));if(![s,di,p].every(Number.isInteger)||s<50||s>300||di<30||di>200||s<=di||p<30||p>240)return fail('Проверьте три числа: верхнее должно быть выше нижнего.');writeBP(s,di,p);f.reset();status.textContent='Измерение сохранено.';status.classList.remove('error');const warning=f.querySelector('.alert');warning.hidden=!(s>=180||di>=120);warning.textContent=warning.hidden?'':'Очень высокие показатели. При боли в груди, одышке, нарушении речи, зрения, слабости или онемении немедленно вызовите экстренную помощь. Если симптомов нет, повторите измерение после короткого отдыха; при сохраняющихся очень высоких значениях срочно обратитесь за медицинской помощью.';return}
 if(f.dataset.form==='pulse'){const p=Number(d.get('p'));if(!Number.isInteger(p)||p<30||p>240)return fail('Проверьте значение пульса.');writeWell(w=>{if(w.pulse.length>=2000)throw Error('limit');w.pulse.push({id:uid('pulse'),date:day(),p,recordedAt:Date.now()})});render('pulse');append('p','status','Измерение сохранено.');return}
 if(f.dataset.form==='sleep'){const date=String(d.get('date')),hours=Number(d.get('hours')),quality=String(d.get('quality'));if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>day()||!Number.isFinite(hours)||hours<.5||hours>24||hours*2%1)return fail('Проверьте дату и часы сна.');writeWell(w=>{const x=w.sleep.find(x=>x.date===date);if(x){x.hours=hours;x.quality=quality}else w.sleep.push({id:uid('sleep'),date,hours,quality})});render('sleep');return}
 if(f.dataset.form==='med'){const name=String(d.get('name')).trim(),dose=String(d.get('dose')).trim(),time=String(d.get('time'));if(!name||!dose||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return fail('Заполните название, дозу по назначению и время.');writeWell(w=>{if(w.medications.length>=60)throw Error('limit');w.medications.push({id:uid('med'),name,dose,time})});render('meds');return}
 }catch{fail('Не удалось сохранить запись. Проверьте доступ к хранилищу и количество записей.')}});
dialog.addEventListener('cancel',e=>{e.preventDefault();if(searchDetails.open){searchDetails.open=false;return}view==='summary'?close():render('summary')});
dialog.addEventListener('close',()=>{if(dialog.open)return;paintHealthViewport(false);stopHealthVoice();dialog.hidden=true;dialog.style.setProperty('display','none','important');searchDetails.open=false;if(healthRequest){healthRequest.abort();healthRequest=null;}});
searchPanel();
function syncHealthSearchViewport(){if(!searchDetails.open)return;const vv=window.visualViewport;const h=vv?.height||window.innerHeight;const bottom=(vv?.offsetTop||0)+h;searchSheet.style.setProperty('--health-visible-height',Math.round(h)+'px');searchSheet.style.setProperty('--health-keyboard-lift',Math.max(0,Math.round(window.innerHeight-bottom-(window.innerHeight-h>100?58:0)))+'px')}
window.visualViewport?.addEventListener('resize',syncHealthSearchViewport,{passive:true});window.visualViewport?.addEventListener('scroll',syncHealthSearchViewport,{passive:true});window.addEventListener('resize',syncHealthSearchViewport,{passive:true});
searchDetails.addEventListener('toggle',()=>{if(searchDetails.open){syncHealthSearchViewport();searchSheet.querySelector('input[type=search]')?.focus({preventScroll:true});}else{searchSheet.style.removeProperty('--health-keyboard-lift');searchSheet.style.removeProperty('--health-visible-height');stopHealthVoice();if(healthRequest){healthRequest.abort();healthRequest=null;}const b=searchSheet.querySelector('button[type=submit]');if(b)b.disabled=false;}});
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-calendar-space="health"],[data-world-space="health"]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();open()},true);
window.addEventListener('seyveo:space-edit',e=>{if(e.detail?.space==='health'&&!e.detail?.id)open()});
window.SEYVEO_HEALTH=Object.freeze({open,close,build:'document-modal-v16'});
})();
