/* SEYVEO · owner-only shared display name. No browser settings or secrets migrate. */
import {readFileSync,writeFileSync,mkdirSync,renameSync} from 'node:fs';
import {dirname} from 'node:path';
import {randomUUID} from 'node:crypto';

export function normalizeSharedName(value){
 if(typeof value!=='string'||value.length>100)throw Error('Укажи имя.');
 const name=value.normalize('NFC').trim().replace(/\s+/gu,' ');
 if(!/^[\p{L}\p{M}][\p{L}\p{M} '\u2019-]{0,31}$/u.test(name))throw Error('Имя: до 32 букв, пробелы, дефис или апостроф.');
 return name;
}
export function createSharedProfileStore(path){
 function read(){
  let raw;
  try{raw=readFileSync(path,'utf8')}catch(e){if(e.code==='ENOENT')return null;throw e}
  const v=JSON.parse(raw);
  if(!v||v.version!==1||typeof v.revision!=='string')throw Error('Повреждён профиль.');
  return {version:1,name:normalizeSharedName(v.name),revision:v.revision};
 }
 function handle(input){
  if(input?.action==='read')return {profile:read()};
  if(input?.action!=='save')throw Error('Неизвестная операция.');
  const current=read();
  if(input.revision!==(current?.revision??null))throw Error('Профиль изменился. Обнови страницу.');
  const name=normalizeSharedName(input.name);
  if(current?.name===name)return {profile:current};
  const next={version:1,name,revision:randomUUID()};
  mkdirSync(dirname(path),{recursive:true,mode:0o700});
  const tmp=path+'.'+randomUUID()+'.tmp';
  writeFileSync(tmp,JSON.stringify(next),{encoding:'utf8',mode:0o600,flag:'wx'});
  renameSync(tmp,path);
  return {profile:next};
 }
 return {read,handle};
}
export const SHARED_PROFILE_PAGE=`<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>SEYVEO · Единый профиль</title><style>
*{box-sizing:border-box}body{margin:0;color:#202728;background:#fff;font:17px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}main{max-width:480px;margin:auto;padding:28px 22px}header{display:flex;justify-content:space-between;align-items:center;margin-bottom:44px}a{color:#216d68;text-decoration:none}small{color:#657170}h1{font-size:30px;letter-spacing:-.04em;margin:0 0 12px}p{margin:0 0 24px}label{display:block;font-weight:600;margin:24px 0 8px}input,button{width:100%;font:inherit;border:1px solid #d5dddd;border-radius:14px;min-height:48px;padding:12px 14px}button{background:#216d68;color:#fff;border:0;margin-top:16px;cursor:pointer}button:disabled{opacity:.5}#status{margin-top:20px;white-space:pre-wrap}</style></head><body><main><header><a href="/#home">‹ Главная</a><small>SEYVEO</small></header><h1>Единый профиль</h1><p>Как Сэйви будет обращаться к тебе на всех устройствах?</p><form id="profileForm"><label for="name">Имя</label><input id="name" maxlength="32" required autocomplete="given-name" placeholder="Например, Роман"><button id="save" disabled>Сохранить для всех устройств</button></form><p id="status" role="status" aria-live="polite"></p><small>Имя хранится на твоём ПК. Настройки браузеров, музыка, дела и календарь не меняются.</small></main><script src="/assets/seyveo-shared-profile.js?v=1"></script></body></html>`;
