import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Script} from 'node:vm';
import {adaptOriginalHome} from '../real-app-local.mjs';
const read=path=>readFile(new URL('../../'+path,import.meta.url),'utf8');

test('Home keeps one fixed weather row and recovers positioning on Safari resume',async()=>{
 const [home,weather,styles]=await Promise.all([read('assets/seyveo-sayvi-handoff-demo.js'),read('assets/seyveo-weather-brief.js'),read('assets/seyveo-weather-brief.css')]);
 new Script(home);new Script(weather);
 assert.match(weather,/button\.id='svSayviHomeWeather'/);
 assert.match(weather,/if\(message\)message\.insertAdjacentElement\('afterend',button\)/);
 assert.match(styles,/#homePage #svSayviHomeWeather:not\(\[hidden\]\)\{[\s\S]*?min-height:52px!important;height:52px!important/);
 assert.match(weather,/if\(button\.style\.getPropertyValue\('--sv-home-weather-top'\)!==relativeTop\)/);
 assert.match(weather,/if\(placeFrame\)return/);
 const begin=weather.indexOf('const resumeHomeWeather=');
 const end=weather.indexOf("button.addEventListener('click'",begin);
 assert.ok(begin>=0&&end>begin);
 const harness=new Script('let hidden=false, syncs=0, places=0, placeFrame=7, homeRootFrame=8;'+
  'const cancelled=[], events={}; const sync=()=>syncs++,schedulePlace=()=>places++;'+
  'const cancelAnimationFrame=id=>cancelled.push(id);'+
  'const window={addEventListener:(name,fn)=>events[name]=fn};'+
  'const document={get hidden(){return hidden},addEventListener:(name,fn)=>events[name]=fn};'+
  weather.slice(begin,end)+
  "events.pagehide();hidden=true;events.pageshow();hidden=false;events.pageshow();({syncs,places,placeFrame,homeRootFrame,cancelled})");
 const result=harness.runInNewContext({});
 assert.equal(result.syncs,1);assert.equal(result.places,1);
 assert.equal(result.placeFrame,0);assert.equal(result.homeRootFrame,0);
 assert.equal(Array.from(result.cancelled).join(','),'7,8');
 assert.match(weather,/window\.visualViewport\?\.addEventListener\('resize',schedulePlace/);
});

test('Optional welcome cinema settles on Home and the private voice bridge remains available',async()=>{
 const [html,brand,homeJs]=await Promise.all([read('index.html'),read('assets/brand-signature.css'),read('assets/seyveo-sayvi-handoff-demo.js')]);
 assert.match(html,/id="homePage"/);assert.match(html,/id="orb"/);
 assert.match(html,/seyveo:cinema-opening/);assert.match(html,/seyveo:cinema-finished/);
 assert.match(html,/homeLaunchLogoShown=showBrandSignature\('launch'\)/);
 assert.match(brand,/sv-sayvi-home-cards:not\(\.sv-home-launch-logo-visible\)/);
 assert.match(homeJs,/duration:2600\*speed/);
 assert.match(homeJs,/function finish\(\{spark=false,stayHome=false\}=\{\}\)/);
 assert.match(homeJs,/root\.classList\.remove\('sv-home-launch-pending'\)/);
 const adapted=adaptOriginalHome(html);
 assert.match(adapted,/window\.SEYVEO_LOCAL_VOICE_BRIDGE=\(phrase,surface=null\)=>/);
 for(const [,code] of adapted.matchAll(/<script(?:[^>]*)>([\s\S]*?)<\/script>/g))if(code.trim())new Script(code);
});

test('White standalone PWA skips the optional intro by default and respects reduced motion',async()=>{
 const [html,manifest,homeJs]=await Promise.all([read('index.html'),read('manifest.webmanifest'),read('assets/seyveo-sayvi-handoff-demo.js')]);
 const pwa=JSON.parse(manifest);
 assert.equal(pwa.background_color,'#ffffff');assert.equal(pwa.theme_color,'#ffffff');
 assert.equal(pwa.display,'standalone');assert.match(html,/data-theme="light" data-palette="white"/);
 assert.match(homeJs,/const voiceRequested=params\.get\('sayvi-voice'\)==='1'/);
 assert.match(homeJs,/const showCinema=atHome&&!noIntro&&voiceRequested/);
 assert.match(homeJs,/if\(!showCinema\|\|matchMedia\('\(prefers-reduced-motion: reduce\)'\)\.matches\)\{finish\(\);return;\}/);
 assert.match(homeJs,/if\(document\.hidden\)\{/);
 assert.match(homeJs,/requestAnimationFrame\(launch\)/);
 assert.match(homeJs,/window\.addEventListener\('pagehide',\(\)=>\{/);
 new Script(homeJs);
});
