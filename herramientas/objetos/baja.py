# Descarga de Poly Haven (CC0) los modelos de tabla.py en glTF a 1K, con sus máscaras de opacidad y su variante seca. python3 baja.py CARPETA
import json, sys, os, subprocess, concurrent.futures as cf
from tabla import PAQUETES
D = sys.argv[1]
def cu(u,o): 
    r=subprocess.run(['curl','-sfL','--retry','3','-A','Mozilla/5.0','-o',o,u]); return r.returncode
def uno(i):
    d=f'{D}/{i}'; os.makedirs(d,exist_ok=True)
    if os.path.exists(d+'/ok'): return i,'ya'
    if cu(f'https://api.polyhaven.com/files/{i}',d+'/f.json'): return i,'no'
    f=json.load(open(d+'/f.json')); g=f.get('gltf')
    if not g: return i,'sin gltf'
    r='1k' if '1k' in g else sorted(g)[0]; g=g[r]['gltf']; tot=g['size']
    cu(g['url'],f'{d}/{i}.gltf')
    for p,q in g['include'].items():
        o=f'{d}/{p}'; assert '..' not in p; os.makedirs(os.path.dirname(o),exist_ok=True); tot+=q['size']
        if cu(q['url'],o): return i,'falla '+p
    for k,r,t in (('Alpha','alfa.png','png'),('dry_diff','seca.jpg','jpg'),('wire_alpha','alfa_w.png','png'),('leaves_alpha','alfa_h.png','png')):
        if k in f: cu(f[k]['1k'][t]['url'],f'{d}/{r}')
    open(d+'/ok','w').write(''); return i,f'{tot/1e6:.1f} MB'
L=sorted({m.split('@')[0] for q in PAQUETES.values() for m in q['modelos']})
with cf.ThreadPoolExecutor(6) as e:
    for r in e.map(uno,L): print(*r,flush=True)
