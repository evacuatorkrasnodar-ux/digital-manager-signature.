import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {clockPhrase,fixedPhrases,hybridPhrases,commandPhrases,demoPhrases,isFixedVoicePhrase,createFixedVoiceCache,normalizeClockPhrase,clipCacheKey} from './voice-cache.mjs';
import {joinVoiceWav} from './voice-cache-join.mjs';
test('1440 distinct clock phrases and additive fixed command library',()=>{
 const times=Array.from({length:1440},(_,i)=>clockPhrase(Math.floor(i/60),i%60));
 assert.equal(new Set(times).size,1440);
 assert.equal(new Set(fixedPhrases).size,1515+commandPhrases.length);
 assert.equal(clockPhrase(0,0),'Сейчас полночь.');
 assert.equal(clockPhrase(1,21),'Сейчас один час двадцать одна минута.');
 assert.equal(clockPhrase(22,14),'Сейчас двадцать два часа четырнадцать минут.');
 assert.equal(clockPhrase(23,59),'Сейчас двадцать три часа пятьдесят девять минут.');
 assert.throws(()=>clockPhrase(24,0),RangeError);
 assert.ok(times.every(isFixedVoicePhrase));
 assert.equal(isFixedVoicePhrase('Личный разговор'),false);
});
test('cache refuses missing approval and arbitrary phrases',async()=>{
 const root=await mkdtemp(join(tmpdir(),'seyveo-cache-test-'));
 try{
  const c=createFixedVoiceCache({root});
  assert.equal(await c.approved(),false);
  assert.equal(await c.read(clockPhrase(0,0)),null);
  assert.equal(await c.readPreparedClip('Привет!'),null);
  assert.equal(await c.readPreparedClip('Личный разговор'),null);
  assert.equal(await c.store('Личный разговор',Buffer.alloc(64)),false);
 }finally{await rm(root,{recursive:true,force:true})}
});

test('hybrid plan preserves 195 original phrases and adds command phrases',()=>{
 assert.equal(new Set(hybridPhrases).size,195+commandPhrases.length);
 assert.equal(new Set(demoPhrases).size,9);
 assert.ok(demoPhrases.every(p=>hybridPhrases.includes(p)));
});
function tone(rate=24000){
 const n=rate/4,b=Buffer.alloc(44+n*2);
 b.write('RIFF',0);b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);
 for(let i=rate*.04;i<n-rate*.04;i++)b.writeInt16LE(Math.round(Math.sin(i*2*Math.PI*180/rate)*9000),44+i*2);
 return b;
}
test('joins valid PCM16 WAVs with safe endpoints, rejects mismatches',()=>{
 const a=tone(),out=joinVoiceWav(a,a);
 assert.ok(out);assert.equal(out.toString('ascii',8,12),'WAVE');assert.equal(out.readUInt32LE(4)+8,out.length);
 assert.equal(out.readInt16LE(44),0);assert.equal(out.readInt16LE(out.length-2),0);
 assert.equal(joinVoiceWav(a,tone(16000)),null);
 assert.equal(joinVoiceWav(a,Buffer.alloc(64)),null);
});

test('clock text is spelled out; exact hours never mention zero minutes',()=>{
 assert.equal(clockPhrase(7,0),'Сейчас семь часов ровно.');
 assert.equal(clockPhrase(21,1),'Сейчас двадцать один час одна минута.');
 assert.equal(clockPhrase(8,22),'Сейчас восемь часов двадцать две минуты.');
 assert.equal(normalizeClockPhrase('Сейчас 7 часов 0 минут.'),'Сейчас семь часов ровно.');
 assert.equal(normalizeClockPhrase('Сейчас 21 час 1 минута.'),'Сейчас двадцать один час одна минута.');
 assert.equal(normalizeClockPhrase('У меня 2 встречи.'),'У меня 2 встречи.');
 assert.ok(fixedPhrases.slice(0,1440).every(p=>!/[0-9]/.test(p)&&!p.includes('ноль минут')));
 assert.ok(hybridPhrases.every(p=>!p.includes('ноль минут')));
});

test('only the affected 21:01 sample is regenerated as one sentence',()=>{
 const full=clockPhrase(21,1),prefix='Сейчас двадцать один час,';
 assert.ok(demoPhrases.includes(full));
 assert.ok(!demoPhrases.includes(prefix));
 assert.equal(clipCacheKey(full),full+'\n@revision:v4-whole');
 assert.equal(clipCacheKey(prefix),prefix+'\n@revision:v4-retry');
 assert.equal(clipCacheKey(clockPhrase(7,0)),clockPhrase(7,0));
 assert.equal(clipCacheKey('одна минута.'),'одна минута.');
});

test('command clock format reuses the approved spoken clock cache',()=>{
 for(let h=0;h<24;h++)for(let m=0;m<60;m++)assert.equal(normalizeClockPhrase('Сейчас '+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+'.'),clockPhrase(h,m));
 assert.equal(normalizeClockPhrase('Сейчас 25:00.'),'Сейчас 25:00.');
 assert.equal(normalizeClockPhrase('Сейчас 12:60.'),'Сейчас 12:60.');
});

test('expanded library contains bounded public command responses, not arbitrary conversation',()=>{
 assert.equal(commandPhrases.length,583);
 assert.equal(new Set(commandPhrases).size,commandPhrases.length);
 for(const phrase of ['Запускаю музыку.','Открываю «Календарь».','Громкость 30 процентов.','Не распознала команду.','Хм… Хороший сегодня настрой. А у тебя?','Окей, включаю.'])assert.ok(isFixedVoicePhrase(phrase));
 assert.ok(commandPhrases.every(p=>p.length>=2&&p.length<=170&&isFixedVoicePhrase(p)));
 assert.ok(!isFixedVoicePhrase('Моя личная переписка'));
});
