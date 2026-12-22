import {getBlob} from '../storage/blob-store';
import type {ImageBlock} from './model';
export async function imageURL(block:ImageBlock){if(block.asset.kind!=='stored')return undefined;const blob=await getBlob(block.asset.renditionHash??block.asset.hash);return URL.createObjectURL(blob);}
