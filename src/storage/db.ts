import Dexie,{type Table} from 'dexie';
import type { ContentBatch, ContentRevision, PdfPageText } from '../content/revision';
import type { DocumentRecord, SourceBlob, Asset, CompanionResource } from './document-model';
import type { ImportJob, StorageStage, BlobReference } from './job-model';
import type { ReadingAnchor } from '../content/locators';
export interface ReadingState {documentId:string;anchor:ReadingAnchor;progressRatio:number;status:'unread'|'reading'|'finished';updatedAt:number;revisionHeads?:string[]}
export interface RecentEntry {documentId:string;lastOpenedAt:number;removed?:boolean;revisionHeads?:string[]}
export interface Bookmark {id:string;documentId:string;label:string;anchor:ReadingAnchor;createdAt:number;updatedAt:number;deleted?:boolean;revisionHeads?:string[]}
export interface ReadingPreferences {id:string;scope:'global'|'document';documentId?:string;fontFamily?:string;fontSize?:number;lineHeight?:number;paragraphSpacing?:number;contentWidth?:number;alignment?:'left'|'justify'|'center';textColor?:string;backgroundColor?:string;theme?:'light'|'dark'|'sepia';mode?:'scroll'|'paged';wordsPerPage?:number;toolbarAutoHide?:boolean;revisionHeads?:string[]}
export interface Dictionary {id:string;scope:'global'|'document';documentId?:string;enabled:boolean;currentRevision:number}
export interface ReplacementRule {id:string;dictionaryId:string;sourceText:string;replacementText:string;caseSensitive:boolean;wholeWord:boolean;enabled:boolean;revisionHeads?:string[];deleted?:boolean}
export interface RuleUndo {id:string;dictionaryId:string;changeId:string;previousValues:ReplacementRule[];currentHeads:string[]}
export interface LibraryGroup {id:string;name:string;createdAt:number;revisionHeads?:string[];deleted?:boolean}
export interface LibraryMembership {groupId:string;documentId:string;present:boolean;revisionHeads?:string[]}
export interface SyncAccount {accountKey:string;emailLabel?:string;folderId?:string;enabled:boolean;lastSuccessAt?:number;lastError?:string;state:'offline'|'needs-auth'|'ready'|'error'}
export interface SyncOperation {opId:string;accountKey:string;deviceId:string;entityKey:string;kind:'set'|'delete';parents:string[];value:unknown;createdAt:number;state:'pending'|'sent'|'received'}
export interface SyncHead {accountKey:string;entityKey:string;headOpIds:string[]}
export interface Transfer {id:string;accountKey:string;direction:'upload'|'download';payloadHash:string;expectedBytes:number;remoteId?:string;sessionUri?:string;offset:number;remoteRevision?:string;state:string;retryAt?:number;error?:string}
export interface TransferChunk {transferId:string;offset:number;bytes:Blob}
export interface DriveDocument {accountKey:string;documentId:string;remoteSourceId?:string;sourceHash:string;normalizedManifestId?:string;localRevisionId?:string;assetIds:string[];remoteState:string;lastVerifiedAt?:number}
class ToolReaderDB extends Dexie {
  documents!:Table<DocumentRecord,string>;blobs!:Table<SourceBlob,string>;assets!:Table<Asset,string>;companions!:Table<CompanionResource,[string,string]>;revisions!:Table<ContentRevision,string>;batches!:Table<ContentBatch,[string,string,number]>;pdfText!:Table<PdfPageText,[string,string,number]>;jobs!:Table<ImportJob,string>;stages!:Table<StorageStage,string>;refs!:Table<BlobReference,[string,string,string,string]>;
  reading!:Table<ReadingState,string>;recent!:Table<RecentEntry,string>;preferences!:Table<ReadingPreferences,string>;bookmarks!:Table<Bookmark,string>;dictionaries!:Table<Dictionary,string>;rules!:Table<ReplacementRule,string>;undo!:Table<RuleUndo,string>;groups!:Table<LibraryGroup,string>;memberships!:Table<LibraryMembership,[string,string]>;accounts!:Table<SyncAccount,string>;ops!:Table<SyncOperation,string>;heads!:Table<SyncHead,[string,string]>;transfers!:Table<Transfer,string>;transferChunks!:Table<TransferChunk,[string,number]>;driveDocs!:Table<DriveDocument,[string,string]>;meta!:Table<{key:string;value:unknown},string>;
  constructor(){super('ToolReader');this.version(1).stores({documents:'id,sourceHash,displayName,format,addedAt,lastOpenedAt,localState',blobs:'hash',assets:'hash',companions:'[documentId+normalizedPath],documentId,hash',revisions:'id,documentId,sourceHash,state',batches:'[revisionId+viewId+index],[revisionId+viewId],revisionId',pdfText:'[revisionId+viewId+page],revisionId',jobs:'id,documentId,state',stages:'id,ownerJobId,state,leaseUntil',refs:'[hash+ownerType+ownerId+purpose],hash,[ownerType+ownerId]',reading:'documentId,updatedAt',recent:'documentId,lastOpenedAt',preferences:'id,scope,documentId',bookmarks:'id,documentId',dictionaries:'id,scope,documentId',rules:'id,dictionaryId',undo:'id,dictionaryId',groups:'id,name',memberships:'[groupId+documentId],groupId,documentId',accounts:'accountKey',ops:'opId,[accountKey+entityKey],accountKey,state',heads:'[accountKey+entityKey],accountKey',transfers:'id,accountKey,state',driveDocs:'[accountKey+documentId],accountKey,documentId',meta:'key'});this.version(2).stores({transferChunks:'[transferId+offset],transferId'});}
}
export const db=new ToolReaderDB();
