"""Run from the project root after downloading test-only images listed in previews/sources.txt. Use an empty demo directory."""
from pathlib import Path
import shutil,os,time
p=sorted(Path('pics').glob('*'))
assert len(p)==16 and not Path("demo").exists()
shutil.copytree('backend','demo',dirs_exist_ok=True)
a=Path('demo/api.php')
a.write_text(a.read_text().replace('https://api.example.com','http://127.0.0.1:8080').replace('DEVELOPMENT = false','DEVELOPMENT = true'))
for i,(name,x) in enumerate(zip(['سكون القمم','على حافة الموج','دروب الصحراء','بين الغيوم','هندسة الضوء','غابات الشمال','ما بعد الغروب','بحيرات الألب','الطريق البعيد','وهج الفجر','ضوء النجوم','ظلال الوادي'],[9,14,13,3,8,7,15,5,10,4,0,11])):
 d=Path('demo/albums')/name
 d.mkdir(exist_ok=True)
 for j,k in enumerate([x]+[v for v in range(16) if v!=x]):
  f=d/f'صورة {j:02} - Frame.jpg'
  shutil.copyfile(p[k],f)
  t=time.time()-86400*(i*7+j)
  os.utime(f,(t,t))
 t=time.time()-86400*(i*7+1)
 os.utime(d,(t,t))
