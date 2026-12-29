export type DocumentFormat='txt'|'doc'|'docx'|'pdf'|'epub'|'md'|'html'|'mobi'|'azw3'|'rtf'|'odt'|'fb2';
export interface DocumentRecord {id:string;sourceHash:string;format:DocumentFormat;originalFilename:string;displayName:string;bytes:number;addedAt:number;lastOpenedAt:number;activeRevisionId?:string;localState:'importing'|'ready'|'error'|'remote-only';syncEnabled:boolean;groupIds:string[];markedRead?:boolean;encodingOverride?:string;globalDictionaryEnabled:boolean;error?:string;pendingRevisionId?:string}
export interface SourceBlob {hash:string;byteLength:number;mime:string;storageKey:string;storageBackend:'opfs'|'idb';verifiedAt:number;blob?:Blob}
export interface CompanionResource {documentId:string;normalizedPath:string;hash:string;mediaType:string;originalReference:string}
export interface Asset {hash:string;byteLength:number;mime:string;width?:number;height?:number;sourceRef?:string;storageKey:string;fallbackAssetHash?:string;status:'ready'|'unavailable'}
