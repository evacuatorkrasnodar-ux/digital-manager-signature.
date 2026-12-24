/* Private Home shortcuts, independent of name and organizer. */
import {readFileSync,writeFileSync,mkdirSync,renameSync} from 'node:fs';
import {dirname} from 'node:path';
import {randomUUID} from 'node:crypto';
const personal=new Set('music documents notebook wallet calendar health browser mail contacts care family smart-home management tasks note-create note-scan note-draw wallet-card wallet-finances wallet-currency wallet-goals wallet-receipts wallet-payments wallet-family wallet-debts wallet-calculator wallet-analytics'.split(' '));
const business=new Set('business-pulse business-chats business-mail business-documents business-company business-people'.split(' '));
export function normalizeHome(value){
 if(!value||typeof value!=='object'||typeof value.showSmart!=='boolean'||(value.showLabels!==undefined&&typeof value.showLabels!=='boolean'))throw Error('Неверные настройки главной.');
 function ids(list,allowed,limit){
  if(!Array.isArray(list)||list.length>limit||list.some(id=>typeof id!=='string'||!allowed.has(id))||new Set(list).size!==list.length)throw Error('Неверный список значков.');
  return list.slice();
 }
 return {items:ids(value.items,personal,8-(value.showSmart?1:0)),businessItems:ids(value.businessItems,business,4),showSmart:value.showSmart,showLabels:value.showLabels!==false,custom:true,autoSelect:false,businessAutoSelect:false};
}
export function createSharedHomeStore(path){
 function read(){
  let raw;try{raw=readFileSync(path,'utf8')}catch(e){if(e.code==='ENOENT')return null;throw e}
  const v=JSON.parse(raw);
  if(v?.version!==1||typeof v.revision!=='string')throw Error('Повреждены настройки главной.');
  return {version:1,revision:v.revision,preference:normalizeHome(v.preference)};
 }
 function handle(input){
  if(input.action==='home-read')return {home:read()};
  if(input.action!=='home-save')throw Error('Неизвестная операция.');
  const current=read(),incoming=input.preference;
  const preference=normalizeHome(current&&incoming&&incoming.showLabels===undefined?{...incoming,showLabels:current.preference.showLabels}:incoming);
  if(current&&JSON.stringify(current.preference)===JSON.stringify(preference))return {home:current};
  if(input.revision!==(current?.revision??null))return {home:current,conflict:true};
  const next={version:1,revision:randomUUID(),preference};
  mkdirSync(dirname(path),{recursive:true,mode:0o700});
  if(current)writeFileSync(path+'.previous',JSON.stringify(current),{encoding:'utf8',mode:0o600});
  const tmp=path+'.'+randomUUID()+'.tmp';
  writeFileSync(tmp,JSON.stringify(next),{encoding:'utf8',mode:0o600,flag:'wx'});
  renameSync(tmp,path);
  return {home:next};
 }
 return {read,handle};
}
