const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const html = read('index.html');
const manifest = JSON.parse(read('manifest.webmanifest'));
const css = read('assets/seyveo-2030/interface.css');
const startup = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .find(([, source]) => source.includes('function syncSeyveoSystemBars()'))[1];
const runtime = html.match(/const state=\{theme:'light',history:\[\]\};[\s\S]*?function applyTheme\(\)\{[\s\S]*?\n\}/)[0];

function launch({ua='Android', platform, theme='light', systemDark=false, blocked=false}={}) {
  const attrs = new Set(), classes = new Set(), styles = new Map(), events = {};
  let onChange, writes = 0;
  let color = html.match(/<meta name="theme-color" content="([^"]+)"/)[1];
  const meta = {
    dataset:{androidLight:html.match(/data-android-light="([^"]+)"/)[1]},
    get content(){return color}, set content(value){color=value; writes++}
  };
  const root = {
    dataset:{}, classList:{contains:name=>classes.has(name)},
    hasAttribute:key=>attrs.has(key), toggleAttribute:(key,on)=>on?attrs.add(key):attrs.delete(key),
    style:{getPropertyValue:key=>styles.get(key), setProperty:(key,value)=>styles.set(key,value)}
  };
  const matchMedia = () => ({matches:systemDark});
  const context = vm.createContext({
    document:{documentElement:root, querySelector:s=>s==='meta[name="theme-color"]'?meta:null, querySelectorAll:()=>[]},
    navigator:{userAgent:ua,userAgentData:{platform}}, location:{hash:''}, setTimeout(){}, $:()=>null,
    localStorage:{getItem(){if(blocked)throw Error('Storage disabled');return JSON.stringify({theme})}},
    matchMedia, window:{matchMedia,addEventListener:(name,fn)=>{events[name]=fn}},
    MutationObserver:class {
      constructor(fn){onChange=fn}
      observe(node,opts){
        assert.equal(node,root);
        assert.deepEqual([...opts.attributeFilter].sort(),['class','data-s30-player-theme','data-s30-scene']);
      }
    }
  });
  vm.runInContext(startup,context);
  vm.runInContext(runtime,context);
  return {
    classes, meta, events, data:root.dataset, change:onChange,
    get writes(){return writes}, get edge(){return styles.get('--s30-edge-color')},
    apply(theme){context.choice=theme;vm.runInContext('state.theme=choice;applyTheme()',context)}
  };
}

test('standalone launch keeps system controls and matches the Android startup surface',()=>{
  const app=launch();
  assert.equal(manifest.display,'standalone');
  assert.match(html,/name="viewport" content="[^"]*viewport-fit=cover/);
  assert.equal(app.edge,manifest.background_color);
  assert.equal(app.meta.content,manifest.theme_color);
  assert.equal(launch({blocked:true}).edge,app.edge);
  assert.equal(launch({ua:'Mobile',platform:'Android'}).edge,app.edge);
  assert.doesNotMatch(startup,/requestFullscreen|exitFullscreen/);
});

test('night weather, search and Home restore the right edge after a theme change',()=>{
  const app=launch({theme:'auto',systemDark:true});
  assert.equal(app.meta.content,'#191e24');
  assert.equal(app.data.palette,'graphite');
  app.classes.add('s30-home');
  app.data.s30Scene='hello';app.change();
  assert.equal(app.edge,'#191e24');
  app.data.s30Scene='night';app.change();
  assert.equal(app.edge,'#041925');
  app.apply('sapphire');
  assert.equal(app.meta.content,app.edge);
  assert.equal(app.edge,'#041925');
  app.classes.add('sv-global-search-open');app.change();
  assert.equal(app.edge,'#101724');
  app.classes.delete('sv-global-search-open');app.change();
  assert.equal(app.edge,'#041925');
  app.data.s30Scene='day';app.change();
  assert.equal(app.edge,manifest.theme_color);
  app.classes.delete('s30-home');app.classes.add('s30-world');app.change();
  assert.equal(app.edge,'#053537');
  app.classes.clear();app.change();
  assert.equal(app.edge,'#101724');
  const before=app.writes;
  app.change();app.events.pageshow();
  assert.equal(app.writes,before);
});

test('stored graphite becomes signature sapphire, distinct from Midnight and White Velvet',()=>{
  const app=launch({theme:'graphite'});
  assert.equal(app.meta.content,'#191e24');
  assert.equal(app.data.palette,'graphite');
  assert.match(html,/data-theme-choice="graphite"[^>]*>.*?<strong>Тёмный сапфир<\/strong>/);
  assert.match(html,/manage-theme-swatch-graphite\{background:linear-gradient\(145deg,#65727b,#191e24\)/);
  assert.match(html,/--sv-signature-sapphire:radial-gradient\(ellipse at 50% 39%,#252d34 0%,#191e24 45%,#101418 85%\)/);
  assert.match(html,/data-theme-choice="sapphire"[^>]*>.*?<strong>Midnight Sapphire<\/strong>/);
  app.classes.add('s30-home');app.data.s30Scene='hello';app.change();
  assert.equal(app.edge,'#191e24');
  app.apply('sapphire');assert.equal(app.edge,manifest.theme_color);
  app.apply('light');assert.equal(app.edge,manifest.theme_color);
  app.apply('auto');assert.equal(app.data.palette,'white');
});

test('player appearance overrides only the visible player and returns to the saved palette',()=>{
  const app=launch({theme:'plum'});
  app.classes.add('s30-home');app.data.s30Scene='song';
  app.data.s30PlayerTheme='dark';app.change();
  assert.equal(app.meta.content,'#083332');
  app.data.s30PlayerTheme='light';app.change();
  assert.equal(app.meta.content,'#ffffff');
  app.classes.clear();app.change();
  assert.equal(app.edge,'#1c1b1a');
  app.classes.add('sv-music-player-open');app.change();
  assert.equal(app.edge,'#ffffff');
  app.classes.clear();app.change();
  assert.equal(app.meta.content,'#1c1b1a');
});

test('iPhone and desktop keep their original theme colors without the Android observer',()=>{
  for(const ua of ['iPhone','Windows NT 10.0']){
    const app=launch({ua});
    assert.equal(app.meta.content,'#f9fafb');
    assert.equal(app.change,undefined);
    assert.equal(app.edge,undefined);
    app.classes.add('s30-home');app.data.s30Scene='night';
    app.apply('dark');
    assert.equal(app.meta.content,'#111917');
    app.apply('light');
    assert.equal(app.meta.content,'#f9fafb');
  }
});

test('edge paint stays below controls and reuses the existing vertical insets',()=>{
  assert.match(css,/padding:var\(--sky30\) 0 var\(--floor30\)!important/);
  assert.match(css,/top:calc\(var\(--sky30\) \+ 4px\)!important/);
  assert.match(css,/bottom:calc\(var\(--floor30\) \+ 6px\)/);
  assert.match(css,/background:var\(--s30-edge-wash\),var\(--wash30\)!important/);
  for(const side of ['left','right']){
    assert.ok(css.includes('--s30-'+side+':env(safe-area-inset-'+side+',0px)'));
    assert.ok(css.includes('padding-'+side+':var(--s30-'+side+')!important'));
  }
  assert.ok(css.includes('calc(100% - var(--s30-left) - var(--s30-right))'));
});
