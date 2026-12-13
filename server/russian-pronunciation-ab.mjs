/* SEYVEO local pronunciation A/B lab. Never writes to the approved cache. */
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {homedir} from 'node:os';
import {createVoiceWorker} from './voice-worker.mjs';
import {createFixedVoiceCache} from './voice-cache.mjs';
import {previewRussianStress} from './russian-stress.mjs';

const samples=[
 ['stress','Дверной замок сломался.'],
 ['stress','Старинный замок стоял на холме.'],
 ['stress','Я плачу за покупку картой.'],
 ['stress','Я плачу от радости.'],
 ['stress','Она звонит и читает каталог.'],
 ['pause','Привет, Роман! Я Сэйви. Рада тебя видеть!','Привет, Роман! Я Сэйви — рада тебя видеть!'],
 ['pause','Хорошо. Включаю твою любимую музыку.','Хорошо, включаю твою любимую музыку.'],
 ['pause','Хм, давай попробуем ещё раз.','Хм… Давай попробуем ещё раз.']
];
const plan=samples.map(([kind,a,b],i)=>({id:String(i+1).padStart(2,'0'),kind,A:a,B:b||previewRussianStress(a)}));
if(process.argv.includes('--dry-run')){console.log(JSON.stringify(plan,null,2));process.exit(0);}
if(!await createFixedVoiceCache().approved())throw Error('Approved reference unavailable. No audio generated.');
const root=join(process.env.LOCALAPPDATA||join(homedir(),'AppData','Local'),'SEYVEO','voice-school');
const folder=join(root,'pronunciation-ab-'+new Date().toISOString().replace(/[:.]/g,'-'));
await mkdir(folder,{recursive:true});
await writeFile(join(folder,'plan.json'),JSON.stringify(plan,null,2),'utf8');
process.env.SEYVEO_APPROVED_VOICE_ONLY='1';
const worker=createVoiceWorker();
const results=[];
try{
 await worker.warmup();
 if(worker.voiceIdentity()!=='approved')throw Error('Approved voice not loaded.');
 for(const row of plan)for(const variant of ['A','B']){
  if(!await createFixedVoiceCache().approved())throw Error('Approved reference changed.');
  const file=row.id+'-'+variant+'.wav';
  console.log(file+': '+row[variant]);
  await worker.generate(row[variant],join(folder,file));
  const wav=await readFile(join(folder,file));
  if(wav.length<44||wav.toString('ascii',0,4)!=='RIFF'||wav.toString('ascii',8,12)!=='WAVE')throw Error('Invalid WAV: '+file);
  results.push({id:row.id,variant,file,text:row[variant],status:'generated-not-reviewed'});
 }
}finally{
 worker.close();
 await writeFile(join(folder,'results.json'),JSON.stringify({results,completed:results.length===plan.length*2,releaseApproved:false},null,2),'utf8');
 console.log('Folder: '+folder);
 console.log('Audio requires listening. No cache or app settings changed.');
}
