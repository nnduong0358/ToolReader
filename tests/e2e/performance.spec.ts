import {openReaderControls,selectReaderText} from './support/reader';
import {test,expect,type Browser,type Page,type CDPSession} from '@playwright/test';
import {mkdtemp,open,rm,writeFile,stat,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {performance} from 'node:perf_hooks';

type Format='txt'|'docx'|'epub'|'pdf';
interface Sample {
 firstContentMs:number;
 importCompleteMs:number;
 reopenMs:number;
 frameP95Ms:number;
 scrollSampleSeconds:number;
 settingsResponseMs:number;
 ruleResponseMs?:number;
 peakMemoryIncreaseMiB?:number;
}

async function chromeMemory(session:CDPSession):Promise<number|undefined>{
 if(process.platform!=='linux')return;
 const {processInfo}=await session.send('SystemInfo.getProcessInfo');
 const values=await Promise.all(processInfo.map(async info=>{
  try{const content=await readFile(`/proc/${info.id}/smaps_rollup`,'utf8');return Number(/^Pss:\s+(\d+)/m.exec(content)?.[1]??0);}
  catch{return 0;}
 }));
 const total=values.reduce((sum,value)=>sum+value,0);
 return total?total/1024:undefined;
}

async function firstContent(page:Page,format:Format){
 if(format==='pdf'){
  const target=page.locator('.reading-text canvas').first();
  await expect(target).toBeVisible({timeout:60000});
  await expect(page.getByRole('button',{name:'Phóng to trang 1',exact:true})).toBeEnabled({timeout:60000});
 }else await expect(page.locator('.reading-text')).toContainText('Diệp Phàm',{timeout:60000});
}

async function scrollFrames(page:Page,seconds:number){
 return page.evaluate(seconds=>new Promise<number>(resolve=>{
  const scroll=document.querySelector('.reader-scroll')!;
  const intervals:number[]=[];let last=performance.now();const start=last;
  function frame(time:number){intervals.push(time-last);last=time;scroll.scrollTop+=100;if(time-start<seconds*1000)requestAnimationFrame(frame);else{intervals.sort((a,b)=>a-b);resolve(intervals[Math.floor(intervals.length*.95)]);}}
  requestAnimationFrame(frame);
 }),seconds);
}

async function benchmark(browser:Browser,format:Format,filename:string,resultPath:string){
 const samples:Sample[]=[];const bytes=(await stat(filename)).size;const firstLimit=format==='txt'?5000:10000;
 try{
  for(let run=0;run<5;run++){
   const context=await browser.newContext();const session=await browser.newBrowserCDPSession();
   let timer:ReturnType<typeof setInterval>|undefined;
   let sampling=false,peak=0,baseline:number|undefined;
   try{
    const page=await context.newPage();await page.goto('http://localhost:4173');await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);await context.setOffline(true);
    baseline=await chromeMemory(session);peak=baseline??0;
    async function measure(){if(sampling)return;sampling=true;try{peak=Math.max(peak,await chromeMemory(session)??0);}catch{/* A renderer may have exited. */}finally{sampling=false;}}
    timer=setInterval(()=>void measure(),1000);
    const start=performance.now();await page.getByLabel('Chọn tệp truyện').setInputFiles(filename);await firstContent(page,format);const firstContentMs=Math.round(performance.now()-start);
    // Exercise settings while the import job is still publishing batches.
    const settings=performance.now();await openReaderControls(page);await expect(page.getByRole('dialog',{name:'Cài đặt',exact:true})).toBeVisible();const settingsResponseMs=Math.round(performance.now()-settings);await page.getByRole('button',{name:'Đóng bảng'}).click();
    await expect(page.locator('.reader-import-progress')).toHaveCount(0,{timeout:180000});await expect(page.getByRole('alert')).toHaveCount(0);const importCompleteMs=Math.round(performance.now()-start);
    const reopen=performance.now();await page.reload();await firstContent(page,format);const reopenMs=Math.round(performance.now()-reopen);
    let ruleResponseMs:number|undefined;
    if(format!=='pdf'){
     await selectReaderText(page,'Diệp Phàm');await page.getByRole('button',{name:'Đổi từ nhanh'}).click();await page.getByLabel('Thay bằng').fill('Ye Fan');
     const ruleStart=performance.now();await page.getByRole('button',{name:'Lưu quy tắc'}).click();await expect(page.locator('.reading-text')).toContainText('Ye Fan',{timeout:10000});ruleResponseMs=Math.round(performance.now()-ruleStart);
    }
    const scrollSampleSeconds=run===4?30:3;
    const frameP95Ms=Math.round(await scrollFrames(page,scrollSampleSeconds)*10)/10;
    await measure();const peakMemoryIncreaseMiB=baseline===undefined?undefined:Math.round(Math.max(0,peak-baseline));
    const sample={firstContentMs,importCompleteMs,reopenMs,frameP95Ms,scrollSampleSeconds,settingsResponseMs,ruleResponseMs,peakMemoryIncreaseMiB};samples.push(sample);console.log(`${format.toUpperCase()} run ${run+1}: ${JSON.stringify(sample)}`);
   }finally{if(timer)clearInterval(timer);await session.detach().catch(()=>{});await context.close();}
  }
 }finally{
  await writeFile(resultPath,JSON.stringify({format,bytes,chromeRuns:samples,memoryMethod:'Linux Chrome process PSS sampled every second via CDP process IDs',targets:{firstContentMs:firstLimit,minimumFirstContentPasses:4,reopenMs:3000,frameP95Ms:33,ruleResponseMs:1000,peakMemoryIncreaseMiB:1536}},null,2));
 }
 expect(samples).toHaveLength(5);
 expect.soft(samples.filter(sample=>sample.firstContentMs<=firstLimit).length).toBeGreaterThanOrEqual(4);
 for(const sample of samples){expect.soft(sample.reopenMs).toBeLessThanOrEqual(3000);if(sample.scrollSampleSeconds===30)expect.soft(sample.frameP95Ms).toBeLessThanOrEqual(33);if(sample.peakMemoryIncreaseMiB!==undefined)expect.soft(sample.peakMemoryIncreaseMiB).toBeLessThanOrEqual(1536);}
 if(format!=='pdf')expect.soft(samples.filter(sample=>(sample.ruleResponseMs??Infinity)<=1000).length).toBeGreaterThanOrEqual(4);
}

