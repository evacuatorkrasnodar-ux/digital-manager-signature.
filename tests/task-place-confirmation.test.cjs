const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const script=fs.readFileSync(path.join(__dirname,'../assets/seyveo-task-places-ui.js'),'utf8');
const places=require('../assets/seyveo-task-places.js');

class Node{
 constructor(tag='div'){
  this.tagName=tag;this.children=[];this.listeners={};this.attributes={};this.hidden=false;
  this.style={removeProperty(){},setProperty(){}};this.dataset={};
  this.clientWidth=tag==='button'?330:375;this.clientHeight=tag==='button'?132:560;this.className='';this.textContent='';this.value='';
  this.classList={toggle(){},add:name=>{this.className+=(this.className?' ':'')+name}};
 }
 prepend(...nodes){this.children.unshift(...nodes)}
 focus(){}
 showModal(){this.open=true}
 close(){this.open=false}
 get childElementCount(){return this.children.length}
 getAttribute(key){return this.attributes[key]}
 querySelector(selector){return descendants(this).find(n=>n.className===selector.slice(1))}
 append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node)}}
 insertBefore(node,reference){node.parent=this;this.children.splice(this.children.indexOf(reference),0,node)}
 replaceChildren(...nodes){for(const child of this.children)child.parent=null;this.children=[];this.append(...nodes)}
 remove(){if(this.parent){this.parent.children=this.parent.children.filter(child=>child!==this);this.parent=null}}
 after(node){this.next=node}
 addEventListener(type,callback){(this.listeners[type]??=[]).push(callback)}
 setAttribute(key,value){this.attributes[key]=String(value)}
 click(){for(const fn of this.listeners.click||[])fn({preventDefault(){}})}
}
function descendants(node){return [node,...node.children.flatMap(descendants)]}
function assertOnlyMapCredit(container,cls){
 const links=descendants(container).filter(node=>node.tagName==='a'||node.href);
 assert.equal(links.length,1);
 const [credit]=links;
 assert.equal(credit.className,cls);
 assert.equal(credit.href,'https://www.openstreetmap.org/copyright');
 assert.equal(credit.textContent,'© OpenStreetMap');
 return credit;
}

