/** Local URL heuristics only; not a threat-intelligence service. */
export function resolveBrowserInput(value:string):string|null{
 const input=value.trim();
 if(!input||input.length>2048)return null;
 if(/^https?:\/\//i.test(input)){
  try{const u=new URL(input);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null}catch{return null}
 }
 if(/^([\w-]+\.)+[a-z]{2,}(?::\d+)?(?:\/[^\s]*)?$/i.test(input)){
  try{const u=new URL('https://'+input);return !u.username&&!u.password?u.href:null}catch{return null}
 }
 return 'https://yandex.ru/search/?text='+encodeURIComponent(input);
}
/** Local URL heuristics only; not a threat-intelligence service. */
export function checkBrowserAddress(value:string):{allowed:boolean;warning:string}{
 try{
  if(value.length>2048)return {allowed:false,warning:'Слишком длинный адрес.'};
  const u=new URL(value);
  if(!['https:','http:'].includes(u.protocol)||u.username||u.password)
   return {allowed:false,warning:'Неподдерживаемая или небезопасная схема адреса.'};
  if(u.protocol==='http:')
   return {allowed:true,warning:'Соединение без HTTPS: передаваемые данные могут быть не защищены.'};
  if(u.hostname.includes('xn--'))
   return {allowed:true,warning:'Адрес содержит международное доменное имя. Проверьте написание сайта.'};
  return {allowed:true,warning:''};
 }catch{return {allowed:false,warning:'Некорректный адрес сайта.'}}
}
