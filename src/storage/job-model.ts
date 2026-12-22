import type { DocumentFormat } from './document-model';
export interface ImportJob {id:string;documentId:string;inputHash?:string;format:DocumentFormat;state:'queued'|'staging'|'parsing'|'validating'|'ready'|'failed'|'cancelled';progress:number;stageId?:string;revisionId?:string;error?:string;adapterVersion:string;cancelRequested:boolean;createdAt:number;updatedAt:number}
export interface StorageStage {id:string;ownerJobId:string;reservedBytes:number;writtenRefs:string[];state:'writing'|'verified'|'committed'|'abandoned';leaseUntil:number;commitId?:string}
export interface BlobReference {hash:string;ownerType:'document'|'revision'|'stage'|'backup'|'asset';ownerId:string;purpose:string}
