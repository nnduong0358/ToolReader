/* Keep the native converter entirely inside this dedicated worker. */
let port;
let ready;
let start;
const base = new URL('./',self.location.href).href;
const ModuleConfig = {
  mainScriptUrlOrBlob: new Blob([`importScripts(${JSON.stringify(new URL('soffice.js',base).href)});`],{type:'text/javascript'}),
  locateFile: (name) => new URL(name,base).href,
  uno_scripts: [new URL('uno-thread.js',base).href],
  arguments: ['--headless','--norestore','--nologo','--nodefault'],
  print: () => {}, printErr: () => {},
  onAbort: message => self.postMessage({type:'error',error:String(message)}),
};
self.Module = ModuleConfig;
self.onmessage = async event=>{
  if(event.data.type!=='convert')return;
  try {
    if(!ready){
      ready = new Promise(resolve=>{start=resolve;});
      importScripts(new URL('soffice.js',base).href);
      port=await self.Module.uno_main;
      port.onmessage=e=>{
        if(e.data.type==='ready'){start();return;}
        if(e.data.type==='converted'){
          try{const bytes=self.FS.readFile(e.data.path);const output=bytes.slice().buffer;self.postMessage({type:'converted',buffer:output},[output]);}catch(error){self.postMessage({type:'error',error:String(error)});}
        } else if(e.data.type==='error')self.postMessage(e.data);
      };
      await ready;
    }
    const extension=String(event.data.extension).replace(/[^a-z0-9]/gi,'').toLowerCase()||'doc';
    const input='/tmp/toolreader-input.'+extension;const output='/tmp/toolreader-output.docx';
    self.FS.writeFile(input,new Uint8Array(event.data.buffer));
    port.postMessage({type:'convert',from:input,to:output});
  } catch(error){self.postMessage({type:'error',error:String(error)});}
};
