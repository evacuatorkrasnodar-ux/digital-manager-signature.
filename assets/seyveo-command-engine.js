/* SEYVEO Command Engine · deterministic first, existing app handlers second.
 * No language-model request, no fabricated action receipt, no microphone access. */
(()=>{
'use strict';
const w=window,$=id=>document.getElementById(id);
const result=(intent,message,status='answer')=>({intent,message,status});
const numWords=Object.freeze({'ноль':0,'десять':10,'двадцать':20,'тридцать':30,'сорок':40,'пятьдесят':50,'шестьдесят':60,'семьдесят':70,'восемьдесят':80,'девяносто':90,'сто':100,'половину':50,'половина':50});
function volumeNumber(q){const token=q.match(/(?:^|\s)(\d{1,3}|ноль|десять|двадцать|тридцать|сорок|пятьдесят|шестьдесят|семьдесят|восемьдесят|девяносто|сто|половину|половина)(?:\s*%|\s+процент(?:а|ов)?|$)/u)?.[1];return token===undefined?null:(Object.hasOwn(numWords,token)?numWords[token]:Number(token));}
function normalize(raw){
 if(typeof raw!=='string'||raw.length>420||/[\r\n;]/.test(raw))return '';
 return raw.toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/^(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,.!:\s]+/u,'').replace(/^(?:пожалуйста|будь добра)[,\s]+/u,'').replace(/[.!?]+$/u,'').replace(/[, ]+(?:пожалуйста|будь добра)$/u,'').replace(/[.!?]+$/u,'').replace(/\s+/g,' ').trim();
}
const grammar=[
 ['time',/^(?:сколько (?:сейчас )?времени|который час|какое сейчас время|скажи (?:мне )?время|время сейчас)$/],
 ['music.volume',/^(?:(?:установи|поставь|сделай|выставь) (?:громкость|звук)(?: на)?|громкость(?: на)?) (?:\d{1,3}|ноль|десять|двадцать|тридцать|сорок|пятьдесят|шестьдесят|семьдесят|восемьдесят|девяносто|сто|половину|половина)(?:\s*%|\s+процент(?:а|ов)?)?$/],
 ['music.mute',/^(?:без звука|выключи звук|отключи звук|убери звук|сделай без звука|звук на ноль)$/],
 ['music.unmute',/^(?:верни звук|включи звук|восстанови звук)$/],
 ['saver.open',/^(?:включи заставку|покажи заставку|запусти заставку|включи режим экономии)$/],
 ['watch.open',/^(?:открой|покажи) (?:часы|циферблаты)$/],
 ['date',/^(?:какое сегодня число|какая сегодня дата|скажи (?:мне )?дату|какой сегодня день(?: недели)?)$/],
 ['hello',/^(?:привет|приветик|здравствуй|здравствуйте|доброе утро|добрый день|добрый вечер|доброй ночи)$/],
 ['presence',/^(?:ты (?:тут|здесь|на связи|меня слышишь)|слышишь меня|ты со мной|ты рядом|как дела|как ты)$/],
 ['thanks',/^(?:спасибо(?: большое)?|благодарю(?: тебя)?|молодец|отлично|класс|супер)$/],
 ['identity',/^(?:кто ты|как тебя зовут|твое имя|ты кто)$/],
 ['music.play',/^(?:включи|запусти|поставь|продолжи|проиграй)\s+(?:мне\s+)?(?:мою\s+|любимую\s+)?музыку$|^(?:играй дальше|продолжи воспроизведение|продолжай играть|давай послушаем музыку|хочу послушать музыку|музыку включи|играй музыку)$/],
 ['music.pause',/^(?:пауза|стоп музыка|выключи музыку|останови музыку|поставь (?:музыку )?на паузу|приостанови (?:музыку|воспроизведение)|хватит музыки)$/],
 ['music.next',/^(?:следующ(?:ий|ую) (?:трек|песню|композицию)|следующая песня|следующий|переключи (?:трек|песню|музыку)|пропусти (?:трек|песню)|давай следующую)$/],
 ['music.previous',/^(?:предыдущ(?:ий|ую) (?:трек|песню|композицию)|предыдущая песня|предыдущий|верни предыдущ(?:ий|ую)|прошлая песня)$/],
 ['music.quieter',/^(?:слишком громко|убавь(?: (?:звук|громкость|музыку))?|уменьши громкость|(?:сделай )?(?:звук |музыку )?п?о?тише|потише музыку)$/],
 ['music.louder',/^(?:слишком тихо|прибавь(?: (?:звук|громкость|музыку))?|увеличь громкость|(?:сделай )?(?:звук |музыку )?(?:громче|погромче)|погромче музыку)$/],
 ['music.favorite',/^(?:добавь (?:эту песню |этот трек |песню |трек )?в избранное|(?:мне )?нравится (?:эта песня|этот трек|эта музыка)|поставь звездочку|сохрани (?:эту песню|этот трек) в избранное)$/],
 ['music.what',/^(?:что (?:сейчас )?играет|что (?:сейчас )?звучит|какой (?:сейчас )?трек|назови (?:трек|песню|композицию))$/],
 ['radio.play',/^(?:включи|запусти|поставь|продолжи)\s+(?:мне\s+)?радио$|^давай послушаем радио$/],
 ['theme.light',/^(?:включи|выбери|поставь) (?:светлую|белую) тему$/],
 ['theme.dark',/^(?:включи|выбери|поставь) (?:темную|черную) тему$/],
 ['theme.auto',/^(?:включи|выбери|поставь) (?:автоматическую|системную) тему$/],
 ['alarm',/^(?:(?:поставь|установи|включи) (?:мне )?будильник(?: на .+)?|разбуди меня(?: .+)?)$/],
 ['help',/^(?:что ты умеешь|какие команды ты понимаешь|покажи голосовые команды|помоги с командами)$/]
];
function understand(raw){const q=normalize(raw);if(!q)return null;return grammar.find(x=>x[1].test(q))?.[0]||null}
let lastAudibleVolume=50;
function execute(intent,q){
 const music=w.SEYVEO_MUSIC,st=music?.state?.(),audio=$('sayviMusicAudio');
 const reply=(message,status)=>result(intent,message,status);
 switch(intent){
 case 'time':{const d=new Date();return reply('Сейчас '+new Intl.DateTimeFormat('ru-RU',{hour:'numeric',minute:'2-digit'}).format(d)+'.')}
 case 'date':return reply('Сегодня '+new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date())+'.');
 case 'hello':return reply(/доброе утро/.test(q)?'Доброе утро! Рада тебя слышать.':/добрый вечер/.test(q)?'Добрый вечер! Я рядом.':/доброй ночи/.test(q)?'Доброй ночи. Хорошего отдыха.':'Привет! Рада тебя слышать.');
 case 'presence':return reply('Да, я здесь. Чем помочь?');
 case 'thanks':return reply('Всегда рада помочь.');
 case 'identity':return reply('Я Сэйви, твой помощник SEYVEO.');
 case 'theme.light':case 'theme.dark':case 'theme.auto':{
  const theme=intent.split('.')[1],choice=document.querySelector('[data-theme-choice="'+theme+'"]');
  if(!choice)return reply('Настройки темы пока недоступны.','unavailable');
  choice.click();
  const ok=choice.getAttribute('aria-pressed')==='true';
  return ok?reply(theme==='light'?'Включила светлую тему.':theme==='dark'?'Включила тёмную тему.':'Включила автоматическую тему.','changed'):reply('Не удалось подтвердить смену темы.','error');
 }
 case 'alarm':return reply('Системный будильник из веб-приложения пока недоступен. Могу создать напоминание в SEYVEO. Скажи, когда напомнить.','unavailable');
 case 'help':return reply('Могу управлять музыкой и радио, сказать время, открыть раздел, записать воду или сон, помочь с делами и напоминаниями. Скажи, что нужно.');
 case 'music.what':{
  if(!st?.playing)return reply('Сейчас музыка не играет.','unavailable');
  if(st.source==='radio'){const station=w.SEYVEO_RADIO?.currentStation?.();return reply(station?.name?'Сейчас звучит '+station.name+'.':'Сейчас играет радио.')}
  const title=$('sayviMusicTrack')?.textContent?.trim(),artist=$('sayviMusicArtist')?.textContent?.trim();return reply(title?'Сейчас играет '+title+(artist?' — '+artist:'')+'.':'Музыка играет, но название пока недоступно.');
 }
 case 'radio.play':{const radio=w.SEYVEO_RADIO;if(!radio?.playLast)return reply('Радио пока недоступно.','unavailable');if(st?.source==='radio'&&st.playing)return reply('Радио уже играет.');return radio.playLast()===true?reply('Запускаю радио.','requested'):reply('Не нашла доступную радиостанцию.','unavailable')}
 case 'music.play':{
  if(!music||!audio)return reply('Плеер пока недоступен.','unavailable');
  if(st?.playing&&st.source!=='radio')return reply('Музыка уже играет.');
  if(music.resumeLocalMusic?.()===true)return reply('Запускаю музыку.','requested');
  const ids=(music.browseTracks?.()||[]).map(t=>t.artKey).filter(Boolean);
  if(ids.length&&music.studioPlayCollection?.(ids,ids[0])===true)return reply('Запускаю музыку.','requested');
  if(st?.source==='radio'||!st?.loaded)return reply('Добавь песни в «Моя музыка» или выбери местную композицию.','unavailable');
  break;
 }
 case 'music.pause':{
  if(!st?.playing)return reply('Музыка уже на паузе.','unchanged');
  if(typeof music?.studioToggle==='function'){music.studioToggle();return reply(music.state?.().playing?'Ставлю музыку на паузу.':'Музыка на паузе.',music.state?.().playing?'requested':'changed')}
  break;
 }
 case 'music.next':case 'music.previous':{
  if(!st||st.trackIndex<0||typeof music?.studioNavigate!=='function')return reply('Сейчас нечего переключать.','unavailable');
  const next=intent==='music.next';return music.studioNavigate(next?1:-1)===true?reply(next?'Переключаю на следующий трек.':'Возвращаю предыдущий трек.','requested'):reply('Другой трек сейчас недоступен.','unavailable');
 }
 case 'music.favorite':{
  if(!st?.playing||st.source==='radio'||!st.trackId||!music?.toggleCurrentFavorite)return reply('Включи местную композицию, чтобы добавить её в избранное.','unavailable');
  const current=music.browseTracks?.().find(t=>t.artKey===st.trackId);
  if(!current)return reply('Не удалось определить текущую композицию.','unavailable');
  if(current.favorite)return reply('Эта композиция уже в избранном.','unchanged');
  music.toggleCurrentFavorite();
  const after=music.browseTracks?.().find(t=>t.artKey===st.trackId);
  return after?.favorite?reply('Добавила в избранное на этом устройстве.','changed'):reply('Не удалось добавить в избранное.','error');
 }
 case 'watch.open':return w.SEYVEO_WATCH?.open?.()===true?reply('Открываю часы.','changed'):reply('Часы сейчас недоступны.','unavailable');
 case 'saver.open':return w.SEYVEO_POWER_SAVER?.open?.()===true?reply('Включаю заставку.','changed'):reply('Не удалось включить заставку.','unavailable');
 case 'music.volume':case 'music.mute':case 'music.unmute':{
  const engine=w.SEYVEO_ADAPTIVE_SOUND,old=engine?.baseVolume?.();
  if(!Number.isFinite(old)||!engine?.setBaseVolume)return reply('Регулятор громкости недоступен.','unavailable');
  const value=intent==='music.volume'?volumeNumber(q):intent==='music.mute'?0:(old>0?Math.round(old*100):lastAudibleVolume);
  if(!Number.isFinite(value)||value<0||value>100)return reply('Назови громкость от нуля до ста процентов.','unavailable');
  if(old>0&&value===0)lastAudibleVolume=Math.round(old*100);
  if(engine.setBaseVolume(value/100)!==true)return reply('Браузер не разрешил изменить громкость плеера.','unavailable');
  return reply(intent==='music.mute'?'Выключила звук.':intent==='music.unmute'?'Вернула звук.':'Громкость '+value+' процентов.','changed');
 }
 case 'music.quieter':case 'music.louder':{
  if(!st?.playing&&!location.hash.includes('sayvi-music'))return reply('Сейчас музыка не играет.','unavailable');
  const engine=w.SEYVEO_ADAPTIVE_SOUND,old=engine?.baseVolume?.();
  if(!Number.isFinite(old)||!engine?.setBaseVolume)break;
  const target=Math.max(0,Math.min(1,Math.round((old+(intent==='music.louder'?.15:-.15))*100)/100));
  if(target===old)return reply(intent==='music.louder'?'Громкость уже максимальная.':'Громкость уже минимальная.','unchanged');
  return engine.setBaseVolume(target)===true?reply(intent==='music.louder'?'Делаю громче.':'Делаю тише.','changed'):reply('Браузер не разрешил изменить громкость плеера.','unavailable');
 }
 }
 const aliases={'music.play':'включи музыку','music.pause':'пауза','music.next':'следующий трек','music.previous':'предыдущий трек','music.quieter':'сделай тише','music.louder':'сделай громче'};
 const action=aliases[intent]&&w.SEYVEO_MUSIC_ACTIONS?.handle?.(aliases[intent]);
 return action?{...action,intent}:reply('Эта функция сейчас недоступна.','unavailable');
}
function handle(raw){const q=normalize(raw),intent=understand(raw);if(!intent)return null;try{return execute(intent,q)}catch(error){console.error('[SEYVEO Command]',intent,error);return result(intent,'Не удалось выполнить команду. Попробуй ещё раз.','error')}}
w.SEYVEO_COMMAND=Object.freeze({understand,handle,version:3,intents:()=>grammar.map(x=>x[0])});
})();