test('a found branch stays a suggestion until the user confirms the real address',async()=>{
 const dialog=new Node('dialog');dialog.open=true;
 const title=new Node('textarea');title.value='завтра в 18 встретиться с романом в кафе вкусно и точка Краснодар';
 const panel=new Node('section');
 const store={personalTaskDialog:dialog,personalTaskTitle:title,svNewTaskPlacePanel:panel};
 let searched=0;
 const window={
  SEYVEO_TASK_PLACES:places,
  SEYVEO_SEARCH_HUB:{findPlace:async()=>{
   searched++;
   return {name:'Вкусно и точка',address:'Западный Обход, 41 · Краснодар',lat:45.02,lon:38.9};
  }},
  matchMedia:()=>({matches:false}),dispatchEvent:()=>{},addEventListener:()=>{},removeEventListener:()=>{}
 };
 const document={body:new Node('body'),createElementNS:(_,tag)=>new Node(tag),getElementById:id=>store[id],createElement:tag=>new Node(tag)};
 class MutationObserver{observe(){}}
 vm.runInNewContext(script,{window,document,MutationObserver,Event:class{},setTimeout,clearTimeout,encodeURIComponent});
 const editor=window.SEYVEO_TASK_PLACE_EDITOR;
 editor.sync();await editor.lookup();
 assert.equal(searched,1);
 assert.equal(editor.placeForSave(),null,'an unconfirmed branch must not become a saved destination');
 const tiles=descendants(panel).filter(node=>node.className==='sv-place-map-tile');
 assert(tiles.length>0);
 assert(tiles.every(tile=>tile.referrerPolicy==='strict-origin-when-cross-origin'),
  'map tiles must identify their source so OpenStreetMap does not send an Access blocked image');
 assert(descendants(panel).some(node=>node.className==='sv-place-preview-credit'));
 assertOnlyMapCredit(panel,'sv-place-preview-credit');
 assert(descendants(panel).some(node=>node.className==='sv-place-map'&&node.tagName==='button'),
  'tapping the thumbnail must open an in-app map rather than a new browser tab');
 assert.equal(panel.querySelector('.sv-place-confirm').textContent,'Выбрать это место');
 assert.equal(panel.querySelector('.sv-place-suggestion-source').textContent,'Сэйви предлагает это место');
 const mapButton=descendants(panel).find(node=>node.className==='sv-place-map');
 mapButton.click();
 const map=descendants(document.body).find(node=>node.className==='sv-place-map-overlay');
 assert(map,'in-app map overlay opens on demand');
 assert.equal(map.tagName,'dialog');assert(map.open);
 assert(descendants(map).filter(node=>node.className==='sv-place-map-tile').length>4,
  'expanded map loads tiles only when the user opens it');
 assert(!descendants(map).some(node=>/маршрут|старт|такси/iu.test(node.textContent)));
 const credit=assertOnlyMapCredit(map,'sv-place-map-credit');
 const click=target=>({composedPath:()=>[target],preventDefault(){this.blocked=true},stopImmediatePropagation(){}});
 const creditClick=click(credit);
 map.listeners.click.at(-1)(creditClick);
 assert(!creditClick.blocked,'the official licence link may open');
 const otherClick=click({matches:()=>true});
 map.listeners.click.at(-1)(otherClick);
 assert(otherClick.blocked,'navigation from other provider elements stays blocked');
 const zoomButton=descendants(map).find(node=>node.attributes['aria-label']==='Приблизить карту');
 zoomButton.click();
 assert(descendants(map).some(node=>node.className==='sv-place-map-tile'&&node.src.includes('/17/')),
  'zoom changes the real tiles, not a stretched screenshot');
 const viewport=descendants(map).find(node=>node.className==='sv-place-map-viewport');
 const marker=descendants(map).find(node=>node.className.startsWith('sv-place-map-marker'));
 const oldMarker=marker.style.left;
 viewport.listeners.pointerdown[0]({pointerId:1,clientX:90,clientY:100,target:{closest:()=>null}});
 viewport.listeners.pointermove[0]({pointerId:1,clientX:115,clientY:100});
 assert.notEqual(marker.style.left,oldMarker,'dragging moves the map beneath the selected marker');
 viewport.listeners.pointerup[0]({pointerId:1});
 descendants(map).find(node=>node.className==='sv-place-map-close').click();
 assert(!descendants(document.body).some(node=>node.className==='sv-place-map-overlay'));
 mapButton.click();
 const anotherMap=descendants(document.body).find(node=>node.className==='sv-place-map-overlay');
 const header=descendants(anotherMap).find(node=>node.className==='sv-place-map-header');
 header.listeners.pointerdown[0]({pointerId:3,clientX:100,clientY:180,target:{closest:()=>null}});
 header.listeners.pointerup[0]({pointerId:3,clientX:105,clientY:310});
 assert(!descendants(document.body).some(node=>node.className==='sv-place-map-overlay'),
  'swiping down the header closes the in-app map without changing the task');
 assert(dialog.open);assert.equal(editor.placeForSave(),null);
 const button=descendants(panel).find(node=>node.className==='sv-place-confirm');
 assert(button,'the confirmed-location action is visible');
 button.click();
 assert(!descendants(panel).some(node=>node.tagName==='a'&&node.className!=='sv-place-preview-credit'||/маршрут|такси/iu.test(node.textContent)));
 assert.equal(editor.placeForSave()?.address,'Западный Обход, 41 · Краснодар');
});

test('more city branches can be revealed without losing nearest-first ordering',async()=>{
 const dialog=new Node('dialog');dialog.open=true;
 const title=new Node('textarea');title.value='завтра встреча в кафе Ромашка Краснодар';
 const panel=new Node('section');
 const store={personalTaskDialog:dialog,personalTaskTitle:title,svNewTaskPlacePanel:panel};
 const branches=Array.from({length:8},(_,i)=>({name:'Ромашка '+(i+1),
  address:'Красная, '+(i+1)+' · Краснодар',lat:45+i*.001,lon:38.9}));
 const window={SEYVEO_TASK_PLACES:places,SEYVEO_SEARCH_HUB:{findPlace:async()=>({ambiguous:true,nearby:true,candidates:branches})},
  matchMedia:()=>({matches:false}),dispatchEvent:()=>{},addEventListener:()=>{},removeEventListener:()=>{}};
 const document={body:new Node('body'),createElementNS:(_,tag)=>new Node(tag),getElementById:id=>store[id],createElement:tag=>new Node(tag)};
 class MutationObserver{observe(){}}
 vm.runInNewContext(script,{window,document,MutationObserver,Event:class{},setTimeout,clearTimeout,encodeURIComponent});
 const editor=window.SEYVEO_TASK_PLACE_EDITOR;
 editor.sync();await editor.lookup();
 assert.equal(descendants(panel).filter(el=>el.className==='sv-place-choice').length,5);
 assert(descendants(panel).some(el=>el.className==='sv-place-choice-intro'&&el.textContent.includes('ближайшие')));
 const showMore=descendants(panel).find(el=>el.className==='sv-place-refine-trigger'&&el.textContent.includes('Показать ещё'));
 assert(showMore);showMore.click();
 const visible=descendants(panel).filter(el=>el.className==='sv-place-choice');
 assert.equal(visible.length,8);
 assert.equal(descendants(visible[7]).find(el=>el.tagName==='strong').textContent,'Ромашка 8');
});

