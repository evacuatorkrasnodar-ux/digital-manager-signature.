const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'..','assets/seyveo-2030/music-library-picker.js'),'utf8');
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.handlers={};this.className='';this.classList={add:k=>{this.className+=' '+k}};this.scrollTop=0;this.scrollLeft=0;this.value='';this.isConnected=true}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){for(const child of this.children)child.isConnected=false;this.children=nodes}
 setAttribute(k,v){this.attrs[k]=String(v)}
 getAttribute(k){return this.attrs[k]}
 addEventListener(k,fn){(this.handlers[k]??=[]).push(fn)}
 click(){if(!this.disabled)for(const fn of this.handlers.click||[])fn()}
 querySelectorAll(q){const found=[];const match=e=>q.startsWith('.')?e.className.split(' ').includes(q.slice(1)):q==='[data-track-id]'?!!e.dataset.trackId:false;for(const child of this.children){if(match(child))found.push(child);found.push(...child.querySelectorAll(q))}return found}
 scrollIntoView(){}
}
function fixture(queue=true){
 const document={createElement:tag=>new Element(tag)},window={SEYVEO_MUSIC_GALLERY:{at:i=>'cover'+i,apply:(a,name)=>a.dataset.svGallery=name}};
 vm.runInNewContext(source,{window,document});
 const root=new Element('section'),search=new Element('input'),results=new Element('div');
 const library=[{artKey:'a',title:'A',artist:'Alpha',index:0},{artKey:'b',title:'B',artist:'Beta',index:1},{artKey:'c',title:'B',artist:'Beta',index:2}];
 const item=t=>({kind:'track',key:t.artKey,title:t.title,subtitle:t.artist,ids:[t.artKey],cover:t});
 const sections=[{key:'favorites',label:'Избранное',items:[item(library[1])]},{key:'artists',label:'Исполнители',items:[{kind:'artist',title:'Beta',ids:['b','c'],key:'beta',cover:library[1]}]},{key:'tracks',label:'Песни',items:library.map(item)},{key:'playlists',label:'Плейлисты',items:[{kind:'playlist',key:'p',title:'В дорогу',ids:['a','c'],cover:library[0],playlistId:'p'}]}];
 const selected=new Set(queue?[]:['a']),changed=[];
 const ctl=window.SEYVEO_LIBRARY_PICKER.mount({root,search,results,sections,library,selected,disabled:new Set(queue?['a']:[]),queued:new Set(queue?['b']:[]),onChange:()=>changed.push([...selected]),title:'Choose'});
 return {root,search,results,selected,changed,ctl,all:()=>results.querySelectorAll('.sv-shared-picker-all'),rows:()=>results.querySelectorAll('.sv-queue-picker-row'),shelves:()=>results.querySelectorAll('.sv-shared-picker-shelf')};
}
test('shared selector shows actual categories; All Songs opens track selection, current playback is excluded, and duplicate titles use exact ids',()=>{
 const f=fixture();
 assert.equal(f.shelves().length,4);
 f.all()[0].click();assert.equal(f.rows().length,3);assert.equal(f.rows()[0].disabled,true);f.rows()[0].click();assert.equal(f.selected.size,0);
 f.rows()[1].click();assert.deepEqual([...f.selected],['b']);
 assert.equal(f.root.svSelectMusicTrack('c'),true);assert.deepEqual([...f.selected],['b','c']);
 assert.equal(f.root.svSelectMusicTrack('a'),false);
 assert.equal(f.ctl.back(),true);assert.equal(f.shelves().length,4);
 assert.equal(f.ctl.back(),false);
});
test('group selection and switching shelves keep the unsaved draft; playlist uses same component and allows current song',()=>{
 const f=fixture(false);assert.deepEqual([...f.selected],['a']);
 const artist=f.shelves().find(s=>s.dataset.key==='artists').children[0];artist.children[0].click();assert.equal(f.rows().length,2);
 f.rows()[1].click();assert.deepEqual([...f.selected],['a','c']);assert.equal(f.root.svLibraryPickerBack(),true);
 const favorite=f.shelves().find(s=>s.dataset.key==='favorites').children[0];favorite.click();assert.deepEqual([...f.selected],['a','c','b']);
 f.root.svSelectMusicTrack('a');assert.equal(f.selected.size,3);
 assert.equal(f.rows()[0].getAttribute('aria-pressed'),'true');
});

