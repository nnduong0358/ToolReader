import { describe, expect, it } from 'vitest';
import { validateBlock } from '../../src/content/model';
import { makeBatches } from '../../src/content/normalize/normalizer';
import type { ContentBlock } from '../../src/content/model';
const text: ContentBlock = {kind:'text',id:'a',order:0,source:{kind:'txt',byteStart:0,byteEnd:3,decodedStart:0},role:'paragraph',text:'abc'};
describe('canonical blocks',()=>{it('validates order and payload',()=>{expect(()=>validateBlock(text)).not.toThrow();expect(()=>validateBlock({...text,order:-1})).toThrow();});it('retains sequence and batches',()=>{const blocks=[text,{...text,id:'b',order:1,text:'def'}];expect(makeBatches('r','reflow',blocks).flatMap(b=>b.blocks)).toEqual(blocks);});});
