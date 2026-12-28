# Mete en recursos/carriles lo medido en la ortofoto PNOA (IGN): tramos en que la foto corrige o completa a OSM (marca 128) y cambios de carril (clase 99).
# Uso: foto.py correcciones.jsonl transiciones.jsonl recursos/carriles . Se puede repetir: antes quita lo que metió la vez anterior. Solo salen números: ni una imagen.
import json,sys,os,math,struct,collections,numpy as np
A,B,O=sys.argv[1:4];Z=2048;G=1/16
def tes(lon,lat): la=math.radians(lat);return (lon+180)/360*Z,(1-math.asinh(math.tan(la))/math.pi)/2*Z
def cachos(p):
    """trozos de la línea p (coordenadas de tesela) que tocan cada tesela con su margen"""
    a=np.minimum(p[:-1],p[1:]);b=np.maximum(p[:-1],p[1:]);cs={(x,y) for j in range(len(a)) for x in range(int(a[j,0]-G),int(b[j,0]+G)+1) for y in range(int(a[j,1]-G),int(b[j,1]+G)+1)}
    for x,y in cs:
        den=(b[:,0]>x-G)&(a[:,0]<x+1+G)&(b[:,1]>y-G)&(a[:,1]<y+1+G);j=0
        while j<len(den):
            if not den[j]: j+=1;continue
            k=j
            while k<len(den) and den[k] and k-j<250: k+=1
            yield (x,y),p[j:k+1];j=k
q16=lambda p,x,y:np.round(np.clip((p-(x,y)+G)/(1+2*G),0,1)*65535).astype('<u2').tobytes()
N=collections.defaultdict(list)
for l in open(A):
    c=json.loads(l);p=np.array([tes(*q) for q in c['traza']]);u=c['unico'];uno=not u and c['n']+c['nb']==1
    for (x,y),t in cachos(p): N[x,y].append((struct.pack('6B',c['clase'],u,c['n'],c['nb'],128|(1 if uno else 0)|(c['marcas']&48),len(t)),q16(t,x,y)))
nc=0
for l in open(B):
    c=json.loads(l);u=(c['lon'],c['lat']);sit='ini' in c;p=np.array([tes(*q) for q in (u,c['ini'] if sit else u,c['fin'] if sit else u)]);r=math.radians(c['rumbo']);f=(c['tipo']=='abre')|(c['lado']=='izquierda')<<1|(c['sentido']=='contra')<<2|(not sit)<<3;h=round(math.atan2(-math.cos(r),math.sin(r))/math.pi*128)%256;nc+=1
    for x in range(int(p[0,0]-G),int(p[0,0]+G)+1):
        for y in range(int(p[0,1]-G),int(p[0,1]+G)+1): N[x,y].append((struct.pack('6B',99,0,h,0,f,3),q16(p,x,y)))
def lee(f):
    b=open(f,'rb').read();n=struct.unpack_from('<I',b)[0];c=4+n*6;c+=c&1;R=[]
    for q in range(n): h=b[4+q*6:10+q*6];k=h[5]*4;R.append((h,b[c:c+k]));c+=k
    return R
antes=desp=0
for f in sorted(set(os.listdir(O))|{f'{x}_{y}.bin' for x,y in N}):
    if not f.endswith('.bin'): continue
    r=f'{O}/{f}';hay=os.path.exists(r);R=lee(r) if hay else [];L=[q for q in R if q[0][0]!=99 and not q[0][4]&128];M=N.get(tuple(map(int,f[:-4].split('_'))),[]);antes+=os.path.getsize(r) if hay else 0
    if len(L)!=len(R) or M:
        L+=M;b=struct.pack('<I',len(L))+b''.join(h for h,_ in L);b+=b'\0'*(len(b)&1)+b''.join(p for _,p in L);open(r,'wb').write(b)
    desp+=os.path.getsize(r) if os.path.exists(r) else 0
print(sum(1 for _ in open(A)),'tramos y',nc,'cambios en',len(N),'teselas;',round((desp-antes)/1000,1),'KB más')
