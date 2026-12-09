/* Generate local listening examples from the same clock cache used by the app. */
import {createFixedVoiceCache,clockPhrase,demoTimes} from './voice-cache.mjs';
import {mkdir,writeFile,rm} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join} from 'node:path';
const cache=createFixedVoiceCache();
const folder=join(process.env.LOCALAPPDATA||join(homedir(),'AppData','Local'),'SEYVEO','voice-school','voice-cache','preview');
if(!await cache.approved()){console.error('Утверждённый голос не активирован.');process.exit(1)}
await mkdir(folder,{recursive:true});
let count=0;
for(const [h,m] of demoTimes){
 const filename=join(folder,'Sayvi-'+String(h).padStart(2,'0')+'-'+String(m).padStart(2,'0')+'.wav');
 const bytes=await cache.read(clockPhrase(h,m));
 if(!bytes){await rm(filename,{force:true});continue}
 await writeFile(filename,bytes);count++;
}
console.log('Готово примеров: '+count+' / '+demoTimes.length);
console.log(folder);
if(count!==demoTimes.length)process.exitCode=1;
