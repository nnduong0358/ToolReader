import {getDocument,GlobalWorkerOptions,PDFDataRangeTransport,PDFWorker} from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
GlobalWorkerOptions.workerSrc=pdfWorker;
class BlobRange extends PDFDataRangeTransport {
  constructor(private blob:Blob){super(blob.size,null,false);}
  override requestDataRange(begin:number,end:number){void this.blob.slice(begin,end).arrayBuffer().then(bytes=>this.onDataRange(begin,new Uint8Array(bytes)));}
}
export function openPdf(blob:Blob){
  const inWorker=typeof document==='undefined';
  const absolute=(path:string)=>new URL(path,globalThis.location.origin).href;
  const port=inWorker?new Worker(absolute(pdfWorker),{type:'module'}):undefined;
  const worker=port?PDFWorker.create({port}):undefined;
  const task=getDocument({range:new BlobRange(blob),length:blob.size,worker,cMapUrl:absolute('/engines/pdf/cmaps/'),cMapPacked:true,standardFontDataUrl:absolute('/engines/pdf/standard_fonts/'),wasmUrl:absolute('/engines/pdf/wasm/'),iccUrl:absolute('/engines/pdf/iccs/'),useWorkerFetch:true,disableFontFace:inWorker,useSystemFonts:!inWorker,isEvalSupported:false,enableXfa:false,disableAutoFetch:true});
  if(port){const destroy=task.destroy.bind(task);task.destroy=async()=>{try{await destroy();}finally{worker?.destroy();port.terminate();}};}
  return task;
}

export {TextLayer} from "pdfjs-dist";
