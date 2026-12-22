export async function storageInfo(){const estimate=await navigator.storage?.estimate?.().catch(()=>undefined);const persisted=await navigator.storage?.persisted?.().catch(()=>false);return {usage:estimate?.usage??0,quota:estimate?.quota??0,persisted:!!persisted};}
export async function requestPersistence(){return await navigator.storage?.persist?.().catch(()=>false)??false;}
