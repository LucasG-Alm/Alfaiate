"""Abre frente, costas e mangas dos 14 modelos no plano e endireita pelo centro da camisa.

uso: python planifica.py <pasta com v{k}.bin e i{k}.bin> [k ...]
Entrada marcada à mão em moldes.json: base da gola (x, y), altura da nuca, linha de cada
cava (ombro, axila) e o centro na barra, lido na braguilha e na costura de trás da calça.
No tecido, o meio da frente e o meio das costas são retas: gola-barra e nuca-barra. Saída em local/p{k}.bin, na unidade da malha (altura = 1).
Requer numpy, scipy e Pillow.
"""
import json, sys, numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import splu
from scipy.sparse.csgraph import connected_components
ESCALA = 40000  # int16 por unidade
MOLDES = json.load(open('moldes.json', encoding='utf-8'))

def reta(pts, y):
    (x0,y0),(x1,y1) = pts
    return x0 + (np.clip(y,.12,.38)-y0)*(x1-x0)/(y1-y0)

def abre(P, F, vista):
    """ARAP: planifica preservando comprimentos. Parte da projeção."""
    X = np.c_[P[:,0]*vista, P[:,1]]
    a,b,c = (P[F[:,i]] for i in range(3))
    e1 = b-a; L = np.linalg.norm(e1,axis=1); ux = e1/L[:,None]
    nrm = np.cross(e1,c-a); A = np.linalg.norm(nrm,axis=1)
    x2 = ((c-a)*ux).sum(1); y2 = A/L
    loc = np.stack([np.zeros((len(F),2)), np.c_[L,0*L], np.c_[x2,y2]],1)
    I,J,Wt,D = [],[],[],[]
    for i,j,k in ((0,1,2),(1,2,0),(2,0,1)):
        u=loc[:,i]-loc[:,k]; v=loc[:,j]-loc[:,k]
        w=np.clip((u*v).sum(1)/A/2,.02,5)
        I.append(F[:,i]);J.append(F[:,j]);Wt.append(w);D.append(loc[:,i]-loc[:,j])
    n=len(P); i=np.concatenate(I);j=np.concatenate(J);w=np.concatenate(Wt);d=np.concatenate(D)
    t=np.tile(np.arange(len(F)),3)
    M=coo_matrix((w,(i,j)),(n,n)); M=(M+M.T).tocsr()
    Lp=diags(np.asarray(M.sum(1)).ravel())-M
    anc=1e-7*np.ones(n)
    lu=splu((Lp+diags(anc)).tocsc())
    for it in range(60):
        q=X[i]-X[j]
        cc=np.bincount(t,w*(d*q).sum(1)); ss=np.bincount(t,w*(d[:,0]*q[:,1]-d[:,1]*q[:,0]))
        m=np.hypot(cc,ss)+1e-30; cc/=m; ss/=m
        r=np.c_[cc[t]*d[:,0]-ss[t]*d[:,1], ss[t]*d[:,0]+cc[t]*d[:,1]]*w[:,None]
        B=np.c_[[np.bincount(i,r[:,z],n)-np.bincount(j,r[:,z],n) for z in (0,1)]].T
        N=lu.solve(B+anc[:,None]*X); mv=abs(N-X).max(); X=N
        if mv<1e-5: break
    est=np.linalg.norm(X[i]-X[j],axis=1)/np.linalg.norm(d,axis=1)
    return X, est


def fatia(P, sel, y0):
    """Centro e giro do tronco numa altura, pela elipse da seção."""
    q = P[sel & (abs(P[:,1]-y0)<.006)][:,[0,2]]
    c = (q.max(0)+q.min(0))/2
    for _ in range(3):
        a = np.arctan2(*(q-c).T); b = ((a+np.pi)/(2*np.pi)*72).astype(int)%72
        r = np.array([q[b==i].mean(0) for i in range(72) if (b==i).any()])
        c = (r.max(0)+r.min(0))/2
    return c, np.ptp(r[:,1])/2

