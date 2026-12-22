export class ContentError extends Error {constructor(public code:string, message:string,public retryable=false){super(message);this.name='ContentError';}}
export function errorMessage(error:unknown){return error instanceof Error?error.message:String(error);}
