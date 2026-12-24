/* Local x2t document conversion; binary is provided by the pinned upstream release. */
self.onmessage = async ({data}) => {
  try {
    const base = new URL('./', self.location.href);
    const ready = new Promise((resolve, reject) => {
      self.Module = {
        locateFile: name => new URL(name, base).href,
        onRuntimeInitialized: resolve,
        onAbort: reason => reject(new Error(String(reason))),
        print: () => {}, printErr: () => {},
      };
      importScripts(new URL('x2t.js', base).href);
      if (self.Module.calledRun) resolve();
    });
    await ready;
    const engine = self.Module;
    const extension = ['doc','rtf','odt','mobi','epub','fb2','docx'].includes(data.extension) ? data.extension : 'doc';
    const target = data.target === 'epub' ? 'epub' : 'docx';
    const from = `/working/input.${extension}`, to = `/working/output.${target}`;
    for (const path of ['/working/media','/working/fonts','/working/themes']) engine.FS.mkdirTree(path);
    engine.FS.writeFile(from, new Uint8Array(data.buffer));
    const formats = {docx:65,doc:66,odt:67,rtf:68,epub:72,fb2:73,mobi:74};
    engine.FS.writeFile('/working/config.xml', `<?xml version="1.0" encoding="utf-8"?><TaskQueueDataConvert><m_sFileFrom>${from}</m_sFileFrom><m_sFileTo>${to}</m_sFileTo><m_nFormatFrom>${formats[extension]}</m_nFormatFrom><m_nFormatTo>${formats[target]}</m_nFormatTo><m_sFontDir>/working/fonts/</m_sFontDir><m_sThemeDir>/working/themes</m_sThemeDir><m_bIsNoBase64>1</m_bIsNoBase64></TaskQueueDataConvert>`);
    const code = engine.ccall('main1', 'number', ['string'], ['/working/config.xml']);
    if (code !== 0) throw new Error(`Bộ chuyển đổi trả mã lỗi ${code}.`);
    const output = engine.FS.readFile(to).slice().buffer;
    self.postMessage({type:'converted',buffer:output},[output]);
  } catch (error) { self.postMessage({type:'error',error:String(error)}); }
};
