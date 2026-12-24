import type {DocumentAdapter} from './adapter';import {parseMarkup} from './markup-walker';
export const htmlAdapter:DocumentAdapter={async parse(input,sink){sink.view('reflow','reflow',{text:true,reflow:true,search:true});await parseMarkup(await input.file.text(),input.filename,input,sink);sink.progress(1);}};
