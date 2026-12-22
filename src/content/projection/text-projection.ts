import type {ReplacementRule} from '../../storage/db';
export interface Projection {text:string;offsets:number[]}
export function projectText(text:string,_rules:ReplacementRule[]=[]):Projection{return {text,offsets:Array.from({length:text.length+1},(_,i)=>i)};}