test('a known venue keeps its address, hours, local photo and separate map',async()=>{
 const dialog=new Node('dialog');dialog.open=true;
 const title=new Node('textarea');title.value='завтра встреча с Романом в кафе вкусно и точка Краснодар';
 const panel=new Node('section');dialog.append(panel);
 const store={personalTaskDialog:dialog,personalTaskTitle:title,svNewTaskPlacePanel:panel};
 const known={name:'Вкусно — и точка · ТРЦ «Красная Площадь»',
  address:'ул. Дзержинского, 100 · Краснодар · 1-й этаж',lat:45.102210,lon:38.983892,
  source:'known-address',photo:'2024-07-11. Краснодар DSC 2268.jpg'};
 const window={SEYVEO_TASK_PLACES:places,
  SEYVEO_SEARCH_HUB:{findPlace:async()=>known},
  matchMedia:()=>({matches:false}),dispatchEvent:()=>{},addEventListener:()=>{},removeEventListener:()=>{}};
 const document={body:new Node('body'),createElementNS:(_,tag)=>new Node(tag),getElementById:id=>store[id],createElement:tag=>new Node(tag)};
 class MutationObserver{observe(){}}
 vm.runInNewContext(script,{window,document,MutationObserver,Event:class{},setTimeout,clearTimeout,encodeURIComponent});
 const editor=window.SEYVEO_TASK_PLACE_EDITOR;
 editor.sync();await editor.lookup();
 const inside=descendants(panel);
 assert(inside.some(el=>el.className==='sv-place-map'));
 assert(inside.some(el=>el.textContent===known.address));
 assertOnlyMapCredit(panel,'sv-place-preview-credit');
 const preview=inside.find(el=>el.className==='sv-place-photo-link');
 assert(preview,'the verified entrance photo is visible next to the map');
 assert(descendants(preview).some(el=>el.src==='assets/seyveo-krasnaya-ploshchad-entrance-2024.jpg'));
 preview.click();
 const viewer=descendants(dialog).find(el=>el.className==='sv-place-photo-lightbox');
 assert(viewer.open);
 const source=descendants(viewer).find(el=>el.tagName==='details');
 assert(source&&!source.open,'the photo opens with the attribution details collapsed');
 assert(source.children.some(el=>el.tagName==='summary'&&el.textContent==='Источник фото'));
 assert(descendants(source).some(el=>el.textContent==='Фото: Andrew Butko'&&el.href.startsWith('https://commons.wikimedia.org/')));
 assert(descendants(source).some(el=>el.textContent==='CC BY-SA 4.0'&&el.href==='https://creativecommons.org/licenses/by-sa/4.0/'));
 descendants(viewer).find(el=>el.className==='sv-place-photo-close').click();
 assert(!viewer.open&&dialog.open);
 editor.load(known);
 assert(descendants(panel).some(el=>el.className==='sv-place-photo-link'));
 const toggle=descendants(panel).find(el=>el.className==='sv-place-info-toggle');
 assert(descendants(toggle).some(el=>el.textContent===places.venueInfo(known).hours));
 const hoursContent=descendants(panel).find(el=>el.className==='sv-place-info-content');
 assert(hoursContent.hidden);
 toggle.click();assert(!hoursContent.hidden);
 assert(descendants(hoursContent).some(el=>el.textContent===places.venueInfo(known).hoursNote));
});

