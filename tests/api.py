"""Run from repository root with Python, Pillow, PHP CLI with GD/mbstring/exif."""
import os,io,time,shutil,json,tempfile,subprocess,base64
from pathlib import Path
from urllib.request import build_opener,ProxyHandler,Request
from urllib.parse import urlencode
from urllib.error import HTTPError
from PIL import Image
base='http://127.0.0.1:8091/api.php'
client=build_opener(ProxyHandler({}))
def call(action,status=200,headers=None,method='GET',**params):
 req=Request(base+'?'+urlencode(dict(action=action,**params)),headers=headers or {},method=method)
 try:r=client.open(req)
 except HTTPError as e:r=e
 body=r.read()
 assert r.status==status,(r.status,status,body[:180])
 if r.headers.get_content_type()=='application/json' and body:body=json.loads(body)
 return body,r.headers
def uid(name):return base64.urlsafe_b64encode(name.encode()).decode().strip('=')
with tempfile.TemporaryDirectory(dir='.') as tmp:
 d=Path(tmp)
 api=Path('backend/api.php').read_text().replace('https://api.example.com/api.php',base).replace('TTL = 60','TTL = 1')
 (d/'api.php').write_text(api)
 name='صور العراق 2026'
 folder=d/'albums'/name;folder.mkdir(parents=True)
 a=uid(name)
 src=folder/'cover.png'
 Image.new('RGBA',(820,400),(12,80,10,0)).save(src)
 for n in range(2000):
  f=folder/f'صورة {n:04} TEST.png';shutil.copyfile(src,f);os.utime(f,(1700000000+n,)*2)
 (folder/'bad.jpg').write_bytes(b'invalid')
 (folder/'.hidden.png').write_bytes(src.read_bytes())
 (folder/'link.png').symlink_to('cover.png')
 (folder/'invalid.bmp').write_bytes(src.read_bytes())
 proc=subprocess.Popen([os.environ.get('PHP_BIN','php'),'-S','127.0.0.1:8091','-t',tmp],stderr=subprocess.DEVNULL)
 try:
  time.sleep(.5)
  call('health')
  call('albums',403,headers={'Origin':'https://other.example'})
  origin='https://gallery.example.com'
  assert call('albums',204,method='OPTIONS',headers={'Origin':origin})[1]['Access-Control-Allow-Origin']==origin
  call('albums',405,method='POST')
  row=call('albums')[0]['data'][0]
  assert row['id']==a and row['imageCount']==2001 and row['cover']['name']=='cover.png'
  assert call('album',id=a)[0]['data']['name']==name
  assert call('images',album=a,sort='time',order='asc',page=2,limit=48)[0]['data'][0]['name'].startswith('صورة 0048')
  found=call('images',album=a,search='1999 test')[0]
  assert found['meta']['total']==1
  assert call('image-info',album=a,id=uid('صورة 0000 TEST.png'))[0]['meta']['index']==2000
  print('2001 photos, UTF-8, pagination, filtered search, chronological sort, deep link, CORS passed')
  kw=dict(album=a,id=uid('cover.png'))
  body,h=call('thumb',**kw)
  im=Image.open(io.BytesIO(body))
  assert im.width==520 and im.convert('RGBA').getpixel((0,0))[3]==0
  assert Image.open(io.BytesIO(call('thumb',**kw,w=1280)[0])).width==820
  call('thumb',304,headers={'If-None-Match':h['ETag']},**kw)
  call('thumb',400,**kw,w=999)
  call('image',method='HEAD',**kw)
  call('image',415,album=a,id=uid('bad.jpg'))
  call('image',415,album=a,id=uid('invalid.bmp'))
  call('image',404,album=a,id=uid('link.png'))
  call('image',404,album=a,id=uid('missing.png'))
  call('album',400,id=uid('../'))
  assert call('download',**kw)[0]==src.read_bytes()
  Image.new('RGB',(200,100)).save(src)
  assert call('thumb',**kw)[1]['ETag']!=h['ETag']
  ex=Image.Exif();ex[274]=6
  Image.new('RGB',(128,256)).save(folder/'rotate.jpg',exif=ex)
  assert Image.open(io.BytesIO(call('thumb',album=a,id=uid('rotate.jpg'))[0])).size==(256,128)
  src.unlink();time.sleep(1.15)
  assert call('album',id=a)[0]['data']['cover']['name']=='rotate.jpg'
  print('GD, transparency, no upscale, EXIF, 304, HEAD, corruption, unsupported format, deletion, download and invalidation passed')
 finally:proc.terminate();proc.wait()
