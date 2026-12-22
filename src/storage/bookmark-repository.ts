import {db} from './db';import type {ReadingAnchor} from '../content/locators';
export async function addBookmark(documentId:string,label:string,anchor:ReadingAnchor){if(!label.trim())throw Error('Tên dấu trang không được trống');await db.bookmarks.put({id:crypto.randomUUID(),documentId,label:label.trim(),anchor,createdAt:Date.now(),updatedAt:Date.now()});}
export async function removeBookmark(id:string){await db.bookmarks.update(id,{deleted:true,updatedAt:Date.now()});}