test('Yandex preview does not fetch a photograph or substitute an OpenStreetMap credit',async()=>{
 const dialog=new Node('dialog');dialog.open=true;
 const title=new Node('textarea');title.value='Завтра встреча в кафе Ромашка Краснодар';
 const panel=new Node('section');dialog.append(panel);
 const store={personalTaskDialog:dialog,personalTaskTitle:title,svNewTaskPlacePanel:panel};
 let photoRequests=0;
 const window={SEYVEO_TASK_PLACES:places,dispatchEvent(){},addEventListener(){},removeEventListener(){},
  SEYVEO_SEARCH_HUB:{findPlace:async()=>({name:'Ромашка',address:'Краснодар',lat:45,lon:38.9,
   source:'yandex',websiteURL:'https://example.org/',photo:'Romashka.jpg'}),
   findPlacePhoto(){photoRequests++}}};
 const document={body:new Node('body'),createElementNS:(_,tag)=>new Node(tag),getElementById:id=>store[id],createElement:tag=>new Node(tag)};
 class MutationObserver{observe(){}}
 vm.runInNewContext(script,{window,document,MutationObserver,Event:class{},setTimeout,clearTimeout});
 const editor=window.SEYVEO_TASK_PLACE_EDITOR;editor.sync();await editor.lookup();
 assert.equal(photoRequests,0);
 assert(!descendants(panel).some(el=>el.tagName==='a'||el.tagName==='img'||el.href));
 descendants(panel).find(el=>el.className.includes('sv-place-map-yandex')).click();
 const map=descendants(document.body).find(el=>el.tagName==='dialog');
 assert(map.open);assert(assertOnlyMapCredit(map,'sv-place-map-credit').hidden);
 assert(descendants(map).some(el=>el.textContent==='Повторить'));
 const cancel={preventDefault(){this.prevented=true}};
 map.listeners.cancel[0](cancel);
 assert(cancel.prevented);assert(!map.open);assert(dialog.open);
 assert.equal(editor.placeForSave(),null);
});


test('changing a selected place keeps it until a new candidate is explicitly chosen',async()=>{
 const dialog=new Node('dialog');dialog.open=true;
 const title=new Node('textarea');title.value='Встреча';
 const panel=new Node('section');dialog.append(panel);
 const store={personalTaskDialog:dialog,personalTaskTitle:title,svNewTaskPlacePanel:panel};
 const saved={name:'Прежнее место',address:'Краснодар, ул. Старая, 10',lat:45.1,lon:38.98};
 const different={name:'Новое место',address:'Краснодар, ул. Новая, 25',lat:45.12,lon:38.99};
 let requested='';
 const window={SEYVEO_TASK_PLACES:places,dispatchEvent(){},addEventListener(){},removeEventListener(){},
  SEYVEO_SEARCH_HUB:{findPlace:async proposal=>{requested=proposal.query;return different}}};
 const document={body:new Node('body'),createElementNS:(_,tag)=>new Node(tag),getElementById:id=>store[id],createElement:tag=>new Node(tag)};
 class MutationObserver{observe(){}}
 vm.runInNewContext(script,{window,document,MutationObserver,Event:class{},setTimeout,clearTimeout});
 const editor=window.SEYVEO_TASK_PLACE_EDITOR;editor.load(saved);
 assert.equal(panel.querySelector('.sv-place-edit-selected').textContent,'Изменить место');
 assert.equal(panel.querySelector('.sv-place-confirm'),undefined);
 const search=async()=>{
  panel.querySelector('.sv-place-edit-selected').click();
  assert.equal(editor.placeForSave().name,saved.name);
  panel.querySelector('.sv-place-refine-input').value='Краснодар, ул. Новая, 25';
  panel.querySelector('.sv-place-refine-apply').click();
  await new Promise(resolve=>setImmediate(resolve));
 };
 await search();
 assert.equal(requested,different.address);
 assert.equal(editor.placeForSave().name,saved.name);
 const cancel=descendants(panel).find(node=>node.textContent==='Отменить замену');
 cancel.click();assert.equal(editor.placeForSave().name,saved.name);
 await search();
 panel.querySelector('.sv-place-confirm').click();
 assert.equal(editor.placeForSave().name,different.name);
 assert.equal(panel.querySelector('.sv-place-edit-selected').textContent,'Изменить место');
 assert.equal(panel.querySelector('.sv-place-suggestion-source'),undefined);
});
