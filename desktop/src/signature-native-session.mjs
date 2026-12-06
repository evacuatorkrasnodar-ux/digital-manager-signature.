import {createAudioBridge} from './audio-bridge.mjs';
export const SIGNATURE_BANDS=Object.freeze([20,25,31,40,50,63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000,20000]);
const bound=(v,min,max)=>Math.max(min,Math.min(max,v));
function finite(v,label){if(!Number.isFinite(v))throw new TypeError('Invalid '+label);return v}
export function translateSignature(snapshot,available) {
  if(!snapshot||typeof snapshot!=='object'||!Array.isArray(snapshot.bands)||snapshot.bands.length>31||!Array.isArray(available))throw new TypeError('Invalid Signature snapshot');
  const warnings=new Set(), gains={};
  if(typeof snapshot.bypass!=='boolean'||typeof snapshot.compressor?.enabled!=='boolean')throw new TypeError('Missing processing state');
  const bypass=snapshot.bypass;
  for(const band of snapshot.bands){
    const hz=finite(band.hz,'frequency'),db=finite(band.gain,'gain');
    if(!db)continue;
    if(!SIGNATURE_BANDS.includes(hz)||!available.includes(hz)||band.type!=='peaking'||Object.hasOwn(gains,hz)){
      warnings.add('Параметрические и недоступные полосы не перенесены');continue;
    }
    if(!Number.isFinite(band.q)||Math.abs(band.q-4.318)>.02)warnings.add('Ширина полос фиксирована нативным EQ; АЧХ может отличаться');
    if(Math.abs(db)>6)warnings.add('Усиление EQ ограничено ±6 дБ');
    gains[hz]=bypass?0:bound(db,-6,6);
  }
  const threshold=finite(snapshot.compressor.threshold,'threshold'),ratio=finite(snapshot.compressor.ratio,'ratio');
  const compressor=!bypass&&snapshot.compressor.enabled&&ratio>1;
  if(compressor&&(threshold< -36||threshold> -12||ratio<2||ratio>6))warnings.add('Компрессор ограничен диапазоном V5');
  if(compressor&&(snapshot.compressor.attack!==10||snapshot.compressor.release!==150))warnings.add('Атака и восстановление фиксированы: 10/150 мс');
  if(snapshot.preamp!==0)warnings.add('Preamp не перенесён; нативная защита сохраняется');
  if(snapshot.unsupported?.length)for(const feature of snapshot.unsupported)warnings.add(String(feature));
  const width=finite(snapshot.width,'width'),balance=finite(snapshot.balance,'balance');
  if(width<0||width>150)warnings.add('Ширина ограничена 0–150%');
  if(balance< -100||balance>100)warnings.add('Баланс ограничен ±100');
  // Never reinterpret the existing crossover/subwoofer gain as a native bass shelf.
  // Bass/space are independent controls supplied explicitly by a native host.
  const bass=finite(snapshot.nativeBassDb??0,'bass'),space=finite(snapshot.nativeSpace??0,'space');
  if(Math.abs(bass)>6||space<0||space>100)warnings.add('Бас/пространство ограничены диапазоном V5');
  return {enabled:!bypass,gains,effects:{bassDb:bypass?0:bound(bass,-6,6),compressor,thresholdDb:bound(threshold,-36,-12),ratio:bound(ratio,2,6)},stage:{width:bypass?100:bound(width,0,150),balance:bypass?0:bound(balance,-100,100),space:bypass?0:bound(space,0,100)},warnings:[...warnings]};
}
export function readNativeSpectrum(status){
  if(status?.capabilities?.spectrum!==true||!Array.isArray(status.spectrum)||status.spectrum.length!==31)return null;
  if(!status.spectrum.every(v=>v===null||(Number.isFinite(v)&&v>=-120&&v<=0)))return null;
  return {source:'native-output-fft',sampleRate:status.sampleRate,bands:SIGNATURE_BANDS.map((hz,i)=>({hz,db:status.spectrum[i]}))};
}
// Only a trusted desktop host may create this controller, and only after acquiring
// exclusive application playback ownership (the browser player must be paused).
// This is an integration boundary, not a browser-side native connection.
export function createSignatureNativeSession({transport,ownsNativePlayback,onStatus=()=>{}}){
  if(typeof ownsNativePlayback!=='function')throw new TypeError('Playback ownership check required');
  const bridge=createAudioBridge(transport);
  let chain=Promise.resolve(),closed=false,last=null;
  const assertOwned=()=>{if(closed||ownsNativePlayback()!==true)throw new Error('Native playback not owned by desktop host')};
  function serial(work){
    const result=chain.then(()=>{assertOwned();return work()});
    chain=result.catch(()=>{});return result;
  }
  const call=async fn=>{assertOwned();const status=await fn();assertOwned();return status};
  const publish=(status,warnings=[])=>{const output={status,warnings,spectrum:readNativeSpectrum(status)};onStatus(output);return output};
  return Object.freeze({
    status:()=>serial(async()=>publish(await call(bridge.status))),
    apply:snapshot=>{
      const copy=structuredClone(snapshot);
      return serial(async()=>{
        let state=await call(bridge.status);
        if(state.mode!=='direct-playback'||state.capabilities?.bass!==true||state.capabilities?.compressor!==true||state.capabilities?.stereoStage!==true)throw new Error('Compatible direct playback V5 required');
        const mapped=translateSignature(copy,state.availableBands);
        const key=JSON.stringify(mapped);
        if(last!==key){
          last=null;
          state=await call(()=>bridge.setProfile(mapped.gains));
          state=await call(()=>bridge.setEffects(mapped.effects));
          state=await call(()=>bridge.setStage(mapped.stage));
          state=await call(()=>bridge.setEnabled(mapped.enabled));
          last=key;
        }
        return publish(state,mapped.warnings);
      });
    },
    close:()=>{closed=true;last=null}
  });
}
