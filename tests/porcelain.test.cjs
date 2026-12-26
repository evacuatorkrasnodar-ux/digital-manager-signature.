'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),test=require('node:test');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
const health=read('assets/seyveo-health-next.js'),browser=read('assets/seyveo-browser.js');
const search=read('assets/seyveo-global-search.js'),family=read('assets/seyveo-family-chat.js');
const css=read('assets/seyveo-2030/porcelain.css');
function slice(source,start,end){
 const from=source.indexOf(start),to=source.indexOf(end,from+start.length);
 assert.ok(from>=0&&to>from,start);
 return source.slice(from,to);
}
test('Both entry points load the same design and all local illustrations exist',()=>{
 for(const page of ['index.html','sayvi-chat-new.html']){
  const html=read(page);
  assert.equal((html.match(/<link[^>]+seyveo-2030\/porcelain\.css/g)||[]).length,1);
 }
 const names=new Set(Array.from((css+health).matchAll(/porcelain\/([a-z]+\.webp)/g),m=>m[1]));
 assert.equal(names.size,11);
 for(const name of names){
  const data=fs.readFileSync(path.resolve(__dirname,'../assets/seyveo-2030/porcelain',name));
  assert.equal(data.toString('ascii',0,4),'RIFF');
  assert.equal(data.toString('ascii',8,12),'WEBP');
  assert.equal(data.readUInt32LE(4)+8,data.length);
 }
});
test('Seven local dates across years, missing nights and invalid durations',()=>{
 const api=vm.runInNewContext(slice(health,'const pad=','const dateText=')+
  slice(health,'function sleepDuration','function sleepSummary')+'({sleepSeries,sleepDuration})');
 const week=api.sleepSeries([{date:'2026-12-31',hours:7.5},{date:'2027-01-01',hours:31},
  {date:'2027-01-02',hours:6.25}],new Date(2027,0,2,12));
 assert.equal(week.length,7);
 assert.equal(week[0].date,'2026-12-27');
 assert.equal(week[4].hours,7.5);
 assert.equal(week[5].hours,undefined);
 assert.equal(week[6].hours,6.25);
 assert.equal(api.sleepDuration(week[6].hours),'6 ч 15 мин');
});
test('Measurements have no example fallback and doses use actual slot keys',()=>{
 const nodes=[];
 const append=(tag,name,text)=>{
  const n={tag,name,text,dataset:{},style:{},setAttribute(){}};
  nodes.push(n);return n;
 };
 const ui=vm.runInNewContext(slice(health,'function pulseDial','function updateHealthAction')+
  '({pulseDial,medicineSummary})',{append,ico:()=>'',day:()=>1,medDay:1,dateText:String});
 ui.pulseDial(null);
 assert.equal(nodes[0].dataset.go,'pulse-measure');
 assert.equal(nodes[1].text,'Пульс');
 nodes.length=0;ui.pulseDial({date:1,p:81});
 assert.equal(nodes[0].dataset.go,'pulse');
 assert.equal(nodes[1].text,'81');
 ui.medicineSummary({medLogs:{a:'taken',b:'skipped',old:'taken'}},[{logKey:'a'},{logKey:'b'}]);
 assert.ok(nodes.some(n=>n.text==='1 из 2'));
 assert.equal(nodes.at(-1).style.width,'50%');
});
test('The illustration and in-session shortcuts never replace dedicated search pickers',()=>{
 const cond=slice(search,'const general=!medicalScope','screen.toggleAttribute(\'data-pearl-global\'');
 const defaults={medicalScope:false,taskLookup:null,contactsScope:false,documentCreatePicker:null,musicPickerSelection:null,
  screen:{classList:{contains:()=>true}},searchContext:()=>({kind:'global'}),radioContext:()=>false,podcastContext:()=>false};
 const general=options=>vm.runInNewContext(cond+'general',{...defaults,...options});
 assert.equal(general({}),true);
 for(const scope of ['medicalScope','taskLookup','contactsScope','documentCreatePicker','musicPickerSelection'])assert.equal(general({[scope]:true}),false);
 for(const kind of ['documents','health','music','calendar','mail'])assert.equal(general({searchContext:()=>({kind})}),false);
 assert.equal(general({radioContext:()=>true}),false);
 assert.equal(general({podcastContext:()=>true}),false);
 assert.doesNotMatch(slice(search,'let recentSections=[]','function render(){'),/(localStorage|sessionStorage|fetch\()/);
});
test('Switching the family tabs stashes a draft and only shows the active panel',()=>{
 const tabs=['chat','plans'].map(svfTab=>({dataset:{svfTab},setAttribute(k,v){this[k]=v}}));
 const panels=['list','chat','plans'].map(svfPanel=>({dataset:{svfPanel}}));
 let stashed=0;
 const env={dialog:{dataset:{familyView:'chat'},querySelectorAll:s=>s.includes('tab')?tabs:panels,toggleAttribute(){}},
  stashDraft(){stashed++},activeRoom:{id:'family',name:'Семья'},defaultRoom:{id:'family'},roomMenu:{},
  listMenu:{},createForm:{},familyTabs:{},$:()=>({}),renderPlans(){},renderMessages(){},updateFavorite(){},
  requestAnimationFrame(){},syncFamilyJump(){},renderRoomList(){},plansBack:'list'};
 const change=vm.runInNewContext(slice(family,'function changeTab(','let familyFullHeight=')+'changeTab',env);
 change('plans');assert.equal(stashed,1);assert.equal(env.plansBack,'chat');
 assert.deepEqual(panels.map(p=>p.hidden),[true,true,false]);
 assert.equal(tabs[1]['aria-selected'],'true');
 change('chat');assert.deepEqual(panels.map(p=>p.hidden),[true,false,true]);
 change('list');assert.equal(env.familyTabs.hidden,true);
});
test('Reading mode toggles in place and saving the offline article stays idempotent',()=>{
 const nodes=new Map();
 function element(){
  const n={attributes:{},hidden:false,events:{},classes:new Set(),
   setAttribute(k,v){this.attributes[k]=v},addEventListener(k,cb){this.events[k]=cb},
   querySelector(s){if(!nodes.has(s))nodes.set(s,element());return nodes.get(s)}};
  n.classList={toggle(k){if(n.classes.delete(k))return false;n.classes.add(k);return true}};
  return n;
 }
 let mounted,stored='[]';
 const storage={getItem:()=>stored,setItem:(key,v)=>{stored=v}};
 const dock=read('assets/seyveo-browser-dock.js');
 const controller=vm.runInNewContext(slice(dock,'const readingKey=',"function saveReading(")+
  dock.split('\n').find(line=>line.includes('function saveReading('))+
  '\n({saveReading,hasReading:url=>readingItems().includes(url)})',{localStorage:storage,document:{dispatchEvent(){}},Event});
 const api=vm.runInNewContext(slice(browser,'const journalUrl=','function render(){')+
  '({showJournal,journalUrl})',{window:{SEYVEO_BROWSER_DOCK:controller},document:{createElement:element,addEventListener(){},dispatchEvent(){}},Event,
   root:{toggleAttribute(){}},$:()=>({after:n=>{mounted=n}})});
 api.showJournal(true);
 const reader=nodes.get('.pearl-reader');reader.events.click();
 assert.equal(reader.attributes['aria-pressed'],'true');
 assert.ok(mounted.classes.has('is-reading'));
 reader.events.click();assert.equal(reader.attributes['aria-pressed'],'false');
 const save=nodes.get('.pearl-save');save.events.click();save.events.click();
 assert.deepEqual(JSON.parse(stored),[api.journalUrl]);
 assert.equal(save.disabled,true);
 api.showJournal(false);assert.equal(mounted.hidden,true);
 assert.match(browser,/showNativeSite\(journalPage\?null:url\)/);
 assert.match(browser,/if\(nativeSite\|\|isDemo\|\|journalPage\)/);
});
