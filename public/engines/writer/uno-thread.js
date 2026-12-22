/* ToolReader UNO bridge for the reduced headless LibreOffice WASM build. */
'use strict';
Module.uno_init.then(() => {
  const css = Module.uno.com.sun.star;
  const desktop = css.frame.Desktop.create(Module.getUnoComponentContext());
  const loader = css.frame.XComponentLoader.query(desktop);
  const port = Module.uno_mainPort;
  const types = {bool:Module.uno_Type.Boolean(),integer:Module.uno_Type.Long(),string:Module.uno_Type.String()};
  function properties(entries) {
    const values=[];
    const sequence=new Module.uno_Sequence_com$sun$star$beans$PropertyValue(entries.map(([name,value])=>{
      const type=typeof value==='boolean'?types.bool:typeof value==='number'?types.integer:types.string;
      const any=new Module.uno_Any(type,value);values.push(any);
      return {Name:name,Handle:0,Value:any,State:css.beans.PropertyState.DIRECT_VALUE};
    }));
    return {sequence,dispose(){sequence.delete();for(const value of values)value.delete();}};
  }
  port.onmessage=event=>{
    if(event.data.type!=='convert')return;
    let document,storable,closeable,loadProps,saveProps;let operation="load";
    try{
      loadProps=properties([['Hidden',true],['ReadOnly',false],['MacroExecutionMode',0],['UpdateDocMode',0]]);
      document=loader.loadComponentFromURL(`file://${event.data.from}`,'_blank',0,loadProps.sequence);
      if(!document)throw Error('Không mở được tài liệu Word');
      storable=css.frame.XStorable.query(document);
      if(!storable)throw Error('Tài liệu không hỗ trợ xuất DOCX');
      saveProps=properties([['Overwrite',true],['FilterName','MS Word 2007 XML']]);
      operation="export";storable.storeToURL(`file://${event.data.to}`,saveProps.sequence);
      port.postMessage({type:'converted',path:event.data.to});
    }catch(error){let message=String(error);try{const any=Module.catchUnoException(error);message=any.get()?.Message??message;any.delete();}catch{}port.postMessage({type:'error',error:`${operation}: ${message}`});}
    finally{try{if(document){closeable=css.util.XCloseable.query(document);if(closeable)closeable.close(true);else document.dispose();}}catch{}for(const handle of [closeable,storable,document])try{handle?.delete();}catch{}try{loadProps?.dispose();saveProps?.dispose();}catch{}}
  };
  port.postMessage({type:'ready'});
}).catch(error=>{Module.uno_mainPort?.postMessage({type:'error',error:String(error)});});
