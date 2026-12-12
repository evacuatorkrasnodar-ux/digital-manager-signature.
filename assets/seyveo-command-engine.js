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
// Finite contextual voice alternatives; the cache manifest carries the identical phrases.
// Rotate per situation without repeated replies. Critical facts and errors stay exact.
const personality=Object.freeze({
 "hello": [
  "Привет!",
  "О, привет! Как ты?",
  "Рада тебя видеть. Ну что, чем займёмся?",
  "Привет! Что сегодня интересного?",
  "С возвращением! Какие планы?"
 ],
 "morning": [
  "Доброе утро!",
  "Доброе утро! Как спалось?",
  "Доброе утро! Сначала кофе, потом великие дела.",
  "Доброе утро! Пусть сегодня всё складывается."
 ],
 "day": [
  "Добрый день!",
  "Добрый день! Как проходит день?",
  "Добрый день! Чем займёмся?"
 ],
 "evening": [
  "Добрый вечер!",
  "Добрый вечер! Как прошёл день?",
  "Добрый вечер! Найдём время и для себя?"
 ],
 "night": [
  "Доброй ночи!",
  "Спокойной ночи! Завтра продолжим.",
  "Доброй ночи! Великие планы подождут до утра."
 ],
 "mood": [
  "Хорошо.",
  "Всё отлично! А ты как?",
  "Хм… Хороший сегодня настрой. А у тебя?",
  "Всё в порядке. Какие у нас планы?",
  "Знаешь, неплохо. Спасибо, что спросил."
 ],
 "presence": [
  "Я здесь.",
  "На связи. Что случилось?",
  "Тут я, говори.",
  "Я рядом. Можешь говорить."
 ],
 "thanks": [
  "Пожалуйста.",
  "Не за что!",
  "Обращайся.",
  "Всегда пожалуйста.",
  "Рада помочь. Что дальше?",
  "Да ладно, свои же."
 ],
 "praise": [
  "Спасибо! Приятно слышать.",
  "Спасибо! Вот это настрой.",
  "Ну всё, день удался.",
  "Ой, спасибо! Стараюсь."
 ],
 "identity": [
  "Я Сэйви, твой помощник SEYVEO.",
  "Я Сэйви. Люблю, когда в делах порядок, а в музыке хороший звук.",
  "Сэйви. Со мной можно и дело сделать, и пошутить."
 ],
 "joke": [
  "Мой любимый вид спорта — вычёркивать дела из списка. Особенно чужие.",
  "Понедельник — это когда кофе ещё не действует, а календарь уже всё решил.",
  "Самый опасный вопрос в магазине техники: а что, если немного доплатить?",
  "У хорошего плейлиста один недостаток: хотел послушать одну песню, а уже полночь.",
  "Хотела пошутить про паузу… Но решила выдержать её.",
  "Решила заняться тайм-менеджментом. Потратила два часа на выбор красивого ежедневника.",
  "Иногда нужно выключить и включить заново. Это относится не только к компьютерам, но и к понедельникам.",
  "Есть два вида людей: те, кто читает инструкцию, и те, кто читает её после слова «ой».",
  "Купила бы себе будильник, но боюсь, что он начнёт спрашивать у меня время.",
  "Моя любимая диета — меньше лишних уведомлений.",
  "У списка дел отличное чувство юмора: вычеркнешь два пункта, а он добавит четыре.",
  "Хм… Как называется день, когда все дела закончены? Подозрительный.",
  "Самое трудное в выборе фильма — не посмотреть за это время половину другого фильма.",
  "Как понять, что плейлист хороший? Ты уже приехал, а из машины выходить не хочется.",
  "Говорят, деньги любят тишину. Видимо, поэтому после покупки акустики их становится меньше.",
  "План был отличный. Особенно та часть, где всё должно было получиться с первого раза.",
  "Почему выходные так быстро заканчиваются? Наверное, их кто-то поставил на двойную скорость.",
  "Люблю фразу «быстро зайду в магазин». В ней столько надежды.",
  "Уборка — это когда находишь забытые вещи и снова прячешь их в другое место.",
  "Хм… Иногда лучший способ найти нужную вещь — купить новую. Старая тут же находится."
 ],
 "cheer": [
  "Давай начнём с одной маленькой победы. Остальные подтянутся.",
  "Иногда лучший план на пять минут — любимая песня и немного воздуха.",
  "Не каждый день должен быть шедевром. Хороший черновик тоже считается.",
  "Ну что… По одному делу за раз. Так проще.",
  "Выбери то, что действительно важно. Остальное может подождать."
 ],
 "compliment": [
  "Любопытство — отличный двигатель. И ему даже бензин не нужен.",
  "Мне нравится, что ты интересуешься новым.",
  "У тебя есть вкус к деталям. Это здорово.",
  "Умение задавать вопросы — настоящий талант."
 ],
 "tired": [
  "Хм… Может, пора немного отдохнуть?",
  "Предлагаю небольшую паузу. В музыке без пауз тоже было бы трудно.",
  "Дела не обязаны занимать весь день. Найди время для себя.",
  "Не торопись. Выбери один посильный шаг или отдохни."
 ],
 "laugh": [
  "Ха! Вот это хорошо.",
  "Ой, насмешил!",
  "Ну всё, зачёт.",
  "Ха-ха! Неплохо, неплохо."
 ],
 "musicStart": [
  "Запускаю музыку.",
  "Окей, включаю.",
  "Давай добавим немного ритма. Запускаю музыку.",
  "Хорошая идея. Включаю музыку."
 ],
 "musicPause": [
  "Музыка на паузе.",
  "Окей, пауза.",
  "Всё, небольшая пауза.",
  "Поставила на паузу. Продолжим, когда захочешь."
 ],
 "musicNext": [
  "Переключаю на следующий трек.",
  "Окей, дальше.",
  "Давай следующую.",
  "Пробуем следующую композицию."
 ],
 "musicPrevious": [
  "Возвращаю предыдущий трек.",
  "Хорошо, на одну песню назад.",
  "Окей, возвращаю предыдущую."
 ],
 "favorite": [
  "Добавила в избранное на этом устройстве.",
  "Звёздочка заслужена. Добавила в избранное на этом устройстве.",
  "Готово, сохранила в избранном на этом устройстве."
 ],
 "louder": [
  "Делаю громче.",
  "Окей, прибавляю.",
  "Добавляю громкости."
 ],
 "quieter": [
  "Делаю тише.",
  "Окей, убавляю.",
  "Сделала потише."
 ],
 "radio": [
  "Запускаю радио.",
  "Хорошо, включаю радио.",
  "Ловим волну. Запускаю радио."
 ],
 "watch": [
  "Открываю часы.",
  "Окей, открываю часы.",
  "Вот, открываю циферблаты."
 ],
 "care": [
  "Записала в «Заботу».",
  "Готово, отметила в «Заботе».",
  "Отлично, записала в «Заботу»."
 ],
 "saver": [
  "Включаю заставку.",
  "Хорошо, включаю заставку.",
  "Окей, заставка."
 ],
 "shuffle": [
  "Перемешивание включено.",
  "Готово, теперь в случайном порядке.",
  "Окей, перемешала очередь."
 ],
 "order": [
  "Играю по порядку.",
  "Хорошо, снова по порядку.",
  "Перемешивание выключено."
 ],
 "repeat": [
  "Повторяю текущую запись.",
  "Окей, этот трек на повторе.",
  "Хорошо, повтор включён."
 ],
 "themeLight": [
  "Включила светлую тему.",
  "Готово, светлая тема.",
  "Окей, теперь светлая."
 ],
 "themeDark": [
  "Включила тёмную тему.",
  "Готово, тёмная тема.",
  "Окей, теперь тёмная."
 ]
});
const rotation=new Map();
function speakVariant(key){const lines=personality[key];const i=rotation.get(key)||0;rotation.set(key,(i+1)%lines.length);return lines[i];}
const grammar=[
 ['social.joke',/^(?:расскажи (?:мне )?(?:шутку|анекдот|что-нибудь смешное|что нибудь смешное)|пошути|рассмеши меня|давай шутку|еще (?:одну )?шутку)$/u],
 ['social.cheer',/^(?:подними (?:мне )?настроение|подбодри меня|вдохнови меня|мотивируй меня)$/u],
 ['social.compliment',/^(?:скажи (?:мне )?комплимент|похвали меня|сделай мне комплимент)$/u],
 ['social.tired',/^(?:я устал(?:а)?|я сегодня устал(?:а)?|хочу немного отдохнуть)$/u],
 ['social.laugh',/^(?:ха ха(?: ха)?|хаха(?:ха)?|смешно|хорошая шутка|вот это шутка)$/u],

 ['music.open',/^(?:открой|покажи) (?:музыку|плеер|мою музыку|музыкальный плеер)$/],
 ['music.queue',/^(?:открой|покажи) (?:очередь(?: воспроизведения)?|список воспроизведения)$/],
 ['music.restart',/^(?:сначала|с начала|повтори с начала|включи (?:эту песню|этот трек) сначала|начни (?:песню|трек) сначала)$/],
 ['music.seek',/^(?:перемотай|перемотка) (?:на )?(\d{1,2})[:.](\d{2})$/],
 ['music.jump',/^(?:перемотай|промотай) (?:на )?(\d{1,3}) (?:секунд[уы]?|сек) (?:вперед|назад)$/],
 ['music.shuffle.on',/^(?:включи перемешивание|перемешай (?:песни|треки|музыку)|играй в случайном порядке)$/],
 ['music.shuffle.off',/^(?:выключи перемешивание|отключи перемешивание|играй по порядку)$/],
 ['music.repeat.one',/^(?:повторяй (?:эту песню|этот трек)|включи повтор (?:песни|трека)|поставь (?:эту песню|этот трек) на повтор)$/],
 ['music.repeat.all',/^(?:включи повтор (?:всех песен|очереди|плейлиста)|повторяй (?:все песни|очередь|плейлист))$/],
 ['music.repeat.off',/^(?:выключи повтор|отключи повтор|убери повтор)$/],
 ['music.volume.status',/^(?:какая (?:сейчас )?громкость|сколько процентов громкости|на сколько установлен звук)$/],
 ['music.favorites.play',/^(?:включи|поставь|проиграй) (?:мое избранное|избранное|избранные песни|любимые песни)$/],
 ['music.library.count',/^(?:сколько у меня (?:песен|треков|композиций)|сколько песен в медиатеке)$/],
 ['music.remaining',/^(?:сколько осталось (?:до конца (?:песни|трека)|играть)|сколько еще (?:играет|играть) (?:песня|трек))$/],
 ['care.progress',/^(?:как (?:там )?моя забота|покажи прогресс заботы|какой у меня прогресс|как мои цели заботы)$/],
 ['care.water.status',/^(?:сколько (?:я )?выпил(?:а)? воды(?: сегодня)?|сколько воды (?:я )?выпил(?:а)?(?: сегодня)?|сколько воды осталось до цели)$/],
 ['care.steps.status',/^(?:сколько (?:у меня )?шагов(?: сегодня)?|сколько (?:я )?прошел(?:а)? шагов(?: сегодня)?)$/],
 ['care.sleep.status',/^(?:сколько (?:я )?спал(?:а)?(?: сегодня)?|сколько часов (?:я )?спал(?:а)?(?: сегодня)?)$/],
 ['care.steps.record',/^(?:я прошел(?:а)?|запиши|отметь) (\d{1,6}) шаг(?:ов|а)?(?: сегодня)?$/],
 ['care.breath.record',/^(?:я (?:выполнил(?:а)?|сделал(?:а)?) дыхательную практику|отметь дыхательную практику|запиши дыхательную практику)$/],
 ['care.eyes.record',/^(?:я (?:сделал(?:а)?|закончил(?:а)?) перерыв для глаз|отметь отдых для глаз|запиши отдых для глаз)$/],
 ['care.habit.record',/^(?:отметь|запиши) (?:утренний ритуал|благодарность)(?: выполненн(?:ым|ой))?$|^я (?:выполнил(?:а)?|закончил(?:а)?) утренний ритуал$/],
 ['care.minutes.record',/^(?:запиши|отметь) (\d{1,3}) (?:минут[уы]?|мин) (?:разминки|медитации|чтения|свежего воздуха|цифрового отдыха)$/],
 ['saver.status',/^(?:когда включается заставка|через сколько включается заставка|включена ли заставка)$/],
 ['saver.settings',/^(?:открой|покажи) настройки заставки$/],
 ['date.tomorrow',/^(?:какое завтра число|какой завтра день(?: недели)?|какая завтра дата)$/],
 ['network.status',/^(?:есть ли интернет|есть ли связь с интернетом|я в сети|интернет работает)$/],
 ['navigation.home',/^(?:домой|на главную|вернись на главную|верни меня на главную)$/],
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
 case 'date.tomorrow':{const d=new Date();d.setDate(d.getDate()+1);return reply('Завтра '+new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(d)+'.');}
 case 'network.status':return reply(w.navigator?.onLine===false?'Устройство сейчас не в сети.':'Устройство сообщает о подключении к сети. Доступность интернета отдельно не проверяла.');
 case 'date':return reply('Сегодня '+new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date())+'.');
 case 'hello':return reply(speakVariant(/доброе утро/.test(q)?'morning':/добрый день/.test(q)?'day':/добрый вечер/.test(q)?'evening':/доброй ночи/.test(q)?'night':'hello'));
 case 'presence':return reply(speakVariant(/^(?:как дела|как ты)$/.test(q)?'mood':'presence'));
 case 'thanks':return reply(speakVariant(/^(?:молодец|отлично|класс|супер)$/.test(q)?'praise':'thanks'));
 case 'identity':return reply(speakVariant('identity'));
 case 'social.joke':case 'social.cheer':case 'social.compliment':case 'social.tired':case 'social.laugh':return reply(speakVariant(intent.split('.')[1]));
 case 'theme.light':case 'theme.dark':case 'theme.auto':{
  const theme=intent.split('.')[1],choice=document.querySelector('[data-theme-choice="'+theme+'"]');
  if(!choice)return reply('Настройки темы пока недоступны.','unavailable');
  choice.click();
  const ok=choice.getAttribute('aria-pressed')==='true';
  return ok?reply(theme==='light'?speakVariant('themeLight'):theme==='dark'?speakVariant('themeDark'):'Включила автоматическую тему.','changed'):reply('Не удалось подтвердить смену темы.','error');
 }
 case 'alarm':return reply('Системный будильник из веб-приложения пока недоступен. Могу создать напоминание в SEYVEO. Скажи, когда напомнить.','unavailable');
 case 'help':return reply('Могу включать музыку и радио, искать твои песни, менять громкость, управлять повтором и очередью, сказать время и дату, открыть часы, записать показатели заботы, помочь с делами и напоминаниями. Скажи, что нужно.');
 case 'music.what':{
  if(!st?.playing)return reply('Сейчас музыка не играет.','unavailable');
  if(st.source==='radio'){const station=w.SEYVEO_RADIO?.currentStation?.();return reply(station?.name?'Сейчас звучит '+station.name+'.':'Сейчас играет радио.')}
  const title=$('sayviMusicTrack')?.textContent?.trim(),artist=$('sayviMusicArtist')?.textContent?.trim();return reply(title?'Сейчас играет '+title+(artist?' — '+artist:'')+'.':'Музыка играет, но название пока недоступно.');
 }
 case 'radio.play':{const radio=w.SEYVEO_RADIO;if(!radio?.playLast)return reply('Радио пока недоступно.','unavailable');if(st?.source==='radio'&&st.playing)return reply('Радио уже играет.');return radio.playLast()===true?reply(speakVariant('radio'),'requested'):reply('Не нашла доступную радиостанцию.','unavailable')}
 case 'music.play':{
  if(!music||!audio)return reply('Плеер пока недоступен.','unavailable');
  if(st?.playing&&st.source!=='radio')return reply('Музыка уже играет.');
  if(music.resumeLocalMusic?.()===true)return reply(speakVariant('musicStart'),'requested');
  const ids=(music.browseTracks?.()||[]).map(t=>t.artKey).filter(Boolean);
  if(ids.length&&music.studioPlayCollection?.(ids,ids[0])===true)return reply(speakVariant('musicStart'),'requested');
  if(st?.source==='radio'||!st?.loaded)return reply('Добавь песни в «Моя музыка» или выбери местную композицию.','unavailable');
  break;
 }
 case 'music.pause':{
  if(!st?.playing)return reply('Музыка уже на паузе.','unchanged');
  if(typeof music?.studioToggle==='function'){music.studioToggle();return reply(music.state?.().playing?'Ставлю музыку на паузу.':speakVariant('musicPause'),music.state?.().playing?'requested':'changed')}
  break;
 }
 case 'music.next':case 'music.previous':{
  if(!st||st.trackIndex<0||typeof music?.studioNavigate!=='function')return reply('Сейчас нечего переключать.','unavailable');
  const next=intent==='music.next';return music.studioNavigate(next?1:-1)===true?reply(speakVariant(next?'musicNext':'musicPrevious'),'requested'):reply('Другой трек сейчас недоступен.','unavailable');
 }
 case 'music.favorite':{
  if(!st?.playing||st.source==='radio'||!st.trackId||!music?.toggleCurrentFavorite)return reply('Включи местную композицию, чтобы добавить её в избранное.','unavailable');
  const current=music.browseTracks?.().find(t=>t.artKey===st.trackId);
  if(!current)return reply('Не удалось определить текущую композицию.','unavailable');
  if(current.favorite)return reply('Эта композиция уже в избранном.','unchanged');
  music.toggleCurrentFavorite();
  const after=music.browseTracks?.().find(t=>t.artKey===st.trackId);
  return after?.favorite?reply(speakVariant('favorite'),'changed'):reply('Не удалось добавить в избранное.','error');
 }

 case 'navigation.home':{
  const nav=w.SEYVEO_INTENT_NAV,plan=nav?.understand?.('открой главную'),out=plan&&nav.execute(plan);
  return reply(out?.message||'Главная сейчас недоступна.',out?.ok?'requested':'unavailable');
 }
 case 'music.open':case 'music.queue':{
  if(typeof music?.open!=='function'||(intent==='music.queue'&&typeof music.openQueue!=='function'))return reply('Плеер сейчас недоступен.','unavailable');
  music.open();if(intent==='music.queue')music.openQueue();
  return reply(intent==='music.queue'?'Открываю очередь воспроизведения.':'Открываю музыку.','requested');
 }
 case 'music.library.count':return Number.isInteger(st?.libraryCount)?reply('В твоей медиатеке '+st.libraryCount+' аудиофайлов.'):reply('Медиатека пока недоступна.','unavailable');
 case 'music.favorites.play':{
  const ids=(music?.browseTracks?.()||[]).filter(t=>t.favorite).map(t=>t.artKey).filter(Boolean);
  if(!ids.length)return reply('В избранном пока нет песен.','unavailable');
  return music.studioPlayCollection?.(ids,ids[0])===true?reply('Запускаю избранное.','requested'):reply('Не удалось запустить избранное.','unavailable');
 }
 case 'music.remaining':{
  if(!audio||st?.source==='radio'||st?.trackIndex<0||!Number.isFinite(audio.duration)||audio.duration<=0)return reply('Длительность записи сейчас неизвестна.','unavailable');
  const sec=Math.max(0,Math.ceil(audio.duration-audio.currentTime));
  return reply('Осталось '+Math.floor(sec/60)+' мин. '+sec%60+' сек.');
 }
 case 'music.restart':case 'music.seek':case 'music.jump':{
  if(!audio||!st||st.source==='radio'||st.trackIndex<0||!Number.isFinite(audio.duration)||audio.duration<=0||typeof music.studioSeek!=='function')return reply('Перемотка этой записи недоступна.','unavailable');
  let target=0;
  if(intent==='music.seek'){const m=q.match(/(\d{1,2})[:.](\d{2})$/);if(!m||+m[2]>59)return reply('Назови минуты и секунды, например 2:30.','clarify');target=+m[1]*60+ +m[2];if(target>audio.duration)return reply('Запись короче указанного времени.','unavailable');}
  if(intent==='music.jump'){const m=q.match(/(\d{1,3}) /);target=Math.max(0,Math.min(audio.duration,audio.currentTime+Number(m[1])*(q.endsWith('назад')?-1:1)));}
  music.studioSeek(target/audio.duration);return reply('Перематываю запись.','requested');
 }
 case 'music.shuffle.on':case 'music.shuffle.off':{
  const wanted=intent.endsWith('.on');
  if(!st||st.source==='radio'||typeof music.studioShuffle!=='function')return reply('Перемешивание недоступно.','unavailable');
  if(st.shuffle===wanted)return reply(wanted?'Перемешивание уже включено.':'Перемешивание уже выключено.','unchanged');
  music.studioShuffle();return music.state().shuffle===wanted?reply(speakVariant(wanted?'shuffle':'order'),'changed'):reply('Не удалось изменить режим воспроизведения.','unavailable');
 }
 case 'music.repeat.one':case 'music.repeat.all':case 'music.repeat.off':{
  const wanted=intent.split('.').pop();
  if(!st||st.source==='radio'||typeof music.studioRepeat!=='function')return reply('Повтор недоступен.','unavailable');
  if(st.repeat===wanted)return reply('Этот режим повтора уже установлен.','unchanged');
  for(let i=0;i<2&&music.state().repeat!==wanted;i++)music.studioRepeat();
  return music.state().repeat===wanted?reply(wanted==='one'?speakVariant('repeat'):wanted==='all'?'Включила повтор очереди.':'Повтор выключен.','changed'):reply('Не удалось изменить режим повтора.','unavailable');
 }
 case 'music.volume.status':{
  const v=w.SEYVEO_ADAPTIVE_SOUND?.baseVolume?.();
  return Number.isFinite(v)?reply('Громкость плеера SEYVEO — '+Math.round(v*100)+' процентов.'):reply('Громкость плеера недоступна.','unavailable');
 }
 case 'saver.status':{
  const state=w.SEYVEO_POWER_SAVER?.state?.();
  if(!state)return reply('Настройки заставки недоступны.','unavailable');
  return reply(state.enabled?'Заставка включается после '+state.delay+' секунд бездействия.':'Автоматическая заставка выключена.');
 }
 case 'saver.settings':{
  if(!w.SEYVEO_POWER_SAVER?.settings)return reply('Настройки заставки недоступны.','unavailable');
  w.SEYVEO_POWER_SAVER.settings();return reply('Открываю настройки заставки.','requested');
 }
 case 'care.progress':case 'care.water.status':case 'care.steps.status':case 'care.sleep.status':{
  if(w.SEYVEO_DISCREET_MODE===true)return reply('Открой личные показатели в разделе «Забота».','unavailable');
  const rows=w.SEYVEO_CARE_WATCH?.snapshot?.()?.readings;
  if(!Array.isArray(rows))return reply('Данные заботы недоступны.','unavailable');
  if(intent==='care.progress'){
   const goals=rows.filter(r=>Number.isFinite(r.goal)&&r.goal>0);
   return goals.length?reply('Сегодня выполнено целей: '+goals.filter(r=>r.ratio>=1).length+' из '+goals.length+'.'):reply('В заботе пока нет настроенных целей.','unavailable');
  }
  const key=intent.split('.')[1],row=rows.find(r=>r.key===key);
  if(!row||row.value===null||!Number.isFinite(row.value))return reply('Нет записанного показателя. Проверь раздел «Забота».','unavailable');
  if(key==='water'&&q.includes('осталось'))return row.goal>0?reply('До цели осталось '+Math.max(0,row.goal-row.value)+' миллилитров.'):reply('Цель воды пока не установлена.','unavailable');
  return reply(key==='water'?'Сегодня записано '+row.value+' миллилитров воды.':key==='steps'?'Сегодня записано шагов: '+row.value+'.':'В журнале за сегодня '+row.value+' часов сна.');
 }
 case 'care.steps.record':case 'care.breath.record':case 'care.eyes.record':case 'care.habit.record':case 'care.minutes.record':{
  const api=w.SEYVEO_CARE_WATCH;
  if(!api?.record)return reply('Запись заботы недоступна.','unavailable');
  let key=intent.split('.')[1],kind='add',value=1;
  if(key==='steps'){kind='number';value=+q.match(/\d+/)[0];}
  if(key==='habit'){key=q.includes('благодарность')?'gratitude':'morning';kind='set';}
  if(key==='minutes'){const names={'разминки':'stretch','медитации':'meditation','чтения':'reading','свежего воздуха':'outdoors','цифрового отдыха':'digital'};key=names[Object.keys(names).find(s=>q.endsWith(s))];value=+q.match(/\d+/)[0];}
  if(key==='steps'&&(value<0||value>200000))return reply('Уточни количество шагов за сегодня.','clarify');
  if(key==='minutes'||!key||!Number.isFinite(value)||value<0)return reply('Уточни значение.','clarify');
  if(intent==='care.minutes.record'){
   const allowed=(api.actions?.(key)||[]).filter(a=>a.kind==='add').map(a=>a.value);
   if(!allowed.includes(value))return reply(allowed.length?'Для этой цели доступны записи на '+allowed.join(', ')+' минут.':'Сначала настрой эту цель в «Заботе».','clarify');
  }
  const out=api.record(key,kind,value);
  return reply(out?.ok?speakVariant('care'):out?.message||'Не удалось сохранить запись.',out?.ok?'changed':'unavailable');
 }
 case 'watch.open':return w.SEYVEO_WATCH?.open?.()===true?reply(speakVariant('watch'),'changed'):reply('Часы сейчас недоступны.','unavailable');
 case 'saver.open':return w.SEYVEO_POWER_SAVER?.open?.()===true?reply(speakVariant('saver'),'changed'):reply('Не удалось включить заставку.','unavailable');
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
  return engine.setBaseVolume(target)===true?reply(speakVariant(intent==='music.louder'?'louder':'quieter'),'changed'):reply('Браузер не разрешил изменить громкость плеера.','unavailable');
 }
 }
 const aliases={'music.play':'включи музыку','music.pause':'пауза','music.next':'следующий трек','music.previous':'предыдущий трек','music.quieter':'сделай тише','music.louder':'сделай громче'};
 const action=aliases[intent]&&w.SEYVEO_MUSIC_ACTIONS?.handle?.(aliases[intent]);
 return action?{...action,intent}:reply('Эта функция сейчас недоступна.','unavailable');
}
function handle(raw){const q=normalize(raw),intent=understand(raw);if(!intent)return null;try{return execute(intent,q)}catch(error){console.error('[SEYVEO Command]',intent,error);return result(intent,'Не удалось выполнить команду. Попробуй ещё раз.','error')}}
w.SEYVEO_COMMAND=Object.freeze({understand,handle,version:6,intents:()=>grammar.map(x=>x[0])});
})();