test('@performance imports and reopens a 50 MiB TXT offline',async({browser})=>{
 test.setTimeout(420000);
 const directory=await mkdtemp(path.join(tmpdir(),'toolreader-perf-'));const filename=path.join(directory,'large.txt');const size=50*1024*1024;
 const chapter=Buffer.from('Chương 1\n'+('Diệp Phàm đọc truyện tiếng Việt và chữ Hán 你好。\n'.repeat(1024)));
 try{
  const file=await open(filename,'w');try{for(let i=0;i<size;i+=chapter.length)await file.write(size-i>=chapter.length?chapter:Buffer.alloc(size-i,32));}finally{await file.close();}
  await benchmark(browser,'txt',filename,'tests/e2e/results/performance.json');
 }finally{await rm(directory,{recursive:true,force:true});}
});
for(const format of ['docx','epub','pdf'] as const)test(`@performance imports and reopens 100 MiB ${format.toUpperCase()}`,async({browser})=>{
 test.setTimeout(900000);const directory=process.env.TOOLREADER_FIXTURE_DIR??path.resolve('tests/fixtures/generated');await benchmark(browser,format,path.join(directory,`large.${format}`),`tests/e2e/results/performance-${format}.json`);
});

test('@performance cold legacy DOC conversion with embedded pictures',async({browser})=>{
 test.setTimeout(300000);const directory=process.env.TOOLREADER_FIXTURE_DIR??path.resolve('tests/fixtures/generated');const filename=path.join(directory,'legacy','large.doc');const info=await stat(filename).catch(()=>undefined);test.skip(!info,'Generate the optional DOC sample with python3 tests/fixtures/generate.py --large --word.');
 const context=await browser.newContext(),session=await browser.newBrowserCDPSession();let timer:ReturnType<typeof setInterval>|undefined;let sampling=false,peak=0,baseline:number|undefined;let sample:Record<string,number|undefined>={};
 try{
  const page=await context.newPage();await page.goto('http://localhost:4173');await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);await page.getByRole('button',{name:'Chuẩn bị DOC offline'}).click();await expect(page.getByText('Word cũ đã sẵn sàng offline')).toBeVisible({timeout:60000});await context.setOffline(true);
  baseline=await chromeMemory(session);peak=baseline??0;const measure=async()=>{if(sampling)return;sampling=true;try{peak=Math.max(peak,await chromeMemory(session)??0);}catch{/* Browser process exited. */}finally{sampling=false;}};timer=setInterval(()=>void measure(),1000);
  const start=performance.now();await page.getByLabel('Chọn tệp truyện').setInputFiles(filename);await expect(page.locator('.reading-text')).toContainText('Diệp Phàm',{timeout:180000});const firstContentMs=Math.round(performance.now()-start);await expect(page.locator('.reader-import-progress')).toHaveCount(0,{timeout:180000});const importCompleteMs=Math.round(performance.now()-start);await expect(page.getByRole('alert')).toHaveCount(0);
  const reopen=performance.now();await page.reload();await expect(page.locator('.reading-text')).toContainText('Diệp Phàm',{timeout:15000});const reopenMs=Math.round(performance.now()-reopen);
  await page.getByRole('button',{name:'Phóng to ảnh'}).first().scrollIntoViewIfNeeded();await expect(page.locator('.reading-text img').first()).toBeVisible({timeout:15000});await measure();sample={firstContentMs,importCompleteMs,reopenMs,peakMemoryIncreaseMiB:baseline===undefined?undefined:Math.round(Math.max(0,peak-baseline))};console.log(`DOC cold: ${JSON.stringify(sample)}`);
 }finally{if(timer)clearInterval(timer);await session.detach().catch(()=>{});await context.close();await writeFile('tests/e2e/results/performance-doc.json',JSON.stringify({format:'doc',engine:'x2t v9.3.2+4',bytes:info?.size,chromeRuns:Object.keys(sample).length?[sample]:[],offlineEngineCached:true,memoryMethod:'Chrome PSS sampled every second'},null,2));}
});
