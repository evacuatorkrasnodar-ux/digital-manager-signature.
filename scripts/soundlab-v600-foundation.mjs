// V600 — explicit baseline regression runner; never loaded by the application.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const suites=[
  "soundlab-v590-unified-intelligence.test.mjs",
  "soundlab-v591-complete-intelligence.test.mjs",
  "soundlab-v592-coordinated-intelligence.test.mjs",
  "soundlab-v593-self-verification.test.mjs",
  "soundlab-v594-decision-memory.test.mjs",
  "soundlab-v595-predictive-load.test.mjs",
  "soundlab-v596-adaptive-confidence.test.mjs",
  "soundlab-v597-natural-preservation.test.mjs",
  "soundlab-v598-ultimate-sound.test.mjs",
  "soundlab-v599-intelligent-validation.test.mjs"
];
let failures=0;
for(const suite of suites){
 const result=spawnSync(process.execPath,[fileURLToPath(new URL(suite,import.meta.url))],{stdio:'inherit'});
 if(result.error||result.status!==0){failures++;console.error('V600: failed '+suite,result.error?.message||result.signal||result.status);}
}
console.log('V600 Sound Intelligence Foundation: '+(suites.length-failures)+'/'+suites.length+' suites passed');
process.exitCode=failures?1:0;
