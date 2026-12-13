/* Explicit, device-local conversation settings. No transcripts, habits,
 * names, audio, inferred traits or network writes. Persistence is opt-in. */
export const voicePreferencesKey='seyveo-living-dialogue-preferences-v1';
export function sanitizeVoicePreferences(value){
 return {style:['balanced','concise','warm'].includes(value?.style)?value.style:'balanced',
  humor:typeof value?.humor==='boolean'?value.humor:true,
  questions:typeof value?.questions==='boolean'?value.questions:true};
}
export function createVoicePreferences(storage){
 let saved=false,current=sanitizeVoicePreferences();
 try{
  const raw=storage?.getItem(voicePreferencesKey);
  if(raw){const data=JSON.parse(raw);if(data?.version===1&&data.consent===true){current=sanitizeVoicePreferences(data);saved=true}}
 }catch{}
 function snapshot(){return {...current,saved}}
 function apply(value){current=sanitizeVoicePreferences(value);return snapshot()}
 function save(value,consent){
  apply(value);
  if(consent!==true)return {ok:false,reason:'consent-required',...snapshot()};
  try{
   if(!storage)throw Error('Storage unavailable');
   storage.setItem(voicePreferencesKey,JSON.stringify({version:1,consent:true,...current}));
   saved=true;return {ok:true,...snapshot()};
  }catch{return {ok:false,reason:'storage-unavailable',...snapshot()}}
 }
 function clear(){
  current=sanitizeVoicePreferences();
  try{if(!storage)throw Error('Storage unavailable');storage.removeItem(voicePreferencesKey);saved=false;return {ok:true,...snapshot()}}
  catch{return {ok:false,reason:'storage-unavailable',...snapshot()}}
 }
 return Object.freeze({snapshot,apply,save,clear});
}
