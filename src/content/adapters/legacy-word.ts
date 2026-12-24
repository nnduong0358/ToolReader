import type {DocumentAdapter} from './adapter';
import {convertLocal} from '../../workers/x2t-client';
import {docxAdapter} from './docx';
export const legacyWordAdapter:DocumentAdapter={async parse(input,sink){
  sink.progress(.02);
  const output=await convertLocal(input.file,input.format);
  const hash=await sink.asset(output,'converted/document.docx');
  sink.progress(.35);
  await docxAdapter.parse({...input,file:output,format:'docx',convertedFormat:input.format as 'doc'|'rtf'|'odt',derivedHash:hash},sink);
}};
