"""Small deterministic uncompressed PalmDOC/MOBI6 fixture (synthetic text and image)."""
from pathlib import Path
import struct,base64
root=Path(__file__).parent/'generated'
image=(root/'picture.png').read_bytes()
text='<html><head><title>ToolReader</title></head><body><h1>Chương 1</h1><p>Diệp Phàm trước ảnh <img recindex="1"/> sau ảnh.</p></body></html>'.encode()
header=bytearray(16+248);struct.pack_into('>H',header,0,1);struct.pack_into('>I',header,4,len(text));struct.pack_into('>H',header,8,1);struct.pack_into('>H',header,10,4096)
header[16:20]=b'MOBI'
for offset,value in [(20,248),(24,2),(28,65001),(32,12345),(36,6),(84,len(header)),(88,10),(108,2),(112,0xffffffff),(116,0),(128,0),(240,0),(244,0xffffffff)]:struct.pack_into('>I',header,offset,value)
header.extend(b'ToolReader')
records=[bytes(header),text,image];pdb=bytearray(78+8*len(records)+2);pdb[:10]=b'ToolReader';pdb[60:68]=b'BOOKMOBI';struct.pack_into('>H',pdb,76,len(records));offset=len(pdb)
for i,record in enumerate(records):struct.pack_into('>I',pdb,78+i*8,offset);pdb[78+i*8+7]=i+1;offset+=len(record)
(root/'book.mobi').write_bytes(bytes(pdb)+b''.join(records))
