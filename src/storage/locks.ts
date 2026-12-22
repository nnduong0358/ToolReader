const pending=new Map<string,Promise<unknown>>();
export async function locked<T>(key:string,action:()=>Promise<T>):Promise<T>{
 if(typeof navigator!=='undefined'&&navigator.locks)return navigator.locks.request(`toolreader:${key}`,action);
 const prev=pending.get(key)??Promise.resolve();const next=prev.catch(()=>{}).then(action);pending.set(key,next);try{return await next;}finally{if(pending.get(key)===next)pending.delete(key);}
}
