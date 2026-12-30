import {openReaderControls,selectReaderText} from './support/reader';
import {test,expect,type BrowserContext,type Route} from '@playwright/test';import {createHash} from 'node:crypto';
interface MockFile {trashed?:boolean;id:string;name:string;mimeType?:string;parents?:string[];appProperties?:Record<string,string>;bytes?:Buffer;size?:string;sha256Checksum?:string;modifiedTime?:string}
for(const format of ['txt','docx'] as const)test(`Drive mock ${format} transfers raw bytes, normalized content and dictionary across two profiles`,async({browser,page})=>{
 test.setTimeout(90000);const files=new Map<string,MockFile>();const sessions=new Map<string,MockFile>();let next=0,expired=false;
 let hiddenCopy:string|undefined,holdSecond:Promise<void>|undefined;
 let holdSource:Promise<void>|undefined;
 const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PUT,PATCH,DELETE,OPTIONS','access-control-expose-headers':'Location,Range'};
 async function mount(context:BrowserContext,mobile=false){
 await context.addInitScript(({mobile})=>{
  Object.defineProperty(navigator,'connection',{configurable:true,value:Object.assign(new EventTarget(),{type:mobile?'cellular':'wifi'})});
  if(mobile)Object.defineProperty(navigator,'userAgentData',{configurable:true,value:{mobile:true}});
 },{mobile});
 await context.route('https://accounts.google.com/gsi/client',route=>route.fulfill({contentType:'application/javascript',body:`window.google={accounts:{oauth2:{initTokenClient:opts=>({requestAccessToken:()=>opts.callback({access_token:'test-account-token',expires_in:3600,scope:opts.scope})})}}};`}));await context.route('https://www.googleapis.com/**',async route=>{const req=route.request(),url=new URL(req.url()),method=req.method(),p=url.pathname;const reply=(data:unknown,status=200,extra:Record<string,string>={})=>route.fulfill({status,headers:{...headers,...extra},contentType:'application/json',body:JSON.stringify(data)});if(method==='OPTIONS'){await route.fulfill({status:204,headers});return;}if(expired)return reply({error:{message:'Phiên đã hết hạn'}},401);if(p.endsWith('/about'))return reply({user:{permissionId:'acct',emailAddress:'reader@example.test'}});if(p.endsWith('/generateIds'))return reply({ids:[`f${++next}`]});if(method==='GET'&&p.endsWith('/files')){let result=[...files.values()].filter(f=>!f.trashed&&f.id!==hiddenCopy);const q=url.searchParams.get('q')??'';const space=url.searchParams.get('spaces');result=result.filter(f=>space==='appDataFolder'?f.parents?.includes('appDataFolder'):!f.parents?.includes('appDataFolder'));for(const match of q.matchAll(/key='([^']+)' and value='([^']+)'/g))result=result.filter(f=>f.appProperties?.[match[1]]===match[2]);if(q.includes('mimeType ='))result=result.filter(f=>f.mimeType==='application/vnd.google-apps.folder');return reply({files:result.map(({bytes,...f})=>f)});}
 if(method==='POST'&&p.startsWith('/upload/')){uploads++;const meta=req.postDataJSON() as MockFile;if(files.has(meta.id))return reply({},409);const session=`https://www.googleapis.com/upload/drive/v3/files?session=${meta.id}`;sessions.set(meta.id,meta);return reply({},200,{location:session});}
 if(method==='PUT'&&url.searchParams.has('session')){const id=url.searchParams.get('session')!,meta=sessions.get(id);if(!meta)return reply({},404);const bytes=req.postDataBuffer()??Buffer.alloc(0);const range=req.headers()['content-range']??'';if(range.startsWith('bytes */'))return reply({},308);const previous=meta.bytes??Buffer.alloc(0);meta.bytes=Buffer.concat([previous,bytes]);const total=Number(range.split('/').at(-1));if(meta.bytes.length<total)return reply({},308,{range:`bytes=0-${meta.bytes.length-1}`});meta.size=String(meta.bytes.length);meta.sha256Checksum=createHash('sha256').update(meta.bytes).digest('hex');meta.modifiedTime=new Date().toISOString();files.set(id,meta);return reply({id});}
 if(method==='POST'&&p.endsWith('/files')){const meta=req.postDataJSON() as MockFile;files.set(meta.id,meta);return reply({id:meta.id});}
 if(method==='PATCH'&&p.includes('/files/')){
  const file=files.get(p.split('/').at(-1)!);
  if(!file||req.postDataJSON().trashed!==true)return reply({},400);
  if(file.id==='old-source'&&failTrash){failTrash=false;return reply({error:{message:'Dọn bản cũ bị gián đoạn'}},400);}
  file.trashed=true;return reply({id:file.id,trashed:true});
 }
 if(method==='DELETE'&&p.includes('/files/')){
  const file=files.get(p.split('/').at(-1)!);
  if(file?.appProperties?.toolReaderKind!=='ops'||!file.parents?.includes('appDataFolder'))return reply({},400);
  files.delete(file.id);
  return route.fulfill({status:204,headers});
 }
 if(method==='GET'&&p.includes('/files/')){const id=p.split('/').at(-1)!,file=files.get(id);if(!file)return reply({},404);if(url.searchParams.get('alt')==='media'){reads.set(id,(reads.get(id)??0)+1);
 if(id==='old-bundle'&&failBundle){failBundle=false;return reply({},400);}
 if(!file.parents?.includes('appDataFolder'))mediaReads++;if(id==='old-source')await holdSource;if(id==='second-bundle')await holdSecond;await route.fulfill({status:200,headers,contentType:'application/octet-stream',body:file.bytes??Buffer.alloc(0)});return;}const {bytes,...metadata}=file;return reply(metadata);}
 return reply({error:{message:`Unhandled mock ${method} ${p}`}},400);});}
 let mediaReads=0,uploads=0,failBundle=true,failTrash=true;
 const reads=new Map<string,number>();
 await mount(page.context());await page.goto('/');const source=format==='txt'?Buffer.from('Chương 1\nDiệp Phàm đọc truyện.'):await (await import('node:fs/promises')).readFile('tests/fixtures/generated/word1.docx');const originalText=format==='txt'?'Diệp Phàm đọc truyện.':'Diệp Phàm 1 trước ảnh.';const changedText=originalText.replace('Diệp Phàm','Ye Fan');await page.getByLabel('Chọn tệp truyện').setInputFiles({name:`drive-story.${format}`,mimeType:format==='txt'?'text/plain':'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:source});await expect(page.getByText(originalText,{exact:true})).toBeVisible();await selectReaderText(page,'Diệp Phàm');await page.getByRole('button',{name:'Đổi từ nhanh'}).click();await page.getByLabel('Thay bằng').fill('Ye Fan');await page.getByRole('button',{name:'Lưu quy tắc'}).click();await expect(page.getByText(changedText,{exact:true})).toBeVisible();await expect(page.locator('.reader-import-progress')).toHaveCount(0);await openReaderControls(page);await page.getByRole('button',{name:'Về thư viện'}).click();await page.getByRole('link',{name:'Google Drive'}).click();await page.getByLabel('OAuth Client ID').fill('fake.apps.googleusercontent.com');await page.getByRole('button',{name:'Kết nối Google Drive'}).click();await expect(page.getByText('reader@example.test')).toBeVisible();
 const synced='Đã đồng bộ thư viện và dữ liệu đọc.';
 await expect(page.getByText(synced)).toBeVisible({timeout:30000});
 await expect(page.getByText('Tải truyện lên Drive')).toHaveCount(0);
 const contents=(kind:string)=>[...files.values()].filter(f=>!f.trashed&&f.appProperties?.toolReaderKind==='vault-'+kind);
 const progress=page.getByRole('region',{name:'Tiến độ đồng bộ'});
 await expect(progress).toContainText('Đã xử lý 1/1 truyện');
 await expect(progress).toContainText('Thành công 1');
 await expect(progress).toContainText('Thất bại 0');
 expect(contents('source')).toHaveLength(1);
 expect(contents('source')[0].bytes?.equals(source)).toBe(false);
 expect(contents('key-v1')[0].parents).toEqual(['appDataFolder']);
 expect(contents('ops')).toHaveLength(1);
 for(const file of [...contents('source'),...contents('bundle'),...contents('ops')]){
  expect(file.name).toMatch(/^[a-f0-9-]+\.bin$/);
  expect(JSON.stringify(file.appProperties)).not.toContain('drive-story');
  expect(file.bytes!.includes(Buffer.from('drive-story'))).toBe(false);
  expect(file.bytes!.includes(Buffer.from(originalText))).toBe(false);
 }
 expect(await page.evaluate(()=>JSON.stringify(sessionStorage))).not.toContain('test-account-token');
 expect(await page.evaluate(()=>localStorage.getItem('toolreader-public-client-id'))).toBe('fake.apps.googleusercontent.com');
 // A new port on localhost shares the public cookie but has no localStorage entry.
 await page.evaluate(()=>localStorage.removeItem('toolreader-public-client-id'));
 await page.reload();
 await expect(page.getByRole('button',{name:'Ngắt kết nối'})).toBeVisible();
 await expect(page.getByText('reader@example.test')).toBeVisible();
 await page.getByRole('button',{name:'Ngắt kết nối'}).click();
 await page.reload();
 await expect(page.getByText('Đã lưu Client ID trên trình duyệt này.')).toBeVisible();
 await page.getByRole('button',{name:'Đổi Client ID'}).click();
 await expect(page.getByLabel('OAuth Client ID')).toHaveValue('fake.apps.googleusercontent.com');
 await page.getByRole('button',{name:'Kết nối Google Drive'}).click();
 await expect(page.getByText(synced)).toBeVisible();
 expect(contents('bundle')).toHaveLength(1);

 if(format==='docx'){
  await page.getByRole('link',{name:'Thư viện'}).click();
  await page.getByRole('button',{name:'Đánh dấu đã đọc'}).click();
  await expect(page.locator('.book-open,.recent-item')).toHaveCount(0);
  await page.getByRole('link',{name:'Google Drive'}).click();
  await page.getByRole('button',{name:'Đồng bộ ngay'}).click();
  await expect(page.getByText(synced)).toBeVisible();
  expect(contents('bundle')).toHaveLength(1);
  await page.goto('/');
  await expect(page.getByRole('button',{name:'Đã đọc (1)'})).toBeVisible();
  await expect(page.locator('.book-open,.recent-item')).toHaveCount(0);
 }
 if(format==='docx'){
  const previousJournals=contents('ops').length;
  await page.getByRole('link',{name:'Cài đặt',exact:true}).click();
  await page.getByLabel('Phông chữ').selectOption('Arial, sans-serif');
  await page.getByLabel('Cỡ chữ').evaluate(element=>{
   const input=element as HTMLInputElement;
   input.value='32';
   input.dispatchEvent(new Event('input',{bubbles:true}));
  });
  await expect.poll(()=>contents('ops').length,{timeout:10000}).toBeGreaterThan(previousJournals);
 }
 const other=await browser.newContext();
 try{
  const mobile=format==='txt';
  await mount(other,mobile);
  const second=await other.newPage();
  await second.goto(new URL('/drive',page.url()).href);
  await second.getByLabel('OAuth Client ID').fill('fake.apps.googleusercontent.com');
  await second.getByRole('button',{name:'Kết nối Google Drive'}).click();
  const beforeListing=mediaReads;
  await expect(second.getByText(synced)).toBeVisible({timeout:20000});
  expect(mediaReads).toBe(beforeListing);
  if(mobile)await expect(second.getByText('Cài đặt giao diện dùng chung với các điện thoại khác.',{exact:false})).toBeVisible();
  await expect(second.getByText('Chỉ trên Drive')).toBeVisible();
  if(!mobile){
   await second.getByRole('link',{name:'Cài đặt',exact:true}).click();
   await expect(second.getByLabel('Phông chữ')).toHaveValue('Arial, sans-serif');
   await expect(second.getByLabel('Cỡ chữ')).toHaveValue('32');
  }
  // Opening a Drive-only book after reloading must not require a second login.
  if(format==='txt')await second.reload();
  await second.getByRole('link',{name:'Thư viện'}).click();
  if(format==='docx'){
   await second.getByRole('button',{name:'Đã đọc (1)'}).click();
   await expect(second.locator('.book-open')).toContainText('drive-story');
   await second.getByRole('button',{name:'Quản lý drive-story'}).click();
   await second.getByRole('button',{name:'Lưu trữ truyện',exact:true}).click();
   await expect(second.locator('.book-open')).toHaveCount(0);
   await second.getByRole('link',{name:'Google Drive'}).click();
   await second.getByRole('button',{name:'Đồng bộ ngay'}).click();
   await expect(second.getByText(synced)).toBeVisible();
   await expect(second.getByRole('button',{name:'Xóa trên Drive'})).toHaveCount(0);
   await second.getByRole('link',{name:'Thư viện'}).click();
   await second.getByRole('button',{name:'Truyện lưu trữ (1)'}).click();
   await expect(second.locator('.book-open .document-shelf-archived')).toHaveText('Lưu trữ');
  }
  if(mobile){
   const beforeOpen=mediaReads;
   await Promise.all([
    second.waitForEvent('dialog').then(async dialog=>{
     expect(dialog.message()).toContain('dữ liệu di động');
     await dialog.dismiss();
    }),
    second.locator('.book-open').click(),
   ]);
   await expect(second.getByText(/Đang tải .* từ Drive/)).toHaveCount(0);
   expect(mediaReads).toBe(beforeOpen);
   await Promise.all([
    second.waitForEvent('dialog').then(dialog=>dialog.accept()),
    second.locator('.book-open').click(),
   ]);
  }else{
   await second.locator('.book-open').click();
  }

  const expectedText=changedText;
  await expect(second.getByText(expectedText,{exact:true})).toBeVisible({timeout:15000});
  await second.evaluate(()=>navigator.serviceWorker.ready);
  await expect.poll(()=>second.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
  await other.setOffline(true);
  await second.reload();
  await expect(second.getByText(expectedText,{exact:true})).toBeVisible();
  if(format==='docx')await expect(second.locator('.reading-text img')).toBeVisible();
 }finally{await other.close();}
 if(format==='docx'){
  await page.getByRole('link',{name:'Google Drive'}).click();
  await page.getByRole('button',{name:'Đồng bộ ngay'}).click();
  await expect(page.getByText(synced)).toBeVisible();
  await expect(page.getByRole('button',{name:'Xóa trên Drive'})).toHaveCount(0);
  await page.getByRole('link',{name:'Thư viện'}).click();
  await page.getByRole('button',{name:'Truyện lưu trữ (1)'}).click();
  await page.getByRole('button',{name:'Quản lý drive-story'}).click();
  await expect(page.getByRole('button',{name:'Gỡ bản cục bộ'})).toHaveCount(0);
  return;
 }

 await page.getByRole('link',{name:'Thư viện'}).click();
 await page.evaluate(()=>{
  const network=(navigator as Navigator&{connection:EventTarget&{type:string}}).connection;
  network.type='cellular';
  network.dispatchEvent(new Event('change'));
 });
 await page.getByLabel('Chọn tệp truyện').setInputFiles({
  name:'new.txt',mimeType:'text/plain',buffer:Buffer.from('Truyện thêm sau khi kết nối.'),
 });
 await expect(page.getByText('Truyện thêm sau khi kết nối.')).toBeVisible();
 await expect.poll(()=>contents('bundle').length,{timeout:10000}).toBe(2);
 await openReaderControls(page);
 await page.getByRole('button',{name:'Về thư viện'}).click();
 await page.getByRole('link',{name:'Google Drive'}).click();
 const trash=page.locator('.row').filter({hasText:'drive-story'}).getByRole('button',{name:'Xóa trên Drive'});
 page.once('dialog',dialog=>dialog.dismiss());
 await trash.click();
 expect(contents('bundle')).toHaveLength(2);
 page.once('dialog',dialog=>dialog.accept());
 await trash.click();
 await expect(page.getByText('Đã chuyển truyện vào Thùng rác Drive.')).toBeVisible();
 await page.getByRole('button',{name:'Đồng bộ ngay'}).click();
 await expect(page.getByText(synced)).toBeVisible();
 expect(contents('source')).toHaveLength(1);
 expect(contents('bundle')).toHaveLength(1);
 await page.getByRole('link',{name:'Thư viện'}).click();
 await expect(page.locator('.book-open').filter({hasText:'drive-story'})).toContainText('Sẵn sàng offline');

 // A previous client has uploaded an unencrypted document and archive.
 const legacyBytes=Buffer.concat([Buffer.alloc(4*1024*1024),Buffer.from('Tên riêng tư')]);
 const hash=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex');
 const seed=(id:string,name:string,kind:string,bytes:Buffer)=>{
  files.set(id,{id,name,bytes,size:String(bytes.length),sha256Checksum:hash(bytes),appProperties:{
   toolReaderKind:kind,documentId:'old-doc',sourceHash:hash(legacyBytes),payloadHash:hash(bytes),sourceId:'old-source',revisionId:'old-rev'
  }});
 };
 let release!:()=>void;
 holdSource=new Promise<void>(resolve=>release=resolve);
 let resume!:()=>void;
 holdSecond=new Promise<void>(resolve=>resume=resolve);
 seed('old-source','Tên riêng tư.txt','source',legacyBytes);
 seed('old-bundle','old.zip','bundle',Buffer.from('legacy bundle'));
 const otherBytes=Buffer.alloc(0);
 seed('second-source','Other.txt','source',otherBytes);
 seed('second-bundle','other.zip','bundle',Buffer.from('other bundle'));
 for(const id of ['second-source','second-bundle']){
  Object.assign(files.get(id)!.appProperties!,{documentId:'other-doc',sourceId:'second-source',sourceHash:hash(otherBytes)});
 }
 const legacyJournal=Buffer.from(JSON.stringify({schemaVersion:1,operations:[{
  opId:'legacy-setting',accountKey:'acct',deviceId:'old-device',entityKey:'preferences:global:fontSize',
  kind:'set',parents:[],value:30,createdAt:1,state:'sent',
 }]}));
 files.set('old-ops',{id:'old-ops',name:'legacy-ops.json',bytes:legacyJournal,size:String(legacyJournal.length),
  parents:['appDataFolder'],sha256Checksum:hash(legacyJournal),appProperties:{toolReaderKind:'ops',payloadHash:hash(legacyJournal)}});
 await page.getByRole('link',{name:'Google Drive'}).click();
 await page.getByRole('button',{name:'Đồng bộ ngay'}).click();
 try{
  await expect(progress).toContainText('Đang tải bản cũ');
  await expect(progress).toContainText('Đã xử lý 0/2 truyện');
  await expect(progress).toContainText('0 / 4,19 MB');
  await expect(progress).not.toContainText('Tên riêng tư');
 }finally{release();}
 await expect(progress).toContainText('Thất bại 1');
 expect(files.get('old-source')?.trashed).toBeFalsy();
 expect(files.get('old-bundle')?.trashed).toBeFalsy();
 const verifiedSource=contents('source').at(-1)!.id;
 const count=reads.get(verifiedSource);
 expect(count).toBeGreaterThan(0);
 await page.getByRole('button',{name:'Đồng bộ ngay'}).click();
 // Reload mid-batch while Drive search temporarily omits the first completed source.
 await expect(progress).toContainText('Thành công 1');
 await expect(progress).toContainText('Đã xử lý 1/2 truyện');
 hiddenCopy=verifiedSource;
 const firstBundle=contents('bundle').at(-1)!.id;
 const bundleReads=reads.get(firstBundle);
 const copy=files.get(verifiedSource)!;
 const before=copy.bytes!;
 try{
  await page.reload();
  await expect(progress).toContainText('Đã bỏ qua 1 truyện');
  await expect(progress).toContainText('Đã xử lý 0/1 truyện');
  await expect(progress).toContainText('Còn lại 1 truyện');
  copy.bytes=Buffer.from(before);
  copy.bytes[copy.bytes.length-1]^=1;
  copy.sha256Checksum=copy.appProperties!.payloadHash=hash(copy.bytes);
 }finally{hiddenCopy=undefined;resume();}
 await expect(page.getByRole('alert')).toContainText('Tệp Drive đã thay đổi');
 expect(reads.get(firstBundle)).toBe(bundleReads);
 expect(reads.get(verifiedSource)).toBe(count);
 expect(files.get('old-bundle')?.trashed).toBeFalsy();
 expect(contents('source')).toHaveLength(3);
 expect(contents('bundle')).toHaveLength(3);
 await page.getByRole('button',{name:'Đồng bộ ngay'}).click();
 await expect(page.getByRole('alert')).toContainText('Không thể xác thực');
 await expect(progress).toContainText('Thất bại 1');
 expect(files.get('old-source')?.trashed).toBeFalsy();
 copy.bytes=before;
 copy.sha256Checksum=copy.appProperties!.payloadHash=hash(before);
 await page.getByRole('button',{name:'Đồng bộ ngay'}).click();
 await expect(page.getByRole('alert')).toContainText('Dọn bản cũ bị gián đoạn');
 expect(files.get('old-bundle')?.trashed).toBe(true);
 expect(files.get('old-source')?.trashed).toBeFalsy();
 const journalCount=contents('ops').length;
 await page.getByRole('button',{name:'Đồng bộ ngay'}).click();
 await expect(page.getByText(synced)).toBeVisible();
 await expect(progress).toContainText('Đã xử lý 2/2 tệp');
 expect(files.get('old-source')?.trashed).toBe(true);
 expect(files.get('old-bundle')?.trashed).toBe(true);
 expect(files.get('second-source')?.trashed).toBe(true);
 expect(files.get('second-bundle')?.trashed).toBe(true);
 expect(contents('source')).toHaveLength(3);
 expect(contents('source').some(file=>file.size==='28')).toBe(true);
 expect(files.has('old-ops')).toBe(false);
 expect(contents('ops')).toHaveLength(journalCount+1);
 expect(contents('ops').at(-1)?.bytes?.includes(Buffer.from('legacy-setting'))).toBe(false);
 const baseline={mediaReads,uploads};
 await page.getByRole('button',{name:'Đồng bộ ngay'}).click();
 await expect(page.getByText(synced)).toBeVisible();
 await expect(progress).toHaveCount(0);
 expect({mediaReads,uploads}).toEqual(baseline);
 await expect(page.getByText('Tên riêng tư',{exact:true})).toBeVisible();
 const localHash=hash(source);
 seed('local-legacy-source','Local.txt','source',source);
 seed('local-legacy-bundle','local.zip','bundle',Buffer.from('local legacy bundle'));
 for(const id of ['local-legacy-source','local-legacy-bundle']){
  Object.assign(files.get(id)!.appProperties!,{documentId:'local-legacy-doc',sourceId:'local-legacy-source',sourceHash:localHash});
 }
 await page.getByRole('button',{name:'Đồng bộ ngay'}).click();
 await expect(page.getByText(synced)).toBeVisible();
 expect(reads.has('local-legacy-source')).toBe(false);
 expect(reads.get('local-legacy-bundle')).toBeGreaterThan(0);
 expect(files.get('local-legacy-source')?.trashed).toBe(true);
 expired=true;
 await page.getByRole('button',{name:'Đồng bộ ngay'}).click();
 await expect(page.getByRole('button',{name:'Kết nối Google Drive'})).toBeVisible();
 expect(await page.evaluate(()=>sessionStorage.getItem('toolreader-tab-drive'))).toBeNull();
});
