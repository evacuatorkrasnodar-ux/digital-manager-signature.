import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createSpokenLanguageExtension} from '../server/spoken-language-extension.mjs';
const sandbox={window:{},document:{}};
vm.runInNewContext(readFileSync(new URL('../assets/seyveo-command-engine.js',import.meta.url),'utf8'),sandbox);
const cmd=sandbox.window.SEYVEO_COMMAND;
const ext=createSpokenLanguageExtension(cmd);
const normal={active:true},music={active:true,musicFocus:true};
const cases=[
 ['музон включи','music.play',normal],['музыку бы','music.play',normal],
 ['Сэйви, включи пожалуйста музыку','music.play',normal],['ну это музыку включи','music.play',normal],
 ['песню назад','music.previous',normal],['музычку поставь','music.play',normal],
 ['включи музку','music.play',normal],['музон выруби','music.pause',normal],
 ['поставь музон на паузу','music.pause',normal],['останови эту песню','music.pause',normal],
 ['вруби музыку','music.play',normal],['чё как','presence',normal],['спс','thanks',normal],
 ['давай другую','music.next',music],['давай следующую','music.next',music],
 ['чуть потише','music.quieter',music],['сделай немного погромче','music.louder',music],
 ['на пять процентов тише','music.quieter',music],['на десять процентов громче','music.louder',music],
 ['давай другую',null,normal],['чуть потише',null,normal],
 ['ещё',null,normal],['погнали',null,normal],['давай дальше',null,normal],
 ['не врубай музыку',null,music],['а как врубить музыку',null,music],
 ['если включишь музыку',null,music],['музыку включи или радио',null,music],
 ['скажи как включить музыку',null,music],['«включи музыку»',null,music],
 ['включи музыку; не включай радио',null,music],['музон включи',null,{active:false}],
 ['а почему?',null,music],['не надо музыку',null,music],['музыку бы не включать',null,music]
];
for(const [phrase,intent,opt] of cases){
 const r=ext.interpret(phrase,opt);
 assert.equal(r.intent??null,intent,phrase);
 if(r.kind==='known')assert.equal((r.mode==='quick'?cmd.understandQuick:cmd.understand)(r.text),intent);
 console.log('PASS '+phrase);
}
assert.equal(ext.interpret('на пять процентов тише',music).text,'убавь звук на пять процентов');
assert.equal(ext.interpret('сделай немного погромче',music).text,'сделай немного погромче');
assert.equal(ext.interpret('включи музыку'+' '.repeat(500)+'не надо',music).kind,'unresolved');
assert.equal(ext.interpret('давай другую',music).mode,'quick');
console.log((cases.length+4)+'/'+(cases.length+4)+' PASS');
