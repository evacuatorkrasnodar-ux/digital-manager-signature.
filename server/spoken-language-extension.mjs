/* Living Dialogue: conservative spoken-language extension.
 * Prototype only. Never executes an action. A trusted parser validates every
 * proposed canonical phrase. Ambiguous fragments require explicit music focus.
 */
const aliases=Object.freeze({
 'музон включи':'включи музыку','музыку бы':'включи музыку',
 'ну это музыку включи':'включи музыку','включи пожалуйста музыку':'включи музыку',
 'песню назад':'предыдущий трек','верни предыдущую песню':'предыдущий трек',
 'вруби мне музон':'включи музыку','музычку поставь':'включи музыку',
 'включи музку':'включи музыку','музон выруби':'пауза',
 'поставь музон на паузу':'пауза','останови эту песню':'пауза',
 'поставь музычку':'включи музыку','музон поставь':'включи музыку',
 'включи музончик':'включи музыку','поставь радио пожалуйста':'включи радио',
 'радио поставь':'включи радио','вруби радио':'включи радио',
 'радио выключи':'выключи радио','выруби радио':'выключи радио',
 'давай послушаем музыку':'включи музыку','хочу послушать музыку':'включи музыку',
 'поставь какую-нибудь музыку':'включи музыку','поставь какую нибудь музыку':'включи музыку',
 'включи какую-нибудь песню':'включи музыку','давай включим музыку':'включи музыку',
 'поставь следующую песню':'следующий трек','переключи на следующую песню':'следующий трек',
 'верни прошлый трек':'предыдущий трек','поставь музыку на паузу':'пауза'
});
const focusAliases=Object.freeze({
 'поставь что-нибудь':'включи музыку','поставь что нибудь':'включи музыку',
 'давай другую песню':'следующий трек','давай другую':'следующий трек','давай следующую':'следующий трек',
 'давай ту что была':'предыдущий трек','песенку назад':'предыдущий трек',
 'чуть потише':'чуть потише','сделай немного погромче':'сделай немного погромче',
 'чуток тише':'чуток тише','слегка громче':'слегка громче',
 'на пять процентов тише':'убавь звук на пять процентов',
 'на десять процентов громче':'прибавь звук на десять процентов'
});
const normalized=raw=>raw.toLocaleLowerCase('ru-RU').replace(/ё/g,'е')
 .replace(/^(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,.!:\s]+/u,'')
 .replace(/^[\s]+|[.!?\s]+$/gu,'').replace(/[,]+/g,' ').replace(/\s+/g,' ').trim();
// Bare media controls can also mean navigation, speech volume or a prior topic.
export function requiresMusicFocus(raw){
 if(typeof raw!=='string')return false;
 const q=normalized(raw).replace(/^(?:(?:ну|эм|ээ|э|хм|слушай|так|вот|слышь)\s+){1,4}/u,'').replace(/\s+(?:пожалуйста|плиз|давай)$/u,'');
 return Object.hasOwn(focusAliases,q)||/^(?:давай )?(?:следующ(?:ий|ая|ую)|предыдущ(?:ий|ая|ую)|друг(?:ой|ую)|назад|дальше|пропусти|переключи|повтори|еще раз|продолжай|продолжи|останови|выключи|включай|стоп|хватит)$/u.test(q)||/^(?:сделай )?(?:(?:чуть(?:[- ]чуть)?|чуток|немного|слегка) )?(?:по)?(?:тише|громче)$/u.test(q);
}
export function createSpokenLanguageExtension({understand,understandQuick}){
 if(typeof understand!=='function'||typeof understandQuick!=='function')throw new TypeError('Trusted parsers required');
 function interpret(raw,{active=false,musicFocus=false}={}){
  if(!active||typeof raw!=='string'||!raw.trim())return {kind:'ignored'};
  if(raw.length>420||/[\r\n;]/.test(raw))return {kind:'unresolved',text:raw};
  const q=normalized(raw);
  if(!q)return {kind:'unresolved',text:raw};
  // Respect negation, conditional language, quotations and questions.
  // Never fix a phrase by deleting a word with semantic meaning.
  const veto=/(?:^|\s)(?:не|если|или|ли|якобы|цитата)(?:\s|$)/u.test(q)||/^(?:а )?(?:как|почему|зачем|что если|скажи как|расскажи как|можно ли|когда|где)(?:\s|$)/u.test(q)||/["«»]/u.test(raw);
  if(requiresMusicFocus(raw)){
   if(!musicFocus||veto)return {kind:'unresolved',text:raw,reason:'music-focus-required'};
   const quick=Object.hasOwn(focusAliases,q)?focusAliases[q]:raw;
   const intent=understandQuick(quick)|| (Object.hasOwn(focusAliases,q)?understand(quick):null);
   return intent?{kind:'known',intent,text:quick,mode:'quick',original:raw}:{kind:'unresolved',text:raw};
  }
  const direct=understand(raw);
  // Existing trusted non-music social questions are safe; do not broaden them.
  if(direct&&(!veto||! /^(?:music\.|radio\.)/u.test(direct)))return {kind:'known',intent:direct,text:raw,mode:'normal'};
  if(veto)return {kind:'unresolved',text:raw};
  const canonical=Object.hasOwn(aliases,q)?aliases[q]:null;
  if(canonical){const intent=understand(canonical);if(intent)return {kind:'known',intent,text:canonical,mode:'normal',original:raw};}
  if(musicFocus){
   const quick=Object.hasOwn(focusAliases,q)?focusAliases[q]:raw;
   const intent=understandQuick(quick);
   if(intent)return {kind:'known',intent,text:quick,mode:'quick',original:raw};
  }
  return {kind:'unresolved',text:raw};
 }
 return Object.freeze({interpret});
}
