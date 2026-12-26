const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

test('existing Three revision is served locally, including license',()=>{
 const html=read('seyveo-3d-test.html'),module=read('assets/vendor/three-r160/three.module.min.js');
 assert.match(html,/import\('\.\/assets\/vendor\/three-r160\/three.module.min.js'\)/);
 assert.doesNotMatch(html,/cdn\.jsdelivr\.net\/npm\/three/);
 assert.equal(crypto.createHash('sha256').update(module).digest('hex'),'3e690ac7d180b0aadf0891bea39eec643e29e2d3e75c99b18689518665f69ba6');
 assert.match(read('assets/vendor/three-r160/LICENSE.txt'),/The MIT License/);
});
test('idle poses start promptly on the existing engine and still respect reduced motion',()=>{
 const engine=read('seyveo-3d-test.html'),bridge=read('assets/seyveo-signature-r162.js');
 assert.match(engine,/sharedEmbed\?\{firstBreath:850,breathEvery:18000,breathDuration:5800,firstTurn:7200/);
 assert.match(engine,/queueAutoBreath\(idleMotion.firstBreath\);queueAutoTurn\(idleMotion.firstTurn\)/);
 assert.match(engine,/function canAutoMove\(\)\{return [^\n]*!reduced[^\n]*!sharedSuspended/);
 assert.match(engine,/group\.scale\.setScalar\(1\);group\.position\.y=0/);
 assert.match(engine,/amount=idleMotion\.breathAmount\*Math\.sin\(Math\.PI\*u\)\*\*2/);
 assert.match(engine,/for\(const m of shells\.slice\(1\)\)m\.morphTargetInfluences\[0\]=amount/);
 assert.doesNotMatch(engine,/breathLift|setScalar\(1\+lift\)/);
 assert.match(engine,/moving,breath:careMode\?0:amount,wingMorph:amount,scale:group\.scale\.x,centerY:group\.position\.y,yaw:angle,pitch/);
 assert.match(bridge,/packet.state==='idle'&&!desktop&&!carePresentation\?20/);
});
test('existing visible docks have one shared canvas, with a canonical optical envelope and a loading fallback',()=>{
 const js=read('assets/seyveo-signature-r162.js'),css=read('assets/seyveo-live-sayvi-docks.css'),html=read('index.html');
 for(const selector of ['#svVinylNav [data-vkey=sayvi]','.vin-studio-dock .vin-studio-sayvi','#svCalSayvi','#svNotebookDockSayvi','#svAgendaFlatDock [data-agenda-dock-action=sayvi]','#svNewTaskVoice','#notePaperSayvi','.s30-nav>.s30-mini','#seyveoBrowser .browser-sayvi-avatar'])assert.ok(js.includes(selector),selector);
 assert.match(js,/if\(!existing\)mount\(button,'dock-live'\)/);
 assert.match(js,/mountVisibleDockTargets\(\);/);
 assert.match(js,/reconcileLiveDocks\(targets\);/);
 assert.match(js,/data-sv-live-dock-ready/);
 assert.match(css,/width:var\(--sv-live-dock-side,var\(--sv-dock-face-side\)\)!important;height:var\(--sv-live-dock-side,var\(--sv-dock-face-side\)\)!important/);
 assert.match(css,/\[data-sv-live-dock-ready\]>:is\(img,\.sv-sayvi-symbol\)\{\s*visibility:hidden!important/);
 assert.match(html,/seyveo-live-sayvi-docks\.css\?v=20261225-shared-ground-v27/);
 assert.equal((js.match(/document\.createElement\('iframe'\)/g)||[]).length,1);
});

test('live dock faces use one soft two-stage shadow and preserve dimensions',()=>{
 const css=read('assets/seyveo-live-sayvi-docks.css');
 assert.match(css,/--sv-mini-sayvi-shadow:drop-shadow\([^\n]*\) drop-shadow\(/);
 assert.match(css,/--sv-mini-sayvi-live:contrast\([^\n]*\) saturate\([^\n]*\) var\(--sv-mini-sayvi-shadow\)/);
 assert.match(css,/canvas\[data-seyveo-signature="dock-live"\][\s\S]*?filter:var\(--sv-mini-sayvi-live\)!important/);
 assert.match(css,/#assistantButton>canvas\[data-seyveo-signature="dock"\][\s\S]*?filter:var\(--sv-mini-sayvi-live\)!important/);
 assert.match(css,/width:var\(--sv-dock-face-side\)!important;height:var\(--sv-dock-face-side\)!important/);
});

test('all small navigation faces share one 48px square with one fallback, independent of tap target',()=>{
 const js=read('assets/seyveo-signature-r162.js'),css=read('assets/seyveo-live-sayvi-docks.css');
 const vinyl=read('assets/seyveo-2030/music-vinyl.css'),studio=read('assets/seyveo-2030/music-studio.css');
 assert.match(css,/--sv-dock-face-side:48px;/);
 assert.match(css,/\[data-sv-mini-dock\]\{\s*--sv-live-dock-side:var\(--sv-dock-face-side\);\s*background-image:none!important/);
 assert.match(js,/button\.dataset\.svMiniDock='1';[\s\S]*?removeProperty\('--sv-live-dock-side'\)/);
 assert.match(js,/const BROWSER_HERO_SELECTOR='#seyveoBrowser \.browser-sayvi-avatar'/);
 assert.match(js,/if\(button.matches\(BROWSER_HERO_SELECTOR\)\)\{[\s\S]*?measured[\s\S]*?\}else\{/);
 assert.match(css,/\[data-sv-mini-dock\]\[data-sv-live-dock-ready\]>span\.sv-mini-dock-porcelain/);
 assert.match(vinyl,/#svVinylNav \[data-vkey=sayvi\]:not\(\[data-sv-mini-dock\]\)\{[\s\S]*?center\/var\(--sv-dock-face-side,48px\) var\(--sv-dock-face-side,48px\) no-repeat/);
 assert.match(studio,/\.vin-studio-sayvi:not\(\[data-sv-mini-dock\]\)\{[\s\S]*?center\/var\(--sv-dock-face-side,48px\) var\(--sv-dock-face-side,48px\) no-repeat/);
});

test('The reference dock uses a softer light coat without touching full-size geometry or dark presentation',()=>{
 const js=read('assets/seyveo-signature-r162.js'),css=read('assets/seyveo-live-sayvi-docks.css'),engine=read('seyveo-3d-test.html');
 assert.match(js,/targets\.every\(t=>\{[\s\S]*?kind==='dock-live'&&t\.c\.parentElement\?\.hasAttribute\('data-sv-mini-dock'\)/);
 assert.match(js,/setDockPorcelain\?\.\(dockAppearance&&document\.documentElement\.dataset\.svDockMaterial==='matte'/);
 assert.match(engine,/dockPorcelain=next;dockEmeraldMail=nextGlass/);
 assert.match(engine,/dockMatte\.value=next\?1:0;dockEmerald\.value=nextGlass\?1:0;syncCoatPower\(\)/);
 assert.match(engine,/releaseFastCache\(\);clearPresentationStamp\(\);invalidate\(\)/);
 assert.match(css,/--sv-mini-sayvi-rest:var\(--sv-mini-sayvi-live\)/);
});

test('The matte dock uses the calibrated diffuse window, warmer porcelain and transmitted emerald light',()=>{
 const engine=read('seyveo-3d-test.html'),css=read('assets/seyveo-live-sayvi-docks.css');
 assert.match(engine,/uniform float svDockMatte;/);
 assert.match(engine,/svStudioPower=emeraldStudioPower;shader\.uniforms\.svDockMatte=dockEmerald/);
 assert.match(engine,/svStudioPower=jadeMatter\?emeraldStudioPower:studioPower;shader\.uniforms\.svDockMatte=jadeMatter\?dockEmerald:dockMatte/);
 assert.match(engine,/3\.92\*glazing\*\(1\.-\.94\*svDockMatte\)/);
 assert.match(engine,/emeraldBody=smoothstep/);
 assert.match(engine,/mix\(lowerMatteGain,vec3\(1\.37,1\.14,1\.15\),upper\),svDockMatte/);
 assert.match(css,/sv-dock-floor/);
});

test('The loading image is a local native matte render; dark dock retains its original porcelain',()=>{
 const js=read('assets/seyveo-signature-r162.js'),css=read('assets/seyveo-live-sayvi-docks.css');
 const png=fs.readFileSync(path.join(__dirname,'../assets/seyveo-2030/sayvi-dock-matte.png'));
 assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 assert.equal(png.readUInt32BE(16),144);assert.equal(png.readUInt32BE(20),144);
 assert.match(js,/const dockFallbackURL=.*\?dockMatteURL:dockGlossyURL/);
 assert.match(css,/sayvi-dock-matte\.png\?v=20261225-velvet-emerald-v8/);
 assert.match(css,/data-sv-dock-material=matte[^\n]*\[data-sv-mini-dock\]>span\.sv-mini-dock-porcelain/);
});

test('The dock reference keeps the directional absorption in the glass and warm diffuse rim separate from mesh geometry',()=>{
 const engine=read('seyveo-3d-test.html');
 assert.match(engine,/dockShoulder=/);
 assert.match(engine,/dockSweep=/);
 assert.match(engine,/lowerFloorBounce/);
 assert.match(engine,/svDockMatte\*exp\(-dot\(dockShoulder,dockShoulder\)\)/);
});

test('The small and large sphere use the original contour, with material-only adaptation',()=>{
 const js=read('assets/seyveo-signature-r162.js'),engine=read('seyveo-3d-test.html');
 assert.doesNotMatch(engine,/dockLeftDelta|dockRightDelta|switchDockGeometry|dockContour/);
 assert.doesNotMatch(js,/setDockGeometry/);
 assert.match(engine,/const bottomPetalY=refY\+\.987\*refR/);
});
test('Warm page edges use satin, mint and white use glossy, and both use matched original-shape stills',()=>{
 const js=read('assets/seyveo-signature-r162.js'),css=read('assets/seyveo-live-sayvi-docks.css');
 assert.match(js,/getPropertyValue\('--sv-route-edge'\)/);
 assert.match(js,/material=dark\?'dark':warm\|\|embeddedTheme==='light'\|\|playerTheme==='light'\?'matte':'glossy'/);
 assert.match(css,/data-sv-dock-material=matte/);
 for(const name of ['sayvi-dock-matte.png','sayvi-dock-glossy.png']){
  const png=fs.readFileSync(path.join(__dirname,'../assets/seyveo-2030/',name));
  assert.equal(png.readUInt32BE(16),144);assert.equal(png.readUInt32BE(20),144)
 }
});

test('The matte refinements modify only the shader lighting and transmitted glass',()=>{
 const engine=read('seyveo-3d-test.html');
 assert.match(engine,/dockGlassGlow=/);
 assert.match(engine,/lowerSideBounce=/);
 assert.match(engine,/svDockMatte\*vec3\(\.045,\.065,\.045\)/);
 assert.doesNotMatch(engine,/dockLeftDelta|dockRightDelta|switchDockGeometry/);
});

test('Glossy mint and pearl share the same soft floor shadow, preserving ceramic appearance',()=>{
 const css=read('assets/seyveo-live-sayvi-docks.css');
 assert.match(css,/data-sv-dock-material=glossy[^\n]*,\s*:host \.sv-quick-studio\[data-theme=light\] \.vin-studio-sayvi\[data-sv-mini-dock\]\{\s*--sv-mini-sayvi-shadow:none/);
 assert.match(css,/sv-dock-floor/);
});

test('Pearl matte docks have a neutral contact shadow, without the bronze cast',()=>{
 const css=read('assets/seyveo-live-sayvi-docks.css');
 assert.match(css,/data-sv-dock-material=matte[^\n]*\{\s*--sv-mini-sayvi-shadow:none/);
 assert.match(css,/filter:blur\(4\.4px\)!important/);
 assert.doesNotMatch(css,/#62594c4d|#62594d66/);
});

test('Home switches to a stationary single dock surface with no navigation flight',()=>{
 const js=read('assets/seyveo-signature-r162.js'),html=read('index.html');
 assert.doesNotMatch(js,/beginHomeFlight|queueHomeFlight|advanceHomeFlight|pendingFlight|wrapper\.dataset\.seyveoHomeFlight/);
 assert.match(js,/if\(normalDock\)moveDock\(dock,active,false\)/);
 assert.match(js,/if\(active\)markHomeArrived\(\)/);
 assert.match(js,/parkDockMini\(mini\)/);
 assert.match(js,/wanted!==null&&\(!!lastInfo\?\.dockPorcelain!==wanted\|\|!lastInfo\?\.dockEmeraldMail\)/);
 assert.match(html,/seyveo-signature-r162\.js\?v=20261225-boot-material-v22/);
});

test('Pearl navigation starts with its actual local matte frame before WebGL or the bridge',()=>{
 const html=read('index.html'),css=read('assets/seyveo-live-sayvi-docks.css'),mail=read('assets/sayvi-surfaces.js'),work=read('assets/seyveo-work-shell.js');
 assert.match(html,/root\.dataset\.svDockMaterial=isLight\?'matte':'dark'/);
 assert.match(css,/data-theme=light[^\n]*:not\(\[data-sv-mini-dock\]\)>img\{\s*content:url\("seyveo-2030\/sayvi-dock-matte\.png/);
 assert.match(mail,/sayviImg\.src=.*sayvi-dock-matte\.png/);
 assert.match(work,/button\.innerHTML='<img src=".*sayvi-dock-matte\.png/);
});

test('Closed Home borrows the complete native dock optical preset',()=>{
 const js=read('assets/seyveo-signature-r162.js'),engine=read('seyveo-3d-test.html');
 assert.match(js,/setDockPorcelain\?\.\(dockAppearance&&document\.documentElement\.dataset\.svDockMaterial==='matte',dockAppearance\)/);
 assert.match(engine,/studioPower\.value=dockMatte\.value\?\.84:studioBasePower/);
 assert.match(engine,/emeraldStudioPower\.value=dockEmerald\.value\?\.84:studioBasePower/);
 assert.match(js,/function homeGlassTarget\(c\)\{[^}]*c\.dataset\.seyveoSignature==='home'[^}]*c\.parentElement\?\.id==='orb'[^}]*\.s30-home\[data-s30-scene=hello\][^}]*!c\.closest\('#orbCluster\[data-home-care\]'\)/s);
 assert.match(js,/if\(homeGlassTarget\(c\)\|\|kind==='chat'\)return homeRoot\.dataset\.svDockMaterial==='matte'/);
 assert.match(js,/const dockAppearance=dockOnly\|\|homeGlass/);
 assert.match(js,/if\(wanted===null&&\(lastInfo\?\.dockEmeraldMail\|\|lastInfo\?\.dockPorcelain\)\)return/);
 assert.match(js,/lastInfo\.dockEmeraldMail!==!!info\?\.dockEmeraldMail\)\)\{largeSnapshot=null;largeSerial=0;/);
});

test('Quick Studio mounts the canonical live mini and soft floor inside its shadow tree',()=>{
 const js=read('assets/seyveo-signature-r162.js'),css=read('assets/seyveo-live-sayvi-docks.css'),vinyl=read('assets/seyveo-2030/music-vinyl.js');
 assert.match(js,/getLab\(\)\?\.querySelectorAll\('\.vin-studio-dock \.vin-studio-sayvi'\)/);
 assert.match(js,/if\(quick\)\{\s*const mini=quick\.querySelector\('\.vin-studio-sayvi>canvas/);
 assert.match(css,/:host \.sv-quick-studio\[data-theme=light\] \.vin-studio-sayvi\[data-sv-mini-dock\]>.sv-dock-floor\{\s*display:block!important/);
 assert.match(vinyl,/dockStyle\.href='assets\/seyveo-live-sayvi-docks\.css/);
 assert.match(vinyl,/data-sv-mini-dock="1" aria-label="Говорить с Сэйви"><span class="sv-dock-floor"/);
});

test('Startup uses native-resolution stills of the same two Home dock presets',()=>{
 const css=read('assets/seyveo-2030/interface.css');
 for(const name of ['sayvi-home-dock-matte.webp','sayvi-home-dock-glossy.webp']){
  const data=fs.readFileSync(path.join(__dirname,'../assets/seyveo-2030',name));
  assert.equal(data.toString('ascii',0,4),'RIFF');assert.equal(data.toString('ascii',8,12),'WEBP');
  assert.equal(data.readUInt32LE(4)+8,data.length);assert.ok(data.length>100000);
  assert.ok(css.includes(name+'?v=home-dock-appearance-v1'));
  const size=data.indexOf(Buffer.from('VP8L'));assert.ok(size>=0);
  const packed=data.readUInt32LE(size+9);
  assert.equal((packed&0x3fff)+1,839);assert.equal(((packed>>>14)&0x3fff)+1,839);
 }
 assert.match(css,/data-s30-scene=hello[^\n]*#orbCluster:not\(\[data-home-care\]\) \.s30-art \.s30-hello/);
});

test('The new reference pages mount the same native miniature, not independent pictures or engines',()=>{
 const js=read('assets/seyveo-signature-r162.js'),css=read('assets/seyveo-live-sayvi-docks.css'),health=read('assets/seyveo-health-next.js'),chat=read('sayvi-chat-new.html');
 assert.match(js,/function prepareNavigationMini\(button\)/);
 assert.match(js,/getHealthRoot\(\)\?\.querySelectorAll\('\.pearl-assistant'\)/);
 assert.match(js,/attachChat\(childCanvas,childDock\)/);
 assert.match(js,/if\(chatDockCanvas\)canvases.push\(chatDockCanvas\)/);
 assert.match(js,/#svMedicalOverlay \[data-med-nav=sayvi\]/);
 assert.match(js,/#svGlobalSearch \.pearl-nav \[data-sv-special-dock\]/);
 assert.match(css,/:host \.pearl-assistant\[data-sv-mini-dock\]>/);
 assert.match(css,/width:48px!important;height:48px!important/);
 assert.match(health,/dockMaterialStyles.href=new URL\('assets\/seyveo-live-sayvi-docks\.css/);
 assert.match(chat,/data-pearl-action="close" data-sv-special-dock/);
 assert.match(read('assets/seyveo-2030/porcelain.css'),/dialog#seyveoSmartHomeDialog#seyveoSmartHomeDialog\[open\]>footer#svAppDock/);
});

test('satin wing lip is an optical adjustment shared by Home and every dock',()=>{
 const engine=read('seyveo-3d-test.html'),bridge=read('assets/seyveo-signature-r162.js'),css=read('assets/seyveo-2030/interface.css');
 assert.match(engine,/float satinLipLight=1\.-\.72\*svDockMatte/);
 assert.match(engine,/svReferenceRadiance\(basePos,upper>\.5\?1:2,svDockMatte\)/);
 assert.match(engine,/glazeLip\*shoulderLight\*mix\(\.85,\.55,upper\)\*satinLipLight/);
 assert.match(bridge,/seyveo-3d-test\.html\?embed=signature&v=[^']*satin-edge-v2/);
 assert.match(bridge,/sayvi-dock-matte\.png\?v=[^']*satin-edge-v2/);
 assert.match(css,/sayvi-home-dock-matte\.webp\?v=[^"]*satin-edge-v2/);
 assert.match(css,/sayvi-home-dock-glossy\.webp\?v=home-dock-appearance-v1"/);
});

test('satin volume comes from a continuous lobe light rather than a seam highlight',()=>{
 const engine=read('seyveo-3d-test.html');
 const start=engine.indexOf('// Restore three-dimensional lobe shading');
 assert.ok(start>0);
 const form=engine.slice(start,engine.indexOf('return coat;',start));
 assert.match(form,/float formShade=mix/);
 assert.match(form,/coat\*=1\.-svDockMatte\*formShade/);
 assert.match(form,/softField\*diffuseNormal/);
 assert.doesNotMatch(form,/float .*=(?:gap|inset|seam)/);
});
