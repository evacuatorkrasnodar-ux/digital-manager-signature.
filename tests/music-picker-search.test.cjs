const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');

test('one dock magnifier opens scoped search only in the active queue or playlist picker',()=>{
 const source=read('assets/seyveo-2030/music-picker-search.js'),handlers={},watchers=[];
 const d={activeElement:null,addEventListener:(type,fn)=>handlers[type]=fn};
 function button(){
  const attrs=new Map([['aria-label','Поиск']]);return {getAttribute:k=>attrs.get(k)??null,setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k),focus(){d.activeElement=this},closest:()=>b};
 }
 const b=button(),homeButton=button(),makeField=()=>{
  const attrs=new Map();const input={value:'',events:0,focus(){d.activeElement=this},blur(){d.activeElement=null},dispatchEvent(e){assert.equal(e.type,'input');this.events++}};
  return {input,hidden:false,id:'',querySelector:()=>input,contains:node=>node===input,setAttribute:(a,v)=>attrs.set(a,v),removeAttribute:a=>attrs.delete(a),has:a=>attrs.has(a)};
 };
 const queueField=makeField(),playlistField=makeField();let playlistActive=false;
 const collection={hidden:true,dataset:{vq:'picker'},getClientRects:()=>[1],querySelector:()=>queueField};
 const page={hidden:false,dataset:{musicView:'home'},classList:{contains:()=>playlistActive},getClientRects:()=>[1],querySelector:()=>playlistField};
 const library={};d.getElementById=id=>({sayviMusicPage:page,sayviMusicCollection:collection,svMusicLibraryTracks:library}[id]);
 d.querySelectorAll=()=>[b,homeButton];
 const window={addEventListener(){}};
 class MutationObserver{constructor(fn){this.fn=fn}observe(){watchers.push(this.fn)}}
 class Event{constructor(type,options){this.type=type;this.bubbles=options.bubbles}}
 vm.runInNewContext(source,{document:d,window,MutationObserver,Event});
 function click(target=b){let stopped=false;handlers.click({target:{closest:()=>target},preventDefault(){},stopImmediatePropagation(){stopped=true}});return stopped}
 function sync(){watchers.forEach(fn=>fn())}
 assert.equal(click(),false);assert.equal(b.getAttribute('aria-label'),'Поиск');
 collection.hidden=false;sync();assert.equal(queueField.hidden,true);assert.equal(b.getAttribute('aria-expanded'),'false');
 assert.equal(click(),true);assert.equal(queueField.hidden,false);assert.equal(d.activeElement,queueField.input);assert(queueField.has('data-picker-search-open'));
 queueField.input.value='song';sync();assert.equal(queueField.hidden,false);assert.equal(queueField.input.value,'song');
 assert.equal(click(),true);assert.equal(queueField.hidden,true);assert.equal(queueField.input.value,'');assert.equal(queueField.input.events,1);
 collection.hidden=true;playlistActive=true;page.dataset.musicView='library';sync();assert.equal(playlistField.hidden,true);
 assert.equal(click(homeButton),true);assert.equal(playlistField.hidden,false);playlistField.input.value='artist';
 let stopped=false;handlers.keydown({key:'Escape',target:playlistField.input,preventDefault(){},stopImmediatePropagation(){stopped=true}});
 assert(stopped);assert.equal(playlistField.hidden,true);assert.equal(playlistField.input.events,1);
 playlistActive=false;sync();assert.equal(click(),false);assert.equal(b.getAttribute('aria-label'),'Поиск');assert.equal(b.getAttribute('aria-expanded'),null);
 const css=read('assets/seyveo-2030/music-queue.css');
 assert.match(css,/\.sv-queue-picker-field:not\(\[data-picker-search-open\]\)[\s\S]*?display:none!important/);
 assert.match(read('index.html'),/music-picker-search\.js\?v=20261223-dock-search-v1/);
});