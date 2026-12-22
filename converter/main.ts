import '../src/app/styles.css';
import {convertWord} from '../src/workers/legacy-converter-client';
const root = document.getElementById('app')!;
const heading = document.createElement('h1');heading.textContent='Chuyển đổi tài liệu';
const input=document.createElement('input');input.type='file';input.accept='.doc,.rtf,.odt';
const status=document.createElement('p');status.setAttribute('role','status');status.textContent='Chọn tài liệu cần chuyển đổi.';
const link=document.createElement('a');link.href='/';link.textContent='Về thư viện';
input.addEventListener('change',async()=>{const file=input.files?.[0];if(!file)return;status.textContent='Đang chuyển đổi Word…';try{const converted=await convertWord(file,file.name.split('.').at(-1)??'doc');const url=URL.createObjectURL(converted);const download=document.createElement('a');download.href=url;download.download='converted.docx';download.textContent='Tải DOCX đã chuyển đổi';root.append(download);status.textContent=`Đã chuyển đổi (${converted.size} byte).`;}catch(error){status.textContent=String(error);}});
root.className='error-screen';root.append(heading,input,status,link);
