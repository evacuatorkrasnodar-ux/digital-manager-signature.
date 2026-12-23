const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');

test('select all uses native picker row handlers, excludes queued tracks and stays scoped to a group',()=>{
 const source=read('assets/seyveo-2030/music-picker-bulk.js'),watchers=[];
 const d={addEventListener(){}};
 class Node {
  constructor(){this.attrs={};this.children=[];this.handlers={};this.hidden=false;this.textContent='';}
  addEventListener(type,fn){this.handlers[type]=fn}
  setAttribute(k,v){this.attrs[k]=String(v)}
  getAttribute(k){return this.attrs[k]??null}
  append(n){this.children.push(n)}
  remove(){this.removed=true}
  before(n){this.bar=n}
  click(){this.handlers.click?.()}
 }
 d.createElement=()=>new Node();
 const picked=new Set(),calls=[];
 function row(id,{disabled=false,selected=false}={}){
  const n=new Node();n.disabled=disabled;n.setAttribute('aria-pressed',selected);if(selected&&!disabled)picked.add(id);
  n.click=()=>{assert.equal(n.disabled,false);const on=n.getAttribute('aria-pressed')!=='true';n.setAttribute('aria-pressed',on);if(on)picked.add(id);else picked.delete(id);calls.push(id)};
  return n;
 }
 const a=row('a'),b=row('b',{selected:true}),already=row('already',{disabled:true,selected:true}),excluded=row('outside',{selected:true});
 const list=new Node();let visible=[a,b,already];list.querySelectorAll=sel=>sel==='.sv-queue-picker-row'?visible:[];
 const root={querySelector:()=>list};
 let playlistActive=false;const collection={hidden:true,dataset:{vq:'picker'},querySelector:()=>root},page={hidden:false,dataset:{musicView:'home'},classList:{contains:()=>playlistActive},querySelector:()=>root};
 d.getElementById=id=>({sayviMusicPage:page,sayviMusicCollection:collection,svMusicLibraryTracks:new Node()}[id]);
 class MutationObserver{constructor(fn){this.fn=fn}observe(node){watchers.push({node,fn:this.fn})}disconnect(){}}
 vm.runInNewContext(source,{document:d,MutationObserver});
 const refresh=()=>watchers.filter(x=>x.node===collection||x.node===page||x.node===list).forEach(x=>x.fn());
 collection.hidden=false;refresh();const bar=list.bar,button=bar.children[0];
 assert.equal(button.textContent,'Выбрать все');button.click();
 assert.deepEqual(calls,['a']);assert.deepEqual([...picked].sort(),['a','b','outside']);assert.equal(button.textContent,'Снять выбор');
 button.click();assert.deepEqual(calls,['a','a','b']);assert.deepEqual([...picked],['outside']);assert.equal(button.textContent,'Выбрать все');
 visible=[];refresh();assert.equal(bar.hidden,true);
 visible=[a];refresh();assert.equal(bar.hidden,false);button.click();assert.deepEqual([...picked].sort(),['a','outside']);
 collection.hidden=true;playlistActive=true;page.dataset.musicView='library';refresh();const playlistButton=list.bar.children[0];assert.equal(playlistButton.textContent,'Снять выбор');
 collection.hidden=true;playlistActive=false;refresh();assert.equal(bar.removed,true);
 assert.match(read('assets/seyveo-2030/music-queue.css'),/\.sv-picker-select-tools\[hidden\]\{display:none!important\}/);
});

test('group polish reuses actual covers and leaves artist rows and ambiguous albums untouched',()=>{
 const source=read('assets/seyveo-2030/music-picker-bulk.js');
 const start=source.indexOf(' function polishGroups(){'),end=source.indexOf(' function paint(){',start);
 assert.ok(start>=0&&end>start);
 class Node{
  constructor(text=''){this.textContent=text;this.children=[];this.dataset={};this.classList={add:()=>{}}}
  append(n){this.children.push(n)}
  setAttribute(){}
  querySelector(){return this.label}
  before(n){this.beforeNode=n}
 }
 function group(name){const row=new Node();row.label=new Node(name);return row}
 const tracks=[{album:'Album',artist:'Artist',artwork:'blob:actual'},{album:'Duplicate',artist:'A'},{album:'Duplicate',artist:'B'}];
 const playlists=[{id:'p1',name:'Playlist'}],artCalls=[];
 const window={SEYVEO_MUSIC:{browseTracks:()=>tracks},SEYVEO_MUSIC_DOCK:{browsePlaylists:()=>playlists,paintBrowsePlaylistCover:(art,id)=>{artCalls.push(id);return true}}};
 let category=1,groups=[];
 const picker={querySelector:()=>({children:[0,1,2,3].map(i=>({getAttribute:()=>String(i===category)}))})},list={querySelectorAll:()=>groups},d={createElement:()=>new Node()};
 const polish=new Function('window','picker','list','d',source.slice(start,end)+';return polishGroups;')(window,picker,list,d);
 const artist=group('Artist');groups=[artist];polish();assert.equal(artist.label.beforeNode,undefined);
 category=2;const album=group('Album'),dup=group('Duplicate');groups=[album,dup];polish();
 assert.equal(album.label.beforeNode.children[0].children[0].src,'blob:actual');assert.equal(dup.label.beforeNode,undefined);
 category=3;const playlist=group('Playlist');groups=[playlist];polish();polish();assert.deepEqual(artCalls,['p1']);assert.ok(playlist.label.beforeNode);
});
