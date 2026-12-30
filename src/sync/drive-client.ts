import {checkDriveNetwork} from './network-policy';
import {accessToken,markNeedsAuth} from './auth';
export const DRIVE='https://www.googleapis.com/drive/v3';export const UPLOAD='https://www.googleapis.com/upload/drive/v3';
export interface RemoteFile {id:string;name:string;size?:string;trashed?:boolean;mimeType?:string;sha256Checksum?:string;version?:string;modifiedTime?:string;appProperties?:Record<string,string>}
export const fileFields='id,name,size,trashed,mimeType,sha256Checksum,version,modifiedTime,appProperties';
export class DriveError extends Error {constructor(public status:number,message:string){super(message);}}
function waitForRetry(delay:number,signal?:AbortSignal){return new Promise<void>((resolve,reject)=>{if(signal?.aborted){reject(signal.reason);return;}const timer=setTimeout(()=>{signal?.removeEventListener('abort',abort);resolve();},delay);function abort(){clearTimeout(timer);reject(signal?.reason??new DOMException('Đã hủy','AbortError'));}signal?.addEventListener('abort',abort,{once:true});});}
export async function driveFetch(account:string,url:string,init:RequestInit={},okStatuses:number[]=[]){
 const headers=new Headers(init.headers);const method=(init.method??'GET').toUpperCase();let response:Response;
 for(let attempt=0;;attempt++){
  checkDriveNetwork(init.signal);
  headers.set('Authorization',`Bearer ${accessToken(account)}`);
  response=await fetch(url,{...init,headers});
  // GET requests, including byte ranges, are safe to retry. Resumable writes
  // are reconciled by a status probe before retrying their current offset.
  if(method!=='GET'||attempt>=2||![429,500,502,503,504].includes(response.status))break;
  const retryAfter=Number(response.headers.get('Retry-After'));await response.body?.cancel().catch(()=>{});await waitForRetry(Math.min(5000,Math.max(250*2**attempt,Number.isFinite(retryAfter)?retryAfter*1000:0)),init.signal??undefined);
 }
 if(response.status===401)await markNeedsAuth(account);
 if(!response.ok&&!okStatuses.includes(response.status)){let reason='';try{const json=await response.json();reason=json.error?.message??'';}catch{}throw new DriveError(response.status,reason||`Google Drive trả lỗi ${response.status}`);}
 return response;
}
export async function listFiles(account:string,query:string,space='drive'):Promise<RemoteFile[]>{const all:RemoteFile[]=[];let token:string|undefined;do{const params=new URLSearchParams({q:query,spaces:space,fields:`nextPageToken,incompleteSearch,files(${fileFields})`,pageSize:'1000'});if(token)params.set('pageToken',token);const json=await(await driveFetch(account,`${DRIVE}/files?${params}`)).json();if(json.incompleteSearch)throw Error('Drive chưa trả đủ danh sách tệp. Vui lòng thử lại.');all.push(...(json.files??[]));token=json.nextPageToken;}while(token);return all;}
export function property(key:string,value:string){const escape=(s:string)=>s.replace(/\\/g,'\\\\').replace(/'/g,"\\'");return `appProperties has { key='${escape(key)}' and value='${escape(value)}' }`;}
export async function getRemote(account:string,id:string,signal?:AbortSignal){const response=await driveFetch(account,`${DRIVE}/files/${encodeURIComponent(id)}?fields=${fileFields}`,{signal},[404]);return response.status===404?undefined:await response.json() as RemoteFile;}
export async function generateId(account:string,space='drive'){const result=await(await driveFetch(account,`${DRIVE}/files/generateIds?count=1&space=${space}`)).json();if(!result.ids?.[0])throw Error('Drive không tạo được ID tệp.');return result.ids[0] as string;}
