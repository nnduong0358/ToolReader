"""Generate small synthetic golden fixtures. Large performance samples generated on demand."""
from pathlib import Path
import zipfile, hashlib, json, subprocess, argparse, base64, os

ROOT = Path(os.environ.get('TOOLREADER_FIXTURE_DIR', Path(__file__).parent / 'generated'))
ROOT.mkdir(parents=True, exist_ok=True)
TEXT = 'Chương 1\nDiệp Phàm đọc truyện tiếng Việt.\n第2章\n你好，世界。'
PNG = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2nsAAAAASUVORK5CYII=')
REL = 'http://schemas.openxmlformats.org/package/2006/relationships'
W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'

def archive(name, entries):
    with zipfile.ZipFile(ROOT / name, 'w', zipfile.ZIP_DEFLATED) as z:
        for k, v in entries.items(): z.writestr(k, v)

def docx(name, label):
    archive(name, {'[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>', '_rels/.rels': f'<Relationships xmlns="{REL}"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>', 'word/_rels/document.xml.rels': f'<Relationships xmlns="{REL}"><Relationship Id="rImg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/picture.png"/></Relationships>', 'word/document.xml': f'<w:document xmlns:w="{W}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body><w:p><w:r><w:t>Chương 1</w:t></w:r></w:p><w:p><w:r><w:t>{label} trước ảnh.</w:t></w:r><w:r><w:drawing><wp:inline><wp:extent cx="914400" cy="914400"/><wp:docPr id="1" name="Ảnh"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="picture.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rImg"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="914400" cy="914400"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r><w:r><w:t> Sau ảnh.</w:t></w:r></w:p></w:body></w:document>', 'word/media/picture.png': PNG})

for name, codec in [('utf8','utf-8'),('utf8bom','utf-8-sig'),('utf16le','utf-16-le'),('utf16be','utf-16-be'),('gb18030','gb18030')]:
    (ROOT/f'{name}.txt').write_bytes(TEXT.encode(codec))
(ROOT/'cp1258.txt').write_bytes('Tiếng Việt Đọc truyện'.encode('cp1258',errors='replace'))
(ROOT/'viqr.txt').write_text("Tie^'ng Vie^.t DDie^.p Pha`m",encoding='ascii')
(ROOT/'big5.txt').write_bytes('你好，世界。'.encode('big5'))
(ROOT/'text.md').write_text('# Chương 1\nTrước ảnh ![Minh họa](picture.png) sau ảnh.',encoding='utf8')
(ROOT/'text.html').write_text('<h1>Chương 1</h1><p>Trước ảnh <img src="picture.png" alt="Minh họa"> sau ảnh.</p>',encoding='utf8')
(ROOT/'picture.png').write_bytes(PNG)
for i in range(1,3): docx(f'word{i}.docx',f'Diệp Phàm {i}')
epub_entries={'mimetype':'application/epub+zip','META-INF/container.xml':'<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>','book.opf':'<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">toolreader-synthetic</dc:identifier><dc:title>Truyện mẫu</dc:title><dc:language>vi</dc:language></metadata><manifest><item id="c" href="chapter.xhtml" media-type="application/xhtml+xml"/><item id="p" href="picture.png" media-type="image/png"/></manifest><spine><itemref idref="c"/></spine></package>','chapter.xhtml':'<html xmlns="http://www.w3.org/1999/xhtml"><body><h1>Chương 1</h1><p>Trước ảnh <img src="picture.png" alt="Minh họa"/> sau ảnh.</p></body></html>','picture.png':PNG}
archive('book.epub', epub_entries)
nav_entries=dict(epub_entries)
nav_entries['book.opf']=nav_entries['book.opf'].replace('</manifest>','<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/></manifest>')
nav_entries['chapter.xhtml']='<html xmlns="http://www.w3.org/1999/xhtml"><body><h1 id="first">Bình minh</h1><p>Diệp Phàm trước ảnh <img src="picture.png"/> sau ảnh.</p><h2 id="second">Nội dung thứ hai</h2><p>Câu chuyện tiếp diễn.</p></body></html>'
nav_entries['nav.xhtml']='<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="toc"><ol><li><a href="chapter.xhtml#first">Khởi đầu</a><ol><li><a href="chapter.xhtml#second">Hành trình</a></li></ol></li></ol></nav></body></html>'
archive('book-nav.epub',nav_entries)
(ROOT/'broken.docx').write_bytes(b'PK\x03\x04broken')
(ROOT/'book.fb2').write_text(f'<?xml version="1.0"?><FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0" xmlns:l="http://www.w3.org/1999/xlink"><body><section><title><p>Chương 1</p></title><p>Diệp Phàm.<image l:href="#p"/> Sau ảnh.</p></section></body><binary id="p" content-type="image/png">{base64.b64encode(PNG).decode()}</binary></FictionBook>',encoding='utf8')
try:
    from reportlab.pdfgen import canvas
    for file, count in [('mixed.pdf',2),('pages.pdf',5)]:
        c=canvas.Canvas(str(ROOT/file))
        for i in range(count): c.drawString(72,720,f'Chapter {i+1}: Before image'); c.drawImage(str(ROOT/'picture.png'),72,600,40,40,mask='auto'); c.drawString(72,580,'After image'); c.showPage()
        c.save()
