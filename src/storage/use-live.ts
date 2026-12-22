import {liveQuery} from 'dexie';import {useEffect,useState} from 'preact/hooks';
export function useLive<T>(query:()=>T|Promise<T>,dependencies:unknown[],initial:T):T{const [value,setValue]=useState<T>(initial);useEffect(()=>{const subscription=liveQuery(query).subscribe({next:setValue,error:e=>console.error(e)});return()=>subscription.unsubscribe();},dependencies);return value;}
