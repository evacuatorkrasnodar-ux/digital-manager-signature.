const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('the existing persistent player switch is the only profile state; opening a disabled Studio cannot silently re-enable its wet path',()=>{
 const index=read('index.html');
 const start=index.indexOf("const prefKey='seyveo.soundlab.player.enabled.v1'"),end=index.indexOf('function pauseMainPlayer()',start);
 const source=index.slice(start,end);
 let click,enabled=false,preview=true,stored='0',activations=0;
 const attrs=new Map(),toggle={getAttribute:k=>attrs.get(k),setAttribute:(k,v)=>attrs.set(k,v),addEventListener:(type,fn)=>{click=fn}};
 const window={mountSoundLab(){},SEYVEO_MUSIC:{state:()=>({source:'local',playing:true})},SEYVEO_MOBILE_AUDIO:{setStudioEnabled:v=>enabled=v,setStudioPreview:v=>preview=v,studioActive:()=>enabled}};
 const localStorage={getItem:k=>k.includes('.enabled.')?stored:null,setItem:(k,v)=>{stored=v}};
 const context={window,localStorage,toggle,label:{},dialog:{open:true},document:{getElementById:()=>null,addEventListener(){}},mounting:false,activationFailed:false,ensureLab:()=>({activate:()=>{activations++;return true}})};
 vm.runInNewContext(source,context);assert.equal(enabled,false);assert.equal(toggle.getAttribute('aria-checked'),'false');
 const e={preventDefault(){},stopPropagation(){}};click(e);assert.equal(enabled,true);assert.equal(stored,'1');assert.equal(activations,1);
 click(e);assert.equal(enabled,false);assert.equal(preview,false);assert.equal(stored,'0');assert.equal(toggle.getAttribute('aria-checked'),'false');
 const opening=index.slice(index.indexOf("async function openStudioLab("),index.indexOf("menuButton.addEventListener('click',()=>void openStudioLab())"));
 assert.match(opening,/if\(!chosen\)\{enabled=true;saveSwitch\(\)\}bridge\(\)\?\.setStudioPreview\?\.\(false\)/);
 assert.doesNotMatch(opening,/setStudioPreview\?\.\(true\)/);
});
test('Quick Studio applies its Adaptive Sound switch to the real currently selected profile scope',()=>{
 const rt=read('assets/seyveo-soundlab-runtime.js'),start=rt.indexOf(" quickFind('[data-studio-adaptive]').onclick=()=>"),end=rt.indexOf(" quickFind('[data-studio-play]')",start);
 let selected=false,applied=[],button={};
 const state={musicPure:false,studioPure:true};
 const env={quickFind:()=>button,mainAdaptive:()=>({state:()=>state,setPure:(...args)=>applied.push(args)}),mainBridge:()=>({studioMode:()=>selected}),quickPaint(){}};
 vm.runInNewContext(rt.slice(start,end),env);button.onclick();selected=true;button.onclick();assert.deepEqual(applied,[[true,'music'],[false,'studio']]);
 assert.match(rt,/adaptiveSwitch\.setAttribute\('aria-checked',String\(!!adaptive&&!\(profileEnabled\?adaptive\.studioPure:adaptive\.musicPure\)\)\)/);
});
test('profile row mirrors the persisted control and its scrollbar is hidden without disabling scrolling',()=>{
 const js=read('assets/seyveo-2030/music-sound-quick.js'),css=read('assets/seyveo-2030/music-studio.css');
 assert.match(js,/profileNative=\(\)=>get\('svNowSoundLabSwitch'\)/);
 assert.match(js,/control\.addEventListener\('click',\(\)=>\{profileNative\(\)\?\.click\(\);paintProfile\(\)\}\)/);
 assert.match(js,/profileControl\.setAttribute\('aria-checked',String\(enabled\)\)/);
 assert.match(js,/row\.append\(profile,control\)/);
 assert.match(css,/overflow-y:auto!important;overflow-x:hidden!important;scrollbar-width:none!important/);
 assert.match(css,/\.sv-quick-studio\[data-silk\]::-webkit-scrollbar\{display:none!important/);
});

test('Profile Lab status occupies one fixed line and preserves full state for accessibility',()=>{
 const js=read('assets/seyveo-2030/music-sound-quick.js'),css=read('assets/seyveo-2030/music-studio.css');
 assert.match(css,/\[data-profile-lab\] small\{[^}]*white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important/);
 assert.match(js,/if\(caption\)caption.title=status/);
 assert.match(js,/profileLink.setAttribute\('aria-label','Profile Lab — профессиональная настройка звука\. '\+status\)/);
 assert.match(js,/:'Выключен'\);/);
});

test('Quick Studio compacts whitespace before Profile Lab without disabling reachable controls',()=>{
 const css=read('assets/seyveo-2030/music-studio.css');
 assert.match(css,/margin-top:clamp\(7px,1\.4dvh,13px\)!important/);
 assert.match(css,/margin:clamp\(4px,\.9dvh,8px\) 0 0/);
 assert.match(css,/calc\(25\.5dvh - \(env\(safe-area-inset-top,0px\) \+ env\(safe-area-inset-bottom,0px\)\) \/ 2\)/);
 assert.match(css,/@media\(max-height:620px\) and \(orientation:portrait\)/);
 assert.match(css,/\[data-studio-profile-switch\]\{[^}]*min-height:44px!important/);
 assert.match(css,/overflow-y:auto!important;overflow-x:hidden!important/);
 assert.match(read('assets/seyveo-2030/music-vinyl.js'),/music-studio\.css\?v=20261224-studio-one-screen-v1/);
});
