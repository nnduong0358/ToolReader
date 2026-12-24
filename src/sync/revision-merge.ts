import type {SyncOperation} from '../storage/db';
export function canonical(value:unknown):string {
 if(value===undefined)return 'null';
 if(value===null||typeof value!=='object')return JSON.stringify(value);
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 return '{'+Object.entries(value).filter(([,v])=>v!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([key,v])=>JSON.stringify(key)+':'+canonical(v)).join(',')+'}';
}
export function mergeHeads(operations:SyncOperation[]):SyncOperation[]{
 const graph=new Map<string,SyncOperation>();for(const operation of operations){const existing=graph.get(operation.opId);if(existing&&canonical({...existing,state:undefined})!==canonical({...operation,state:undefined}))throw Error('Operation ID trùng nhưng nội dung khác.');graph.set(operation.opId,operation);}
 const valid=new Map<string,boolean>();const checking=new Set<string>();function resolved(op:SyncOperation):boolean{if(valid.has(op.opId))return valid.get(op.opId)!;if(checking.has(op.opId))throw Error('Nhật ký đồng bộ có vòng lặp.');checking.add(op.opId);const result=op.parents.every(parent=>{const prior=graph.get(parent);return !!prior&&prior.entityKey===op.entityKey&&resolved(prior);});checking.delete(op.opId);valid.set(op.opId,result);return result;}
 const superseded=new Set<string>();for(const op of graph.values())if(resolved(op))for(const parent of op.parents)superseded.add(parent);return [...graph.values()].filter(op=>valid.get(op.opId)&&!superseded.has(op.opId)).sort((a,b)=>a.opId.localeCompare(b.opId));
}
export function isConflict(heads:SyncOperation[]){return new Set(heads.map(op=>canonical([op.kind,op.value]))).size>1;}
