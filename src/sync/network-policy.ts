type Network = 'offline'|'wifi'|'cellular'|'unknown';
type Connection = EventTarget & {type?:string;saveData?:boolean};
type Mode = 'background'|'manual'|'read';

function connection(){
 return (navigator as Navigator & {connection?:Connection}).connection;
}

export function networkKind():Network {
 if(typeof navigator==='undefined')return 'unknown';
 const info=connection();
 if(navigator.onLine===false||info?.type==='none')return 'offline';
 if(info?.type==='wifi'&&!info.saveData)return 'wifi';
 return info?.type==='cellular'?'cellular':'unknown';
}

let backgroundDeclined=false;
const guards=new WeakMap<AbortSignal,()=>void>();

export function checkDriveNetwork(signal?:AbortSignal|null){
 if(signal)guards.get(signal)?.();
 signal?.throwIfAborted();
 if(networkKind()==='offline')throw new DOMException('Đang ngoại tuyến.','AbortError');
}

export async function withDriveNetwork<T>(
 mode:Mode, external:AbortSignal|undefined,
 work:(policy:{signal:AbortSignal;allow:(kind:'transfer'|'journal-read')=>boolean})=>Promise<T>,
):Promise<T>{
 const controller=new AbortController();
 const signal=external?AbortSignal.any([external,controller.signal]):controller.signal;
 let approved:Network|undefined;
 let declined=false;
 const check=()=>{
  const current=networkKind();
  if(current==='wifi')backgroundDeclined=false;
  if(current==='offline'||(approved&&approved!==current))
   controller.abort(new DOMException('Kết nối mạng đã thay đổi. Tác vụ Drive đã dừng.','AbortError'));
 };
 const allow=(kind:'transfer'|'journal-read')=>{
  check();
  signal.throwIfAborted();
  const network=networkKind();
  if(network==='wifi'||approved===network){
   approved=network;
   return true;
  }
  if(declined||(mode==='background'&&(backgroundDeclined||kind==='journal-read')))return false;
  const label=network==='cellular'?'Bạn đang dùng dữ liệu di động.':'ToolReader chưa xác nhận được Wi-Fi.';
  const action=mode==='read'?'Tải truyện này từ Google Drive?':'Cho phép truyền dữ liệu Google Drive lần này?';
  if(!window.confirm(label+' '+action)){
   declined=true;
   backgroundDeclined=true;
   return false;
  }
  // The OS can change networks while the confirmation is open.
  if(networkKind()!==network){
   controller.abort(new DOMException('Kết nối mạng đã thay đổi. Hãy thử lại.','AbortError'));
   signal.throwIfAborted();
  }
  approved=network;
  backgroundDeclined=false;
  return true;
 };
 const info=typeof navigator==='undefined'?undefined:connection();
 guards.set(signal,check);
 info?.addEventListener('change',check);
 if(typeof window!=='undefined')window.addEventListener('offline',check);
 try{
  check();
  signal.throwIfAborted();
  return await work({signal,allow});
 }finally{
  guards.delete(signal);
  info?.removeEventListener('change',check);
  if(typeof window!=='undefined')window.removeEventListener('offline',check);
 }
}

export function watchNetworkChange(listener:()=>void){
 const info=connection();
 const changed=()=>{
  if(networkKind()==='wifi'){
   backgroundDeclined=false;
   listener();
  }
 };
 info?.addEventListener('change',changed);
 return ()=>info?.removeEventListener('change',changed);
}
