import {networkKind} from './network-policy';
import {loadSession,saveSession,clearSession,type DriveSession} from './session';
import {rememberClientId,savedClientId} from './client-id';
import {db} from '../storage/db';
const SCOPE='https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.appdata';
let active:DriveSession|undefined;
let generation=0;
let expiryTimer:number|undefined;
let loading:Promise<void>|undefined;
interface TokenResponse {access_token?:string;expires_in?:number;error?:string;scope?:string}
interface Gis {accounts:{oauth2:{initTokenClient(options:{client_id:string;scope:string;callback:(result:TokenResponse)=>void;error_callback:(error:unknown)=>void}):{requestAccessToken(options:{prompt:string}):void};revoke(token:string,callback:()=>void):void}}}
const google=()=> (window as Window&{google?:Gis}).google;
function loadGis(){if(google())return Promise.resolve();return loading??=new Promise<void>((resolve,reject)=>{const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.onload=()=>resolve();script.onerror=()=>{loading=undefined;script.remove();reject(Error('Không kết nối được Google Identity Services.'));};document.head.append(script);});}
export function currentAccount(){return active&&active.expiresAt>Date.now()?active.accountKey:undefined;}
export function accessToken(accountKey:string){if(!active||active.accountKey!==accountKey||active.expiresAt<=Date.now())throw Error('Cần kết nối lại Google Drive.');return active.accessToken;}
export async function connectDrive(clientId:string){if(networkKind()==='offline')throw Error('Đang ngoại tuyến.');if(!clientId.trim())throw Error('Cần nhập OAuth Client ID của Google Cloud.');generation++;await loadGis();const response=await new Promise<TokenResponse>((resolve,reject)=>{const client=google()!.accounts.oauth2.initTokenClient({client_id:clientId.trim(),scope:SCOPE,callback:resolve,error_callback:()=>reject(Error('Cửa sổ xác thực Google đã đóng hoặc bị chặn.'))});client.requestAccessToken({prompt:'select_account'});});if(!response.access_token||response.error)throw Error(response.error??'Google không cấp token phản hồi.');if(response.scope&&!SCOPE.split(' ').every(scope=>response.scope!.includes(scope)))throw Error('Cần cấp quyền Drive file và appdata để đồng bộ.');
 if(networkKind()==='offline')throw Error('Đang ngoại tuyến.');
 const about=await fetch('https://www.googleapis.com/drive/v3/about?fields=user(permissionId,emailAddress,displayName)',{headers:{Authorization:`Bearer ${response.access_token}`}});if(!about.ok)throw Error('Không lấy được thông tin tài khoản Google Drive.');const user=(await about.json()).user;if(!user?.permissionId)throw Error('Không xác định được tài khoản Drive.');const session:DriveSession={accountKey:user.permissionId,clientId:clientId.trim(),accessToken:response.access_token,expiresAt:Date.now()+Number(response.expires_in??3600)*1000-30000};
 const old=await db.accounts.get(user.permissionId);
 await db.accounts.put({...old,accountKey:user.permissionId,emailLabel:user.emailAddress??user.displayName,enabled:true,state:'ready'});
 rememberClientId(clientId);
 await saveSession(session);
 activate(session);
 return session.accountKey;
}
function activate(session:DriveSession){
 active=session;
 clearTimeout(expiryTimer);
 expiryTimer=window.setTimeout(()=>void markNeedsAuth(session.accountKey),Math.max(0,session.expiresAt-Date.now()));
 window.dispatchEvent(new Event('toolreader-drive-connected'));
}

export async function restoreDrive(){
 const version=generation;
 const session=await loadSession(savedClientId());
 if(!session||active||version!==generation)return;
 activate(session);
 return session.accountKey;
}
export async function disconnectDrive(){generation++;clearSession();const old=active;clearTimeout(expiryTimer);active=undefined;window.dispatchEvent(new Event('toolreader-drive-disconnected'));if(old)await db.accounts.update(old.accountKey,{state:'needs-auth'});}
export async function markNeedsAuth(accountKey:string){if(active?.accountKey===accountKey){generation++;clearSession();active=undefined;clearTimeout(expiryTimer);window.dispatchEvent(new Event('toolreader-drive-expired'));}await db.accounts.update(accountKey,{state:'needs-auth'});}