test('genre labels wrap within the tile and direction cards use their original artwork; shelves scroll to true viewport edges',()=>{
 const css=fs.readFileSync(path.join(__dirname,'..','assets/seyveo-2030/music-queue.css'),'utf8');
 assert.match(source,/a\.append\(node\('span','sv-shared-picker-genre-label',item\.title\)\)/);
 assert.match(css,/sv-shared-picker-genre-label\{[\s\S]*?-webkit-line-clamp:2[\s\S]*?font:630 clamp\(13px,3\.8vw,18px\)/);
 assert.match(css,/sv-shared-picker-group-art\)\.sv-direction-art\{\s*background:url\("music-prints-pearl\.webp"\)/);
 const edges=css.slice(css.indexOf('/* Give the selection shelves'));
 assert.match(edges,/sv-queue-picker-results\{[\s\S]*?width:100vw!important[\s\S]*?padding-inline:/);
 assert.match(edges,/sv-shared-picker-shelf\{[\s\S]*?width:100vw!important[\s\S]*?margin-inline:calc\(\(100% - 100vw\)\/2\)/);
});

test('group plus selects all eligible songs, mixed state reflects overlaps, and full check removes only that group',()=>{
 const f=fixture();const artist=f.shelves().find(s=>s.dataset.key==='artists').children[0],mark=artist.children[1],favorite=f.shelves().find(s=>s.dataset.key==='favorites').children[0];
 assert.equal(mark.getAttribute('aria-pressed'),'false');favorite.click();assert.equal(mark.getAttribute('aria-pressed'),'mixed');
 mark.click();assert.deepEqual([...f.selected],['b','c']);assert.equal(mark.getAttribute('aria-pressed'),'true');assert.equal(favorite.getAttribute('aria-pressed'),'true');assert.equal(f.shelves().length,4);
 mark.click();assert.equal(f.selected.size,0);assert.equal(mark.getAttribute('aria-pressed'),'false');assert.equal(favorite.getAttribute('aria-pressed'),'false');
 artist.children[0].click();assert.equal(f.rows().length,2);f.root.svLibraryPickerBack();
 const all=f.all().find(x=>x.getAttribute('aria-label')==='Все: Исполнители');all.click();
 const row=f.results.querySelectorAll('.sv-shared-picker-group-row')[0];row.children[1].click();assert.deepEqual([...f.selected],['b','c']);assert.equal(row.children[1].getAttribute('aria-pressed'),'true');
});

test('playlist group adds only eligible songs, reflects selections across categories, and never opens playback',()=>{
 const f=fixture(),playlist=f.shelves().find(s=>s.dataset.key==='playlists').children[0],mark=playlist.children[1];
 mark.click();assert.deepEqual([...f.selected],['c']);assert.equal(mark.getAttribute('aria-pressed'),'true');assert.equal(f.shelves().length,4);
 const artist=f.shelves().find(s=>s.dataset.key==='artists').children[0];assert.equal(artist.children[1].getAttribute('aria-pressed'),'mixed');
 playlist.children[0].click();assert.equal(f.rows().length,2);assert.equal(f.rows()[0].disabled,true);assert.equal(f.rows()[1].getAttribute('aria-pressed'),'true');
});

test('picker headers use the actual shared frosted color and reserve space for scrolling',()=>{
 const css=fs.readFileSync(path.join(__dirname,'..','assets/seyveo-2030/music-queue.css'),'utf8'),finish=css.slice(css.indexOf('/* Same frosted material'));
 assert.match(finish,/--sv-picker-frost:var\(--sv-frost-header,#edf5f2\)/);
 assert.match(finish,/sv-queue-picker-panel\[data-sv-shared-library-picker="1"\]::before\{[\s\S]*?content:""!important[\s\S]*?height:calc\(var\(--sv-picker-header-h\) \+ var\(--sv-picker-bar-h\)\)[\s\S]*?background:var\(--sv-picker-frost\)!important/);
 assert.match(finish,/sv-queue-picker-head\{[^}]*position:absolute!important[^}]*background:transparent!important;backdrop-filter:none!important/);
 assert.match(finish,/sv-picker-select-tools:not\(\[hidden\]\)\{[^}]*background:transparent!important;[^}]*backdrop-filter:none!important/);
 assert.match(finish,/padding-block-start:calc\(var\(--sv-picker-header-h\) \+ var\(--sv-picker-bar-h\) \+ 9px\)/);
 assert.match(finish,/sv-pl-picker-open:has\(#svMusicLibraryTracks\[data-sv-shared-library-picker="1"\]\)>header.sv-music-head\{[\s\S]*?background:var\(--sv-frost-header,#edf5f2\)/);
 assert.match(finish,/text-shadow:none!important/);
 assert.doesNotMatch(finish,/color-mix\(|--vq-page|--vin-page/);
});
