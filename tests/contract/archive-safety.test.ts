import {describe,it,expect} from 'vitest';
import {ZipWriter,BlobWriter,TextReader} from '@zip.js/zip.js';
import {Archive,safePath} from '../../src/content/adapters/archive-reader';
import {safeHref} from '../../src/content/model';
import {xml} from '../../src/content/adapters/xml-reader';

describe('document boundaries',()=>{
 it('rejects escaping archive paths and active link protocols',()=>{expect(()=>safePath('../source')).toThrow();expect(()=>safePath('%2e%2e/source')).toThrow();expect(safeHref('javascript:alert(1)')).toBeUndefined();expect(safeHref('data:text/html,test')).toBeUndefined();});
 it('rejects entity declarations in XML',()=>{expect(()=>xml('<!DOCTYPE book [<!ENTITY x "unsafe">]><book>&x;</book>')).toThrow();});
 it('checks actual decoded entry and CRC length',async()=>{const writer=new ZipWriter(new BlobWriter());await writer.add('document.xml',new TextReader('<book>Tiếng Việt</book>'),{useWebWorkers:false});const archive=await new Archive(await writer.close()).open();try{expect(await archive.text('document.xml')).toBe('<book>Tiếng Việt</book>');}finally{await archive.close();}});
});
