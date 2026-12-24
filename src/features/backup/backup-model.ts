import type {DocumentRecord} from '../../storage/document-model';import type {Bookmark,ReadingPreferences,ReadingState,RecentEntry,ReplacementRule,Dictionary,LibraryGroup,LibraryMembership} from '../../storage/db';import type {Payload} from '../../content/portable-manifest';
export type BackupMode='metadata'|'full';
export interface BackupMetadata {reading:ReadingState[];recent:RecentEntry[];preferences:ReadingPreferences[];bookmarks:Bookmark[];rules:ReplacementRule[];dictionaries:Dictionary[];groups:LibraryGroup[];memberships:LibraryMembership[]}
export interface BackupManifest {schemaVersion:1;createdAt:number;mode:BackupMode;documents:DocumentRecord[];metadata:BackupMetadata;payloads:(Payload&{documentId:string})[];missingHashes:string[]}
