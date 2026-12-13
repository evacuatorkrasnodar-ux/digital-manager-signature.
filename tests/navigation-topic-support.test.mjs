import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createNavigationTopicSupport} from '../server/navigation-topic-support.mjs';
import {createIntentClarification} from '../server/intent-clarification.mjs';
const sandbox={window:{},document:{}};
for(const name of ['seyveo-command-engine.js','assistant-intents.js'])vm.runInNewContext(readFileSync(new URL('../assets/'+name,import.meta.url),'utf8'),sandbox);
const cmd=sandbox.window.SEYVEO_COMMAND.understand,nav=sandbox.window.SEYVEO_INTENT_NAV.understand;
const support=createNavigationTopicSupport({understandCommand:cmd,understandNavigation:nav});
const checks=[];
for(const [topic,tool] of [['браузер','browser'],['настройки','manage'],['здоровье','health'],['забота','care'],['заметки','notes'],['календарь','calendar'],['дела','tasks'],['почта','mail'],['мой мир','life'],['контакты','world']]){
 checks.push(['topic '+topic,()=>{const c=createIntentClarification(support);const p=c.route(topic);assert.equal(p?.kind,'confirmation-request');assert.equal(c.route('да'),null);c.route(topic);c.played();const r=c.route('ага, давай');assert.equal(r.intent,'navigation.'+tool);assert.equal(nav(r.text).tool,tool);assert.equal(c.route('да'),null)}]);
 checks.push(['explicit '+topic,()=>{const t=support.topics[topic];assert.equal(support.understand(t.text),'navigation.'+tool)}]);
}
checks.push(
 ['music retained',()=>assert.equal(support.understand('включи музыку'),'music.play')],
 ['radio retained',()=>assert.equal(support.understand('включи радио'),'radio.play')],
 ['unsupported alarm not invented',()=>assert.equal(support.topics['будильник'],undefined)],
 ['no external URL',()=>assert.equal(support.understand('открой example.com'),null)],
 ['no account integration',()=>assert.equal(support.understand('подключи банк'),null)],
 ['no negated navigation',()=>assert.equal(support.understand('не открывай браузер'),null)],
 ['no indirect navigation',()=>assert.equal(support.understand('как открыть здоровье'),null)],
 ['unavailable destination omitted',()=>{const s=createNavigationTopicSupport({understandCommand:cmd,understandNavigation:()=>null});assert.equal(s.topics['здоровье'],undefined)}],
 ['no action on refusal',()=>{const c=createIntentClarification(support);c.route('почта');c.played();assert.equal(c.route('не сейчас').kind,'confirmation-cancelled');assert.equal(c.route('да'),null)}],
 ['switch topic',()=>{const c=createIntentClarification(support);c.route('почта');c.played();c.route('календарь');c.played();assert.equal(c.route('да').intent,'navigation.calendar')}]
);
for(const [name,fn] of checks){fn();console.log('PASS '+name)}
console.log(checks.length+'/'+checks.length+' PASS');
