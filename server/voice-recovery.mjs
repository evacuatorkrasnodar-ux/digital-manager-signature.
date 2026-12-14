/* Living Dialogue: honest, bounded recovery. No retries or action execution.
 * A failed command may have partially executed, so never claim it did not.
 * No raw server exception messages are exposed to the user.
 */
const recoveryPools=Object.freeze({
 unclear:['Не совсем поняла. Можешь сказать чуть иначе?','Уточни, пожалуйста, что ты хочешь сделать.'],
 compound:['В этой фразе несколько возможных действий. Скажи, с какого начнём.','Уточни одну просьбу, чтобы я не выполнила лишнего.'],
 musicFocus:['Ты про музыку? Уточни, что нужно сделать с плеером.','Уточни, пожалуйста, какую команду для музыки ты имеешь в виду.'],
 longInput:['Давай разберём это по частям. Скажи сначала самое важное.','Сократи просьбу или напиши её в чате.'],
 parser:['Сейчас не могу надёжно распознать команду. Ничего не запускаю.','Не удалось разобрать команду. Можешь написать её в чате.'],
 unknown:['Точного ответа у меня пока нет. Не хочу угадывать.','Не уверена в ответе. Лучше не буду придумывать.'],
 intelligence:['Сейчас не получается получить ответ. Попробуем ещё раз?','Не удалось получить ответ от интеллекта. Можешь повторить вопрос чуть позже.'],
 command:['Не удалось подтвердить результат команды. Проверь, что получилось, прежде чем повторять.','Не уверена, что действие завершилось. Давай сначала проверим результат.'],
 unavailable:['Эта функция сейчас недоступна.','Пока не могу выполнить эту просьбу.'],
 voice:['Голос сейчас недоступен. Ответ можно прочитать на экране.'],
 microphone:['Микрофон сейчас недоступен. Можешь написать.'],
 silence:['Не услышала тебя. Можешь повторить или написать.'],
 general:['Что-то пошло не так. Можем попробовать ещё раз.']
});
export function createVoiceRecovery(){
 const rotation=new Map();
 function message(kind){
  const key=Object.hasOwn(recoveryPools,kind)?kind:'general';
  const pool=recoveryPools[key],i=(rotation.get(key)||0)%pool.length;
  rotation.set(key,i+1);return pool[i];
 }
 function response(kind){return {text:message(kind),privateTurn:true,recovered:true}}
 function clarificationKind(reason){
  switch(reason){
   case 'ambiguous-command':return 'compound';
   case 'music-focus-required':return 'musicFocus';
   case 'too-long':return 'longInput';
   case 'parser-unavailable':return 'parser';
   default:return 'unclear';
  }
 }
 function validate(route,answer){
  if(answer?.status==='unknown'&&route.kind==='intelligence')return response('unknown');
  if(answer?.truncated===true||answer?.status==='incomplete')return response(route.kind==='command'?'command':'intelligence');
  if(answer?.status==='unavailable')return response('unavailable');
  if(answer?.status==='error'||answer?.status==='failed')return response(route.kind==='command'?'command':'intelligence');
  if(typeof answer?.text!=='string'||!answer.text.trim()||answer.text.length>2000||/<\/?(?:tool_call|think)(?:\s[^>]*)?>/iu.test(answer.text))
   return response(route.kind==='command'?'command':route.kind==='intelligence'?'intelligence':'general');
  return answer;
 }
 async function respond(route,adapter,{signal}){
  if(signal.aborted)throw Error('Cancelled');
  if(route.kind==='clarify')return response(clarificationKind(route.reason));
  try{
   const answer=await adapter(route,{signal});
   if(signal.aborted)throw Error('Cancelled');
   return validate(route,answer);
  }catch(error){
   if(signal.aborted||error?.name==='AbortError')throw error;
   return response(route.kind==='command'?'command':route.kind==='intelligence'?'intelligence':'general');
  }
 }
 return Object.freeze({message,respond});
}
