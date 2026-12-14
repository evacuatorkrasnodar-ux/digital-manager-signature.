/* SEYVEO local conversation context: bounded, non-persistent, no cloud. */
export const MAX_HISTORY_MESSAGES=6;
export const MAX_HISTORY_CHARS=2400;
export function validateHistory(history=[]){
 if(history===undefined)return [];
 if(!Array.isArray(history)||history.length>MAX_HISTORY_MESSAGES||history.length%2!==0)
  throw Error('invalid-history');
 let total=0;
 const safe=[];
 for(let i=0;i<history.length;i++){
  const row=history[i];
  const role=i%2===0?'user':'assistant';
  if(!row||typeof row!=='object'||Array.isArray(row)||row.role!==role
    ||typeof row.content!=='string')throw Error('invalid-history');
  const content=row.content.trim();
  if(!content||content.length>700)throw Error('invalid-history');
  total+=content.length;
  if(total>MAX_HISTORY_CHARS)throw Error('invalid-history');
  safe.push({role,content});
 }
 return safe;
}

// Only fixed session preferences cross the local API, never a client-supplied prompt.
export function validateVoiceStyle(value){
 if(value===undefined||value===null)return null;
 if(typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!['style','humor','questions'].includes(k))
  ||!['balanced','concise','warm'].includes(value.style)||typeof value.humor!=='boolean'||typeof value.questions!=='boolean')throw Error('invalid-voice-style');
 return Object.freeze({style:value.style,humor:value.humor,questions:value.questions});
}
export function voiceStyleGuidance(value){
 const p=validateVoiceStyle(value);if(!p)return '';
 const style={balanced:'Говори естественно и по существу.',concise:'Отвечай кратко, без лишних вступлений; сохрани необходимые детали.',warm:'Говори дружелюбно и тепло, без чрезмерной фамильярности.'}[p.style];
 return 'Настройки текущего голосового разговора: '+style+' '+(p.humor?'Лёгкий юмор только к месту, не в серьёзных ситуациях.':'Не добавляй шутки и озорные реплики.')+' '+(p.questions?'Уточняй только по необходимости.':'Не добавляй необязательные встречные вопросы. Если без уточнения нельзя безопасно ответить, уточни.')+' Избегай повторяющихся междометий и искусственных пауз. Явная текущая просьба важнее предпочтения стиля; не сокращай важные предупреждения или запрошенные подробности.';
}
