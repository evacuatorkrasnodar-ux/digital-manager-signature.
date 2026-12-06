// Patch a PRIVATE desktop staging copy only. Do not write to the deployed PWA.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const marker='function apply(){syncLabSharedVolume(true);';
const code=`function nativeSignatureSnapshot(){
 const dynamics=effectiveCompressorSettings();
 const unsupported=[];
 if(crossoverActive||engineerCrossoverManaged())unsupported.push('Кроссовер / отдельный сабвуфер не поддерживается V5');
 if(carAlign)unsupported.push('Задержки каналов не поддерживаются V5');
 if(intelligenceActive||liveAuto||resonanceEnabled||acousticAutoEnabled)unsupported.push('Автоматические акустические коррекции пока не перенесены');
 if(roomTest)unsupported.push('Акустические измерения требуют отдельного маршрута');
 return {bypass,preamp:settings.preamp,bands:[
 ...values.map((gain,i)=>({...effectiveParamBand(i),gain})),
 ...(studio31Enabled?studio31Effective().map(b=>({...b,type:'peaking'})):[])
 ],compressor:{...dynamics,enabled:protect&&!bypass&&dynamics.ratio>1},
 width:spatialEffective*100,balance:settings.balance,volume:settings.volume,unsupported,
 browserPaused:audio.paused};
}
function apply(){syncLabSharedVolume(true);`;
export function stageRuntime(source){
 if(typeof source!=='string'||source.split(marker).length!==2)throw new Error('Sound Lab apply marker changed; re-audit current source');
 // Function is registered only in the staged desktop copy; no native access or effect
 // on public playback, and no global event that can send a command to the OS.
 return source.replace(marker,code).replace('window.SEYVEO_STUDIO_RESOURCES=()=>studioResourceSamples.map(x=>({...x}));','window.SEYVEO_STUDIO_RESOURCES=()=>studioResourceSamples.map(x=>({...x}));\\nObject.defineProperty(labRoot.host,"seyveoReadNativeSignature",{value:nativeSignatureSnapshot,configurable:true});'.replace('\\n','\n'));
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const source=await readFile(resolve(root,'assets/seyveo-soundlab-runtime.js'),'utf8');
 const target=resolve(root,'desktop/staging/assets/seyveo-soundlab-runtime.js');
 await mkdir(dirname(target),{recursive:true});await writeFile(target,stageRuntime(source));
 console.log('Private desktop runtime staged:',target);
}
