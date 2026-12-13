/* SEYVEO conservative spoken Russian normalization. No arbitrary name or stress guessing. */
function russianQuantity(value){
 const forms=(n,a)=>a[n%100>=11&&n%100<=14?2:n%10===1?0:n%10>=2&&n%10<=4?1:2];
 const words=(n,female=false)=>{
  if(n===0)return 'ноль';
  const low=['','один','два','три','четыре','пять','шесть','семь','восемь','девять','десять','одиннадцать','двенадцать','тринадцать','четырнадцать','пятнадцать','шестнадцать','семнадцать','восемнадцать','девятнадцать'];
  const tens=['','','двадцать','тридцать','сорок','пятьдесят','шестьдесят','семьдесят','восемьдесят','девяносто'];
  const hundreds=['','сто','двести','триста','четыреста','пятьсот','шестьсот','семьсот','восемьсот','девятьсот'];
  const chunk=(x,f)=>[hundreds[Math.floor(x/100)],x%100<20?(f&&x%100===1?'одна':f&&x%100===2?'две':low[x%100]):[tens[Math.floor(x%100/10)],f&&x%10===1?'одна':f&&x%10===2?'две':low[x%10]].filter(Boolean).join(' ')].filter(Boolean).join(' ');
  let out=[],v=n;
  for(const [power,labels,f] of [[1e9,['миллиард','миллиарда','миллиардов'],false],[1e6,['миллион','миллиона','миллионов'],false],[1e3,['тысяча','тысячи','тысяч'],true]]){
   const k=Math.floor(v/power);if(k){out.push(chunk(k,f),forms(k,labels));v%=power;}
  }
  if(v)out.push(chunk(v,female));
  return out.join(' ');
 };
 const specs=[
  [['аудиофайл','аудиофайла','аудиофайлов'],false], [['файл','файла','файлов'],false], [['трек','трека','треков'],false], [['песня','песни','песен'],true], [['процент','процента','процентов'],false,['%']],
  [['рубль','рубля','рублей'],false,['₽','руб.','руб']], [['копейка','копейки','копеек'],true,['коп.']], [['час','часа','часов'],false,['ч.']], [['минута','минуты','минут'],true,['мин.']], [['секунда','секунды','секунд'],true,['сек.']],
  [['шаг','шага','шагов'],false], [['миллилитр','миллилитра','миллилитров'],false,['мл']], [['литр','литра','литров'],false,['л']], [['килограмм','килограмма','килограммов'],false,['кг']], [['грамм','грамма','граммов'],false,[]], [['километр','километра','километров'],false,['км']],
  [['метр','метра','метров'],false,['м']], [['герц','герца','герц'],false,['Гц','Hz']], [['килогерц','килогерца','килогерц'],false,['кГц','kHz']], [['децибел','децибела','децибел'],false,['дБ','dB']], [['градус','градуса','градусов'],false,['°C','°С']]
 ];
 const m=String(value).trim().match(/^([+-]?(?:\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)(?:[,.]\d{1,3})?)\s*([^\d\s]+)$/u);
 if(!m)return null;
 const spec=specs.find(([a,,aliases=[]])=>[...a,...aliases].some(x=>x.toLowerCase()===m[2].toLowerCase()));
 if(!spec)return null;
 const [a,f]=spec;
 const suffix=/^°[cс]$/iu.test(m[2])?' Цельсия':'';
 const raw=m[1].replace(/[ \u00a0\u202f]/g,'').replace(',','.');
 const [whole,fraction='']=raw.replace(/^[+-]/,'').split('.');
 const n=Number(whole);if(!Number.isSafeInteger(n)||n>999999999999||whole.length>12)return null;
 const sign=raw.startsWith('-')?'минус ':raw.startsWith('+')?'плюс ':'';
 if(fraction&&a[0]==='рубль'&&fraction.length<=2){const k=Number(fraction.padEnd(2,'0'));return {spoken:sign+words(n)+' '+forms(n,a)+(k?' '+words(k,true)+' '+forms(k,['копейка','копейки','копеек']):''),unit:a[1]};}
 if(fraction){const k=Number(fraction),den=[null,['десятая','десятых','десятых'],['сотая','сотых','сотых'],['тысячная','тысячных','тысячных']][fraction.length];return {spoken:sign+words(n,true)+' '+(n%10===1&&n%100!==11?'целая':'целых')+' '+words(k,true)+' '+(k%10===1&&k%100!==11?den[0]:den[2])+' '+a[1]+suffix,unit:a[1]};}
 return {spoken:sign+words(n,f)+' '+forms(n,a)+suffix,unit:forms(n,a)};
}
function expandScheduledTime(text){
 const make=(h,m,afterV)=>{
  const hour=russianQuantity(h+' час').spoken;
  if(m===0)return hour+(afterV?'':' ровно');
  let minute=russianQuantity(m+' минута').spoken;
  if(afterV&&m%10===1&&m%100!==11)minute=minute.replace(/одна минута$/u,'одну минуту');
  return hour+' '+minute;
 };
 return text.replace(/(^|[.!?]\s+)((?:(?:Встреча|Звонок|Будильник|Напоминание|Начало|Окончание|Выезд|Приём)(?: назначен[ао]?| запланирован[ао]?)? (?:на |в ))|(?:Время|Начало|Окончание)(?: — |: ))([01]?\d|2[0-3]):([0-5]\d)(?=$|[.!?](?:\s|$))/giu,
 (all,boundary,prefix,h,m)=>boundary+prefix+make(Number(h),Number(m),/\s(?:в|на)\s$/iu.test(prefix)));
}
function expandScheduledDate(text){
 const days=['','первое','второе','третье','четвёртое','пятое','шестое','седьмое','восьмое','девятое','десятое','одиннадцатое','двенадцатое','тринадцатое','четырнадцатое','пятнадцатое','шестнадцатое','семнадцатое','восемнадцатое','девятнадцатое','двадцатое'];
 const months=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
 const ord=n=>n<=20?days[n]:n===30?'тридцатое':(n<30?'двадцать ':'тридцать ')+days[n%10];
 const gen=s=>s.replace(/третье$/u,'третьего').replace(/ое$/u,'ого');
 return text.replace(/(^|[.!?]\s+)((?:Встреча|Звонок|Напоминание|Приём|Выезд)(?: назначен[ао]?| запланирован[ао]?)?(?: на)? )(\d{1,2}) (января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)(?=$|[.!?](?:\s|$))/giu,
 (all,boundary,prefix,d,month)=>{
 const n=Number(d),idx=months.indexOf(month.toLowerCase()),max=[31,29,31,30,31,30,31,31,30,31,30,31][idx];
 if(n<1||n>max)return all;
 return boundary+prefix+(/ на $/iu.test(prefix)?ord(n):gen(ord(n)))+' '+month;
 });
}
function expandTechnicalSpeech(text){
 const dictionary={
  'USB':'ю эс би','HDMI':'эйч ди эм ай','SSD':'эс эс ди','CPU':'си пи ю','GPU':'джи пи ю',
  'DSP':'ди эс пи','EQ':'и кью','MP3':'эм пэ три','FLAC':'флак','WAV':'вэйв','AAC':'эй эй си',
  'Wi-Fi':'вай-фай','Bluetooth':'блютуз','Hi-Fi':'хай-фай','Hi-Res':'хай-рез','iPhone':'айфон',
  'ПК':'пэ ка'
 };
 // Preserve code spans, URLs, paths, email addresses, file names and unknown identifiers.
 // A token must be a complete known term; never transliterate arbitrary names.
 return text.replace(/`[^`\n]*`|[^\s]*[\/\\@][^\s]*|(?<![\p{L}\p{N}_.-])(?:USB|HDMI|SSD|CPU|GPU|DSP|EQ|MP3|FLAC|WAV|AAC|Wi-Fi|Bluetooth|Hi-Fi|Hi-Res|iPhone|ПК)(?![\p{L}\p{N}_-]|\.[\p{L}\p{N}])/gu,token=>Object.hasOwn(dictionary,token)?dictionary[token]:token);
}
function normalizeQuantities(text,{repairOnly=false}={}){
 const original=String(text||'');
 const source=repairOnly?original:expandScheduledDate(expandScheduledTime(original));
 // Only standalone quantities and explicit nominative answer shapes.
 // Do not guess case in free-form sentences, identifiers or quoted text.
 const re=/(^|[.!?]\s+)((?:В твоей медиатеке |Громкость(?: плеера SEYVEO)?(?: —|:)? |Сегодня записано |До цели осталось |В журнале за сегодня |Стоимость(?: —|:)? |Цена(?: —|:)? |Температура(?: —|:)? |Частота(?: —|:)? |Длительность(?: —|:)? |Расстояние(?: —|:)? |Вес(?: —|:)? |Осталось |Итого(?: —|:)? )?)([+-]?(?:\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)(?:[,.]\d{1,3})?)(\s*)([а-яёa-z%₽°]+\.?)(\s+(?:воды|сна))?(?=$|[.!?](?:\s|$))/giu;
 return source.replace(re,(all,boundary,prefix,num,space,unit,tail='')=>{
  if(tail&&!/^(?:Сегодня записано |В журнале за сегодня )$/iu.test(prefix))return all;
  const terminal=unit.endsWith('.')?'.':'';
  const q=russianQuantity(num+' '+unit)||russianQuantity(num+' '+unit.replace(/\.$/,''));
  if(!q)return all;
  if(repairOnly){
   // Correct only full Russian unit words, not shorthand or identifiers.
   if(!/^[а-яё]+\.?$/iu.test(unit)||unit.replace(/\.$/,'').length<3)return all;
   return boundary+prefix+num+space+q.unit+terminal+tail;
  }
  let spoken=q.spoken;
  if(!prefix)spoken=spoken[0].toLocaleUpperCase('ru-RU')+spoken.slice(1);
  return boundary+prefix+spoken+terminal+tail;
 });
}

export function prepareRussianSpeech(text,{repairOnly=false}={}){
 const prepared=normalizeQuantities(text,{repairOnly});
 return repairOnly?prepared:expandTechnicalSpeech(prepared);
}
