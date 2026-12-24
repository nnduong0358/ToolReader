export async function convertLocal(file:Blob,extension:string,target:'docx'|'epub'='docx',signal?:AbortSignal):Promise<Blob>{
  const buffer=await file.arrayBuffer();
  const worker=new Worker('/engines/x2t/converter-worker.js');
  return new Promise((resolve,reject)=>{
    let finished=false;
    const timer=setTimeout(()=>finish(new Error('Chuyển đổi quá thời gian chờ.')),120000);
    const abort=()=>finish(new Error('Đã hủy chuyển đổi.'));
    function finish(error?:Error,value?:Blob){if(finished)return;finished=true;clearTimeout(timer);worker.terminate();signal?.removeEventListener('abort',abort);if(error)reject(error);else resolve(value!);}
    worker.onmessage=({data})=>data.type==='converted'?finish(undefined,new Blob([data.buffer],{type:target==='epub'?'application/epub+zip':'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})):finish(new Error(data.error));
    worker.onerror=e=>finish(new Error(e.message||'Không mở được bộ chuyển đổi cục bộ.'));
    signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted){abort();return;}
    worker.postMessage({buffer,extension,target},[buffer]);
  });
}
