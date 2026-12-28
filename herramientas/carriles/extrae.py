# Carriles reales de toda España desde el extracto de OSM (ODbL). Dos vueltas: 1) vías con su reparto; 2) posición de sus nodos.
# Salida: vias.npz con, por vía: clase, sentido, n (a favor), nb (en contra), marcas, y sus puntos lon/lat
import osmium,sys,time,re,numpy as np
from array import array
F=sys.argv[1];O=sys.argv[2];t0=time.time()
CL={'motorway':9,'trunk':8,'primary':7,'secondary':6,'tertiary':5,'unclassified':4,'residential':4,'living_street':4,'motorway_link':19,'trunk_link':18,'primary_link':17,'secondary_link':16,'tertiary_link':15}
ent=lambda s:int(m[0]) if s and (m:=re.match(r'\d+',s)) else 0
ids=array('q');off=array('q',[0]);meta=array('h');tot=con=0
for w in osmium.FileProcessor(F,osmium.osm.WAY).with_filter(osmium.filter.KeyFilter('highway')):
    t=w.tags;h=t.get('highway')
    if h not in CL: continue
    tot+=1
    L=ent(t.get('lanes'));f=ent(t.get('lanes:forward'));b=ent(t.get('lanes:backward'));m=ent(t.get('lanes:both_ways'))
    if not(L or f or b): continue
    ow=t.get('oneway');uni=ow in('yes','1','true','-1') or t.get('junction') in('roundabout','circular') or (h in('motorway','motorway_link') and ow!='no')
    if uni: n,nb=(L or f or b),0
    else:
        if f and b: n,nb=f,b
        elif L:
            if f: n,nb=f,max(0,L-f-m)
            elif b: n,nb=max(0,L-b-m),b
            else: n=(L-m+1)//2;nb=(L-m)//2 if L>1 else 0
        else: n=f or b;nb=n
    if L==1 and not uni: n,nb=1,0  # un solo carril para los dos sentidos: se marca aparte
    if n+nb<1 or n+nb>12: continue
    con+=1; tl=1 if (t.get('turn:lanes') or t.get('turn:lanes:forward') or t.get('turn:lanes:backward')) else 0
    impar=1 if not uni and not(f or b) and L%2 and L>1 else 0
    meta.extend((CL[h],2 if ow=='-1' else 1 if uni else 0,n,nb,(1 if L==1 and not uni else 0)|tl<<1|impar<<2|(1<<3 if m else 0)|(1<<4 if t.get('bridge') else 0)|(1<<5 if t.get('tunnel') else 0),ent(t.get('width'))))
    ids.extend(x.ref for x in w.nodes);off.append(len(ids))
ids=np.frombuffer(ids,np.int64);print('vías',tot,'con carriles',con,'nodos',len(ids),round(time.time()-t0),'s',flush=True)
U=np.unique(ids);X=np.full((len(U),2),np.nan)
for n in osmium.FileProcessor(F,osmium.osm.NODE).with_filter(osmium.filter.IdFilter(U.tolist())):
    k=np.searchsorted(U,n.id);X[k]=n.location.lon,n.location.lat
P=X[np.searchsorted(U,ids)]
np.savez(O,P=P,off=np.frombuffer(off,np.int64),meta=np.frombuffer(meta,np.int16).reshape(-1,6));print('listo',round(time.time()-t0),'s; sin posición',int(np.isnan(P[:,0]).sum()))
