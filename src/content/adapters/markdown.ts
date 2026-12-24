import MarkdownIt from 'markdown-it';import type {DocumentAdapter} from './adapter';import {parseMarkup} from './markup-walker';
const markdown=new MarkdownIt({html:true,linkify:false});
export const markdownAdapter:DocumentAdapter={async parse(input,sink){sink.view('reflow','reflow',{text:true,reflow:true,search:true});await parseMarkup(markdown.render(await input.file.text()),input.filename,input,sink);sink.progress(1);}};
