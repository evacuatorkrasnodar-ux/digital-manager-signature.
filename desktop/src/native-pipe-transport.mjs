// Desktop main process ONLY. Never expose a raw pipe or arbitrary command channel to a webpage.
import net from 'node:net';
const MAX=8192;
export function createLocalPipeTransport(name,{connect=net.createConnection,platform=process.platform,timeout=3000}={}) {
  if(platform!=='win32')throw new Error('Windows named pipe required');
  if(typeof name!=='string'||!/^seyveo-audio-[0-9a-f]{32}$/i.test(name))throw new TypeError('Invalid native session name');
  const path='\\\\.\\pipe\\'+name;
  return request=>new Promise((resolve,reject)=>{
    const frame=JSON.stringify(request)+'\n';
    if(Buffer.byteLength(frame)>MAX)return reject(new RangeError('Request too large'));
    let socket,settled=false,received=Buffer.alloc(0);
    const finish=(error,value)=>{
      if(settled)return;settled=true;clearTimeout(timer);socket?.destroy();
      error?reject(error):resolve(value);
    };
    const timer=setTimeout(()=>finish(new Error('Native request timed out')),timeout);
    try {
      socket=connect({path});
      socket.once('connect',()=>socket.write(frame));
      socket.on('data',chunk=>{
        if(received.length+chunk.length>MAX)return finish(new Error('Native response too large'));
        received=Buffer.concat([received,chunk]);
        const end=received.indexOf(10);
        if(end<0)return;
        if(end!==received.length-1)return finish(new Error('Unexpected native response frame'));
        try{finish(null,JSON.parse(received.subarray(0,end).toString('utf8')))}catch(error){finish(error)}
      });
      socket.once('error',error=>finish(error));
      socket.once('end',()=>finish(new Error('Incomplete native response')));
      socket.once('close',()=>finish(new Error('Native pipe closed')));
    } catch(error){finish(error)}
  });
}
