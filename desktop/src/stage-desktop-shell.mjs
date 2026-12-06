import {cp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {stageRuntime} from './stage-signature-runtime.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
export function stageDesktopRuntime(source){
 let s=stageRuntime(source);
 const hook='function paintScope(data){';
 if(s.split(hook).length!==2)throw new Error('Scope hook changed; audit actual runtime');
 const registration='Object.defineProperty(labRoot.host,"seyveoReadNativeSignature",{value:nativeSignatureSnapshot,configurable:true});';
 if(s.split(registration).length!==2)throw new Error('Native snapshot hook missing');
 s=s.replace(registration,registration+`
 let nativeDesktopSpectrum=null;
 Object.defineProperty(labRoot.host,"seyveoPresentNativeSpectrum",{configurable:true,value:value=>{
   nativeDesktopSpectrum=value; if(isOpen()&&mode==='spectrum')paintScope(null);
   const target=$('modeNote');
   if(target&&value&&mode==='spectrum')target.textContent='Windows DSP · цифровой FFT · профиль '+value.applied+'/'+value.requested+(value.warnings?.length?' · '+value.warnings.join('; '):'');
   else if(target&&!value&&mode==='spectrum')target.textContent='Спектр · Web Audio';
 }});
 function paintNativeDesktopSpectrum(){
   const {x,w,h}=canvas('scope');x.clearRect(0,0,w,h);
   const left=35,right=w-12,top=13,bottom=h-23,span=right-left,height=bottom-top;
   if(span<=0||height<=0)return;
   x.fillStyle='#fff';x.fillRect(0,0,w,h);x.font='10px system-ui';x.textAlign='right';
   for(const db of [0,-25,-50,-75,-100]){
     const y=bottom-(db+100)/100*height;
     x.strokeStyle='rgba(46,70,69,.12)';x.beginPath();x.moveTo(left,y);x.lineTo(right,y);x.stroke();
     x.fillStyle='#50635f';x.fillText(String(db),left-5,y+3);
   }
   const bands=nativeDesktopSpectrum.bands,bw=span/bands.length;
   const bars=bands.map((b,i)=>[left+(i+.5)*bw,b.db===null?0:clamp((b.db+100)/100,0,1)*height]);
   svPaintLiquidSpectrum(x,bars,bottom,bw,height);
   x.fillStyle='#50635f';x.textAlign='center';
   bands.forEach((b,i)=>{if(i%5===0||i===30)x.fillText(b.hz>=1000?b.hz/1000+'k':String(b.hz),left+(i+.5)*bw,bottom+15);});
 }
 `);
 return s.replace(hook,hook+"if(nativeDesktopSpectrum&&mode==='spectrum'){paintNativeDesktopSpectrum();return;}");
}
// The page contains literal </body></html> inside a note-printing JS string.
 // Insert only before the final document closing tags, never inside a script.
export function stageDesktopIndex(html){
 const end=/<\/body>\s*<\/html>\s*$/i.exec(html);
 if(!end||html.includes('src="desktop-native-ui.mjs"'))throw new Error('Index entry changed or already staged');
 return html.slice(0,end.index)+'<script type="module" src="desktop-native-ui.mjs"></script>\n'+html.slice(end.index);
}
export async function stageDesktop(){
 const dest=resolve(root,'desktop/staging/web');
 await rm(dest,{recursive:true,force:true});await mkdir(dest,{recursive:true});
 for(const folder of ['assets','knowledge','lab'])await cp(resolve(root,folder),resolve(dest,folder),{recursive:true});
 for(const file of ['index.html','sayvi-chat-new.html','seyveo-sound-lab.html','manifest.webmanifest'])await cp(resolve(root,file),resolve(dest,file));
 const runtime=resolve(dest,'assets/seyveo-soundlab-runtime.js');
 await writeFile(runtime,stageDesktopRuntime(await readFile(runtime,'utf8')));
 const index=resolve(dest,'index.html');
 const html=await readFile(index,'utf8');
 await writeFile(index,stageDesktopIndex(html));
 for(const file of ['desktop-native-ui.mjs','signature-native-session.mjs','audio-bridge.mjs'])await cp(resolve(root,'desktop/src',file),resolve(dest,file));
 console.log('Offline Signature snapshot staged');
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await stageDesktop();