def modelo(arg):
    S, k = arg; c = MOLDES[str(k)]
    raw=np.fromfile(f'{S}/v{k}.bin',np.uint8).reshape(-1,16)
    p16=raw[:,:6].copy().view('<i2'); uv=raw[:,10:14].copy().view('<u2')/65535
    F=np.fromfile(f'{S}/i{k}.bin','<u4').reshape(-1,3).astype(int)
    U,inv=np.unique(p16,axis=0,return_inverse=True); inv=inv.ravel(); P=U/32000.; F=inv[F]
    m=np.asarray(Image.open(f'local/shirt{k}.png').convert('L'))/255; h,w=m.shape
    g0=m[np.clip((uv[:,1]*h).astype(int),0,h-1),np.clip((uv[:,0]*w).astype(int),0,w-1)]
    g=np.zeros(len(P)); np.maximum.at(g,inv,g0)
    x,y,z=P.T; gx,gy=c['gola']; ayD,ayE=c['D'][1][1]-.008,c['E'][1][1]-.008
    xs=np.sort(y[(g>.45)&(abs(x-gx)<.05)&(y>-.05)]); barra=xs[int(len(xs)*.004)]
    roupa=(g>.3)&(y>barra-.012)&(y<.39)
    xD,xE=reta(c['D'],y),reta(c['E'],y)
    mD=(x<xD)&(y>ayD); mE=(x>xE)&(y>ayE)
    # abaixo da axila, a camisa vai até onde a máscara vai
    tronco=~mD&~mE
    G=.012
    perto=((x>xD-G)|(y<ayD+G))&((x<xE+G)|(y<ayE+G))
    firme=(g>.45)&tronco&(y>barra)
    yb=barra+.025; yp=min(c['D'][1][1],c['E'][1][1])-.012
    cb,db=fatia(P,firme,yb); cp,_=fatia(P,firme,yp)
    # giro na barra pelas marcas da calça; na gola a abertura é simétrica, giro zero
    fx,bx=c['barraF'],c['barraC']
    tb=np.arctan((fx-bx)/(2*db)) if bx is not None else np.arctan((fx-cb[0])/db)
    # ombro: a cumeeira dá a profundidade
    om=(g>.45)&(y>gy-.02)&(((x>gx-.095)&(x<gx-.055))|((x>gx+.055)&(x<gx+.095)))
    alto=om&(y>np.where(x<gx,np.percentile(y[om&(x<gx)],96),np.percentile(y[om&(x>gx)],96)))
    zo=np.mean([z[alto&(x<gx)].mean(),z[alto&(x>gx)].mean()])
    ys=[yb,yp,gy]; T=np.interp(y,[yb,gy],[tb,0]); CZ=np.interp(y,ys,[cb[1],cp[1],zo]); CX=np.interp(y,ys,[cb[0],cp[0],gx])
    prof=(x-CX)*np.sin(T)+(z-CZ)*np.cos(T); lat=(x-CX)*np.cos(T)-(z-CZ)*np.sin(T)
    A=np.zeros((len(P),8)); Wg=np.zeros((len(P),4)); info=[]
    for n,vista in enumerate((1,-1)):
        reg=roupa&perto&(prof*vista>-G)
        if vista<0: reg|=(prof<G)&perto&(y>gy-.02)&(y<c['nuca'])&(abs(lat)<.07)  # nuca sob o cabelo
        f=F[reg[F].all(1)]
        ar=np.linalg.norm(np.cross(P[f[:,1]]-P[f[:,0]],P[f[:,2]]-P[f[:,0]]),axis=1); f=f[ar>1e-11]
        lab=connected_components(coo_matrix((np.ones(len(f)*2),(np.r_[f[:,0],f[:,1]],np.r_[f[:,1],f[:,2]])),(len(P),)*2),directed=False)[1]
        f=f[lab[f[:,0]]==np.bincount(lab[f[:,0]]).argmax()]
        ids,fi=np.unique(f,return_inverse=True); fi=fi.reshape(-1,3)
        X,est=abre(P[ids],fi,vista)
        q=P[ids]; s=(abs(lat[ids])<.05)&(abs(q[:,1]-yp)<.05)
        a,b=X[s]-X[s].mean(0),np.c_[q[s,0]*vista,q[s,1]]; b=b-b.mean(0)
        th=np.arctan2((a[:,0]*b[:,1]-a[:,1]*b[:,0]).sum(),(a*b).sum()); X=X@np.array([[np.cos(th),np.sin(th)],[-np.sin(th),np.cos(th)]])
        # centros na superfície: gola (marcada) ou nuca, peito e barra
        def ponto(sel,alvo):
            o=np.where(sel[ids])[0]; o=o[np.argsort(alvo[ids][o])[:12]]; return X[o].mean(0)
        fr=prof*vista>0
        topo=ponto(fr,np.hypot(x-gx,y-gy)) if vista>0 else ponto(fr,np.hypot(x-c.get('nucaX',gx),y-c['nuca']))
        marca=fx if vista>0 else bx
        bar=ponto(fr,np.hypot(lat if marca is None else x-marca,y-yb))
        d=topo-bar; th=np.arctan2(d[0],d[1]); R=np.array([[np.cos(th),np.sin(th)],[-np.sin(th),np.cos(th)]])
        X=(X-topo)@R; ba=(bar-topo)@R
        A[ids,2*n]=X[:,0]; A[ids,2*n+1]=-X[:,1]
        Wg[ids,n]=(tronco&fr)[ids]&(roupa[ids]|(vista<0))
        def lados(y0):
            u=X[(abs(P[ids,1]-y0)<.004)&(Wg[ids,n]>0),0]; return u.min(),u.max()
        l1,l2=lados(yp),lados(yb)
        info.append(dict(giro=round(float(np.degrees(th)),1),peito=[round(float(v),4) for v in l1],barra=[round(float(v),4) for v in l2],comp=round(float(-ba[1]+yb-barra),3),estica=[round(float(v),2) for v in np.percentile(est,[5,95])]))
    for n,(mg,s) in enumerate(((mD,-1),(mE,1))):
        q=P[mg&(g>.45)]
        # eixo da manga: das seções transversais ao longo da direção ombro-barra
        ax=np.array([s*.35,-1,0]);ax/=np.linalg.norm(ax)
        for _ in range(4):
            t=q@ax; lo,hi=np.percentile(t,[30,92]); L=[q[(t>a)&(t<a+(hi-lo)/3)] for a in np.linspace(lo,hi,4)[:3]]
            C=[(v.max(0)+v.min(0))/2 for v in L]; d=C[2]-C[0]; d=d/np.linalg.norm(d); ax=ax*.5+d*.5
            ang=np.arctan2(ax[0]*s,-ax[1]); ax=np.array([s*np.sin(np.clip(ang,.1,.7)),-np.cos(np.clip(ang,.1,.7)),np.clip(ax[2],-.35,.35)]); ax/=np.linalg.norm(ax)
        C=C[1]; ty=0
        fora=np.array([s*np.cos(ty),0,-s*np.sin(ty)]); fora-=ax*(fora@ax); fora/=np.linalg.norm(fora); fre=np.cross(ax,fora); fre*=np.sign(fre[2])
        d=P-C; a1,a2=d@fora,d@fre; ang=np.arctan2(a2,a1); mm=mg&roupa
        r=np.median(np.hypot(a1,a2)[mm&(abs(ang)<1.5)]); tt=d@ax; fim=np.percentile(tt[mm&(abs(ang)<.5)],98)
        A[:,4+2*n]=-s*ang*r; A[:,5+2*n]=tt-fim; Wg[:,2+n]=mm&(abs(ang)<2.6)
        info.append(dict(volta=round(float(2*np.pi*r),3),comp=round(float(-(tt-fim)[mm&(abs(ang)<.5)].min()),3)))
    A=np.clip(A,-.8,.8)
    np.concatenate([(A[inv]*ESCALA).round().astype('<i2').view(np.uint8).reshape(-1,16),(Wg[inv]*255).astype(np.uint8)],1).tofile(f'local/p{k}.bin')
    return k,dict(barra=round(float(barra),3),giros=[round(float(np.degrees(v)),1) for v in (tb,)],info=info)

if __name__=='__main__':
    ks=[int(v) for v in sys.argv[2:]] or range(14)
    with ProcessPoolExecutor(4) as ex: res=dict(ex.map(modelo,[(sys.argv[1],k) for k in ks]))
    json.dump(res,open('local/medidas.json','w'))
    ti=json.load(open('meia-volta.json')); wd=[48,51,54,57]; rk=sorted(range(14),key=lambda i:ti[i])
    for k,v in res.items():
        cm=wd[int(rk.index(k)/13*3+.5)]/ti[k]; f,c,d,e=v['info']; J=lambda l:'/'.join(f'{abs(a)*cm:4.1f}' for a in l)
        print(f"{k:2} giro {v['giros'][0]:5} | F peito {J(f['peito'])} barra {J(f['barra'])} comp {f['comp']*cm:4.1f} est {f['estica']} | C peito {J(c['peito'])} barra {J(c['barra'])} comp {c['comp']*cm:4.1f} est {c['estica']} | mangas {d['volta']*cm:.0f}x{d['comp']*cm:.0f} {e['volta']*cm:.0f}x{e['comp']*cm:.0f}")
