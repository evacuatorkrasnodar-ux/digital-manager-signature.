/* Prepare only the approved, finite phrase library. Run with the app server stopped. */
import {createFixedVoiceCache,hybridPhrases,commandPhrases} from './voice-cache.mjs';
import {createVoiceWorker} from './voice-worker.mjs';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const check=process.argv.includes('--check');
const cache=createFixedVoiceCache();
const worker=createVoiceWorker();
let folder,stopped=false,saved=0,ready=0,missing=0;
function interrupt(){stopped=true;worker.close();}
process.once('SIGINT',interrupt);
process.once('SIGTERM',interrupt);
try{
 if(!await cache.approved())throw Error('Утверждённый эталон голоса отсутствует или изменён. Ничего не записано.');
 // Prioritize existing greetings and the most common new replies before all numeric variants.
 const priority=['Привет!','Доброе утро!','Добрый день!','Добрый вечер!','Доброй ночи!','Слушаю.','Я здесь.','Хорошо.','Пожалуйста.','Готово.','Открываю часы.','Запускаю музыку.','Музыка на паузе.','Запускаю радио.','Привет! Я Сэйви. Рада тебя слышать. Чем могу помочь?'];
 const allow=new Set(hybridPhrases);
 const plan=[...new Set([...priority,...commandPhrases,...hybridPhrases])].filter(p=>allow.has(p));
 const todo=[];
 for(const phrase of plan){if(await cache.readPreparedClip(phrase))ready++;else todo.push(phrase);}
 missing=todo.length;
 console.log('SEYVEO Voice Library: готово '+ready+' / '+plan.length+'; отсутствует '+missing+'.');
 if(!check&&missing){
  console.log('Подготавливаю только недостающие записи. Ctrl+C — остановить, готовые записи сохранятся.');
  folder=await mkdtemp(join(tmpdir(),'seyveo-voice-library-'));
  await worker.warmup();
  if(worker.voiceIdentity()!=='approved')throw Error('Голосовой движок не подтвердил утверждённый голос. Запись запрещена.');
  for(const phrase of todo){
   if(stopped)break;
   if(await cache.readPreparedClip(phrase)){ready++;continue}
   if(!await cache.approved()||worker.voiceIdentity()!=='approved')throw Error('Утверждённый голос больше недоступен.');
   const output=join(folder,'reply.wav');
   await rm(output,{force:true});
   await worker.generate(phrase,output);
   if(stopped)break;
   const wav=await readFile(output);
   if(worker.voiceIdentity()!=='approved'||!await cache.approved())throw Error('Голос не подтверждён.');
   if(!await cache.store(phrase,wav))throw Error('Не удалось сохранить запись: '+phrase);
   saved++;
   console.log('['+(ready+saved)+'/'+plan.length+'] '+phrase);
  }
  console.log('Сохранено новых записей: '+saved+'. Всего готово: '+(ready+saved)+' / '+plan.length+'.');
 }
 if(check&&missing)console.log('Для пополнения запусти этот файл без --check при закрытом локальном сервере.');
}catch(error){if(!stopped){console.error(String(error?.message||error));process.exitCode=1;}}
finally{worker.close();if(folder)await rm(folder,{recursive:true,force:true});}
