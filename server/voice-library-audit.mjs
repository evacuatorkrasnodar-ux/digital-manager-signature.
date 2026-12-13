/* Read-only voice QA. No microphone, network or synthesis. */
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import vm from 'node:vm';
import {createFixedVoiceCache,hybridPhrases,clockPhrase,normalizeClockPhrase,isFixedVoicePhrase,APPROVED_SHA} from './voice-cache.mjs';
const m=JSON.parse(await readFile(new URL('./seyveo-voice-school/voice-cache-phrases.json',import.meta.url),'utf8'));
const source=await readFile(new URL('../assets/seyveo-command-engine.js',import.meta.url),'utf8');
const tests=[];
function check(name,fn){try{if(!fn())throw Error('Assertion failed');tests.push({name,ok:true});}catch(e){tests.push({name,ok:false,error:String(e.message||e)});}}
const w={navigator:{onLine:true}},elements={};
vm.runInNewContext(source,{window:w,document:{getElementById:id=>elements[id]||null,querySelector:()=>null},location:{hash:'#home'},console},{timeout:2000});
const engine=w.SEYVEO_COMMAND;
const scenarios={hello:'Сэйви, привет!',morning:'Доброе утро',day:'Добрый день',evening:'Добрый вечер',night:'Доброй ночи',mood:'Как дела?',presence:'Ты здесь?',thanks:'Спасибо!',praise:'Молодец!',identity:'Кто ты?',joke:'Пошути',cheer:'Подбодри меня',compliment:'Скажи комплимент',tired:'Я устал',laugh:'Смешно'};
const plan=new Set(hybridPhrases);
for(const [key,lines] of Object.entries(m.personality||{})){
 check('library:'+key,()=>lines.length>=2&&new Set(lines).size===lines.length&&lines.every(p=>plan.has(p)&&isFixedVoicePhrase(p)));
 if(scenarios[key])for(let i=0;i<lines.length*2;i++)check('rotation:'+key+':'+i,()=>engine.handle(scenarios[key])?.message===lines[i%lines.length]);
}
for(let i=0;i<1440;i++){const h=Math.floor(i/60),n=i%60;check('clock:'+i,()=>normalizeClockPhrase('Сейчас '+String(h).padStart(2,'0')+':'+String(n).padStart(2,'0')+'.')===clockPhrase(h,n));}
for(const [q,intent] of Object.entries({'Сэйви, ну, вруби музон!':'music.play','ну ээ скок времени':'time','слушай, чуть громче':'music.louder','crjkmrj dhtvtyb':'time','drk.xb vepsre':'music.play','ну погромче давай':'music.louder','Сэйви, чё за песня?':'music.what','громкость пополам':'music.volume','здарова':'hello','пасиб':'thanks','давай прикол':'social.joke'}))check('natural:'+q,()=>engine.understand(q)===intent);
for(const q of ['не включай музыку','не надо включать музыку','я не хочу музыку','если включить музыку что будет','почему ты не включаешь музыку','включи музыку и выключи звук','не ставь будильник','не добавляй в избранное','скажи как включить музыку','не надо громче','я сказал не включай музыку','музыка или радио','ну не включай музыку'])check('negative:'+q,()=>[null,'music.nochange'].includes(engine.understand(q))&&!engine.understandQuick(q));
for(const [kind,lines] of Object.entries(m.fallbacks||{})){
 check('fallback-library:'+kind,()=>lines.every(p=>plan.has(p)&&isFixedVoicePhrase(p)));
 for(let i=0;i<lines.length*2;i++)check('fallback-rotation:'+kind+':'+i,()=>engine.fallback('тест',kind)?.message===lines[i%lines.length]);
}
check('fallback:question',()=>engine.fallback('Почему небо синее?')?.intent==='fallback.conversationOffer');
check('fallback:clarify',()=>engine.fallback('эм вот это')?.status==='clarify');
check('private-text:not-cached',()=>!isFixedVoicePhrase('Проверочный произвольный текст личного разговора.'));
check('unknown:not-falsely-handled',()=>engine.handle('Какая температура на Солнце?')===null);
check('music:unavailable-not-success',()=>engine.handle('Включи музыку')?.status==='unavailable');
check('care:unavailable-not-success',()=>engine.handle('Сколько я выпил воды сегодня?')?.status==='unavailable');
check('watch:unavailable-not-success',()=>engine.handle('Открой часы')?.status==='unavailable');
check('alarm:not-falsely-set',()=>engine.handle('Поставь будильник на 8 утра')?.status==='unavailable');
let playing=false,index=0,favorite=false,volume=.5,shuffle=false,repeat='off';
elements.sayviMusicAudio={duration:180,currentTime:0};
w.SEYVEO_MUSIC={state:()=>({playing,source:'local',trackIndex:index,trackId:'qa-track',loaded:true,shuffle,repeat}),resumeLocalMusic:()=>{playing=true;return true},studioToggle:()=>{playing=!playing},studioNavigate:d=>{index+=d;return true},browseTracks:()=>[{artKey:'qa-track',favorite}],toggleCurrentFavorite:()=>{favorite=!favorite},studioShuffle:()=>{shuffle=!shuffle},studioRepeat:()=>{repeat=({off:'one',one:'all',all:'off'})[repeat]}};
w.SEYVEO_ADAPTIVE_SOUND={baseVolume:()=>volume,setBaseVolume:v=>{volume=v;return true}};
for(const [q,key,before,after] of [
 ['Включи музыку','musicStart',()=>{playing=false},()=>playing],
 ['Пауза','musicPause',()=>{playing=true},()=>!playing],
 ['Следующий трек','musicNext',()=>{index=1},()=>index===2],
 ['Предыдущий трек','musicPrevious',()=>{index=2},()=>index===1],
 ['Добавь в избранное','favorite',()=>{playing=true;favorite=false},()=>favorite],
 ['Сделай громче','louder',()=>{playing=true;volume=.5},()=>volume>.5],
 ['Сделай тише','quieter',()=>{playing=true;volume=.5},()=>volume<.5],
 ['Включи перемешивание','shuffle',()=>{shuffle=false},()=>shuffle],
 ['Выключи перемешивание','order',()=>{shuffle=true},()=>!shuffle],
 ['Повторяй этот трек','repeat',()=>{repeat='off'},()=>repeat==='one']
]){
 const lines=m.personality?.[key];if(!lines)continue;
 for(let i=0;i<lines.length;i++)check('action:'+key+':'+i,()=>{before();const out=engine.handle(q);return out?.message===lines[i]&&after()&&['changed','requested'].includes(out.status)});
}
function inspectWav(b){
 let fmt=null,pcm=null;
 if(b.length<44||b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WAVE'||b.readUInt32LE(4)+8!==b.length)throw Error('RIFF');
 for(let p=12;p+8<=b.length;){const tag=b.toString('ascii',p,p+4),size=b.readUInt32LE(p+4),s=p+8;if(s+size>b.length)throw Error('chunk');if(tag==='fmt '&&size>=16)fmt={format:b.readUInt16LE(s),channels:b.readUInt16LE(s+2),rate:b.readUInt32LE(s+4),bits:b.readUInt16LE(s+14)};if(tag==='data')pcm=b.subarray(s,s+size);p=s+size+(size%2);}
 if(!fmt||fmt.format!==1||fmt.channels!==1||fmt.bits!==16||fmt.rate<8000||fmt.rate>96000||!pcm||!pcm.length||pcm.length%2)throw Error('PCM16 mono expected');
 let peak=0,sum=0,clipped=0,active=0;
 const n=pcm.length/2;for(let i=0;i<pcm.length;i+=2){const a=Math.abs(pcm.readInt16LE(i)/32768);peak=Math.max(peak,a);sum+=a*a;if(a>=.999)clipped++;if(a>.005)active++;}
 const seconds=n/fmt.rate,rms=Math.sqrt(sum/n),flags=[];
 if(seconds<.18||seconds>90)flags.push('duration');
 if(peak<.01||active/n<.01)flags.push('near-silent');
 if(clipped/n>.001)flags.push('clipping');
 if(rms<.006)flags.push('low-level');
 return {seconds:+seconds.toFixed(3),peak:+peak.toFixed(4),rms:+rms.toFixed(4),clippedFraction:+(clipped/n).toFixed(6),flags};
}
const cache=createFixedVoiceCache();
const approved=await cache.approved(),audio=[];
if(approved)for(const phrase of plan){
 const wav=await cache.readPreparedClip(phrase);
 if(!wav){audio.push({phrase,status:'missing-or-invalid'});continue;}
 try{const metrics=inspectWav(wav);audio.push({phrase,status:metrics.flags.length?'review':'pass-technical',...metrics});}catch(e){audio.push({phrase,status:'invalid',error:String(e.message||e)});}
}
const counts={planned:plan.size,technicalPass:audio.filter(x=>x.status==='pass-technical').length,review:audio.filter(x=>x.status==='review').length,missing:audio.filter(x=>x.status==='missing-or-invalid').length,invalid:audio.filter(x=>x.status==='invalid').length};
const report={schema:1,generatedAt:new Date().toISOString(),engineVersion:engine.version,approvedReferencePresent:approved,approvedReferenceHash:APPROVED_SHA,text:{passed:tests.filter(t=>t.ok).length,total:tests.length,tests},audio:{...counts,clips:audio},limitations:['Mocked actions are not real-device tests.','Audio checks are technical heuristics, not speech recognition or subjective voice approval.','Missing includes unreadable or corrupt cache entries.','No private text or reference audio included.']};
const file=resolve('SEYVEO_voice_audit.json');await writeFile(file,JSON.stringify(report,null,2)+'\n','utf8');
console.log('Text / commands: '+report.text.passed+' / '+report.text.total);
console.log('Approved reference: '+(approved?'OK':'MISSING'));
console.log('Audio: '+JSON.stringify(counts));
console.log('Report: '+file);
if(!approved||report.text.passed!==report.text.total||counts.review||counts.missing||counts.invalid)process.exitCode=1;