except ImportError: pass
parser=argparse.ArgumentParser(); parser.add_argument('--large',action='store_true'); parser.add_argument('--word',action='store_true'); args=parser.parse_args()
if args.word:
    for name, filt in [('doc:MS Word 97','97'),('doc:MS Word 95','95'),('rtf','rtf'),('odt','odt')]:
        target=ROOT/f'converted-{filt}'; target.mkdir(exist_ok=True)
        command=['libreoffice','-env:UserInstallation=file:///tmp/toolreader-fixture-lo','--headless','--convert-to',name,'--outdir',str(target),str(ROOT/'word1.docx'),str(ROOT/'word2.docx')]
        subprocess.run(command,check=False,timeout=90)
if args.large:
    line='Diệp Phàm bước vào thư viện. Một câu chuyện bằng tiếng Việt.\n'.encode()
    with (ROOT/'large.txt').open('wb') as f:
        remaining = 50*1024*1024
        while remaining:
            chunk = line if remaining >= len(line) else b' ' * remaining; f.write(chunk); remaining -= len(chunk)
    # Rich fixtures are constructed on demand to avoid checking in hundreds of MiB.
    import random, io
    from PIL import Image
    from reportlab.pdfgen import canvas
    rng = random.Random(20261222)
    images = []
    for n in range(100):
        raw=rng.randbytes(590*590*3); buf=io.BytesIO(); Image.frombytes('RGB',(590,590),raw).save(buf,format='PNG'); images.append(buf.getvalue())
    with zipfile.ZipFile(ROOT/'word1.docx') as z: base={name:z.read(name) for name in z.namelist()}
    wordxml=base['word/document.xml'].decode(); sample=wordxml.split('<w:body>')[1].split('</w:body>')[0]; paras=[]; rels=[]
    for n,pic in enumerate(images):
        text='Diệp Phàm bước vào thư viện. '*200
        paras.append(sample.replace('rImg',f'rImg{n}').replace('Diệp Phàm 1 trước ảnh.',text).replace('id="1"',f'id="{n+1}"',1)); rels.append(f'<Relationship Id="rImg{n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/picture{n}.png"/>'); base[f'word/media/picture{n}.png']=pic
    base['word/document.xml']=wordxml.replace(sample,''.join(paras)); base['word/_rels/document.xml.rels']=f'<Relationships xmlns="{REL}">'+''.join(rels)+'</Relationships>'; archive('large.docx',base)
    ep=dict(epub_entries); ep['book.opf']=ep['book.opf'].replace('</manifest>',''.join(f'<item id="i{n}" href="picture{n}.png" media-type="image/png"/>' for n in range(100))+'</manifest>')
    ep['chapter.xhtml']='<html xmlns="http://www.w3.org/1999/xhtml"><body>'+''.join(f'<h1>Chương {n}</h1><p>'+('Diệp Phàm bước vào thư viện. '*200)+f'<img src="picture{n}.png"/></p>' for n in range(100))+'</body></html>'
    for n,pic in enumerate(images): ep[f'picture{n}.png']=pic
    archive('large.epub',ep)
    from reportlab.lib.utils import ImageReader
    c=canvas.Canvas(str(ROOT/'large.pdf'))
    for n in range(200):
        c.drawString(72,720,f'Chapter {n+1}'); c.drawImage(ImageReader(io.BytesIO(images[n%100])),72,360,330,330); c.drawString(72,320,'After image'); c.showPage()
    c.save()
    if args.word:
        target=ROOT/'legacy'; target.mkdir(exist_ok=True)
        subprocess.run(['libreoffice','-env:UserInstallation=file:///tmp/toolreader-fixture-lo','--headless','--convert-to','doc:MS Word 97','--outdir',str(target),str(ROOT/'large.docx')],check=False,timeout=180)
manifest={str(p.relative_to(ROOT)):{'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'size':p.stat().st_size,'provenance':'synthetic'} for p in ROOT.rglob('*') if p.is_file() and p.name!='manifest.json'}
(ROOT/'manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False))
