import {convertLocal} from './x2t-client';
export async function convertWord(file:Blob,extension:string,signal?:AbortSignal):Promise<Blob>{try{return await convertLocal(file,extension,'docx',signal);}catch(error){if(signal?.aborted)throw error;return convertWriter(file,extension,signal);}}
async function convertWriter(file:Blob,extension:string,signal?:AbortSignal):Promise<Blob>{
 if(!crossOriginIsolated)throw new Error('Bộ chuyển đổi Word cần môi trường cô lập.');
 const worker=new Worker('/engines/writer/engine-worker.js');const buffer=await file.arrayBuffer();
 return new Promise((resolve,reject)=>{let complete=false;const timer=setTimeout(()=>end(new Error('Chuyển đổi Word vượt thời gian chờ.')),120000);const abort=()=>end(new Error('Đã hủy chuyển đổi Word.'));signal?.addEventListener('abort',abort,{once:true});
 function end(error?:Error,blob?:Blob){if(complete)return;complete=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);worker.terminate();if(error)reject(error);else resolve(blob!);}
 worker.onerror=e=>end(new Error(e.message||'Không thể khởi tạo bộ chuyển đổi Word.'));
 worker.onmessage=e=>{if(e.data.type==='error')end(new Error(e.data.error));else if(e.data.type==='converted')end(undefined,new Blob([e.data.buffer],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}));};worker.postMessage({type:'convert',extension,buffer},[buffer]);
 });
}
