# vias.npz -> un archivo por tesela z11: u32 nº de vías; por vía 6 bytes (clase, sentido, n, nb, marcas, nº de puntos) y luego todos los puntos en u16 (0..65535 = tesela con 1/16 de margen a cada lado)
import numpy as np,sys,os,math,struct,collections
D=np.load(sys.argv[1]);O=sys.argv[2];os.makedirs(O,exist_ok=True);P,off,M=D['P'],D['off'],D['meta'];Z=11;N=2**Z;G=1/16
X=(P[:,0]+180)/360*N; la=np.radians(P[:,1]); Y=(1-np.arcsinh(np.tan(la))/np.pi)/2*N
def rdp(p,e):
    k=np.zeros(len(p),bool);k[0]=k[-1]=True;s=[(0,len(p)-1)]
    while s:
        a,b=s.pop()
        if b-a<2: continue
        d=p[b]-p[a];l=math.hypot(*d);q=p[a+1:b]-p[a]
        h=np.abs(q[:,0]*d[1]-q[:,1]*d[0])/l if l>1e-12 else np.hypot(q[:,0],q[:,1])
        i=int(h.argmax())
        if h[i]>e: k[a+1+i]=True;s+=[(a,a+1+i),(a+1+i,b)]
    return p[k]
T=collections.defaultdict(list);m1=1/19568/.76
for i in range(len(M)):
    p=np.stack([X[off[i]:off[i+1]],Y[off[i]:off[i+1]]],1);p=p[~np.isnan(p[:,0])]
    if len(p)<2: continue
    p=rdp(p,.8*m1);c,ow,n,nb,f,w=M[i]
    if ow==2: p=p[::-1]
    a=np.minimum(p[:-1],p[1:]);b=np.maximum(p[:-1],p[1:]);cs=set()
    for j in range(len(a)):
        for x in range(int(a[j,0]-G),int(b[j,0]+G)+1):
            for y in range(int(a[j,1]-G),int(b[j,1]+G)+1): cs.add((x,y))
    for x,y in cs:
        den=(b[:,0]>x-G)&(a[:,0]<x+1+G)&(b[:,1]>y-G)&(a[:,1]<y+1+G);j=0
        while j<len(den):
            if not den[j]: j+=1;continue
            k=j
            while k<len(den) and den[k] and k-j<250: k+=1
            q=np.clip((p[j:k+1]-(x,y)+G)/(1+2*G),0,1);T[x,y].append((c,min(ow,1),n,nb,f&255,np.round(q*65535).astype('<u2')));j=k
tot=0
for (x,y),L in T.items():
    b=struct.pack('<I',len(L))+b''.join(struct.pack('6B',c,o,n,nb,f,len(q)) for c,o,n,nb,f,q in L)
    if len(b)%2: b+=b'\0'
    b+=b''.join(q.tobytes() for *_,q in L);open(f'{O}/{x}_{y}.bin','wb').write(b);tot+=len(b)
print(len(M),'vías',len(T),'teselas',tot/1e6,'MB; mayor',max(os.path.getsize(f'{O}/{f}') for f in os.listdir(O))/1e3,'KB')
