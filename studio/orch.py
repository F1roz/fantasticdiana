import re,os,numpy as np,soundfile as sf
from math import gcd
from functools import lru_cache
from scipy.signal import resample_poly,fftconvolve,butter,sosfilt
R='/home/claude/t/vsco/'; SR=44100
IDX={}
for d,_,fs in os.walk(R):
    if '.git' in d: continue
    for f in fs:
        if f.lower().endswith('.wav'): IDX[f.lower()]=os.path.join(d,f)
def parse(f):
    out=[];g={};gl={};cur=None;scope=None
    for ln in open(R+f+'.sfz',encoding='latin1'):
        ln=ln.split('//')[0].strip()
        if not ln: continue
        m=re.match(r'<(\w+)>(.*)',ln)
        if m:
            scope=m[1];ln=m[2].strip()
            if scope=='group': g={}
            if scope=='region': cur={**gl,**g};out.append(cur)
            if not ln: continue
        if ln.startswith('sample='): cur['sample']=ln[7:].strip().replace('\\','/').split('/')[-1]; continue
        for k,v in re.findall(r'(\w+)=(\S+)',ln):
            (gl if scope=='global' else g if scope=='group' else cur if cur is not None else {})[k]=v
    def key(v):
        if v.lstrip('-').isdigit(): return int(v)
        m=re.match(r'([a-gA-G])(#|b)?(-?\d)',v); return 'c d ef g a b'.index(m[1].lower())+(m[2]=='#')-(m[2]=='b')+12*(int(m[3])+1)
    for r in out:
        for k in('lokey','hikey','pitch_keycenter'): r[k]=key(r.get(k,r.get('key','60')))
        r['lovel']=int(r.get('lovel',0));r['hivel']=int(r.get('hivel',127));r['volume']=float(r.get('volume',0))
    return [r for r in out if r.get('sample','').lower() in IDX]
INS={}
PERC=('timp','tb_hit','glock','marimba','xylo','hit','sleigh','tamb','cymb','snare','clave','log','roll')
@lru_cache(None)
def calib(s,key,sus):
    x=load(s,0.,2.5).mean(1); e=np.convolve(abs(x),np.ones(256)/256,'same'); w=e[:int((1.6 if sus else .5)*SR)]
    if not len(w): return 0.,0.
    on=max(0.,np.argmax(w>(.4 if sus or 'spic' in s.lower() else .24)*w.max())/SR-(.0 if sus else .006)); c=0.
    if not any(p in s.lower() for p in PERC):
        T=440*2**((key-69)/12);y=x[int((on+.03)*SR):][:int(.35*SR)]
        if len(y)>4000:
            y=y-y.mean();n=len(y);F=np.fft.rfft(y*np.hanning(n),2*n);ac=np.fft.irfft(abs(F)**2)[:n];a,b=int(SR/T/1.06),int(SR/T*1.06)+2;k=a+int(np.argmax(ac[a:b]));p=ac[k-1:k+2]
            if a<k<b-1: c=1200*np.log2(SR/(k+.5*(p[0]-p[2])/(p[0]-2*p[1]+p[2]))/T)
            if abs(c)>70: c=0.
    return on,c
@lru_cache(4000)
def load(s,semi,maxlen):
    x,sr=sf.read(IDX[s.lower()],dtype='float32',always_2d=True)
    x=x[:int(sr*(maxlen*2**(semi/12)+.5))]
    if x.shape[1]==1:x=np.repeat(x,2,1)
    ratio=SR/sr/2**(semi/12)
    n=int(len(x)*ratio);p=np.arange(n)/ratio;i=p.astype(int);f=(p-i)[:,None].astype('float32')
    x=np.vstack([x[:1],x,x[-1:],x[-1:],x[-1:]]);i=np.minimum(i,len(x)-5)
    a,b,c,d=x[i],x[i+1],x[i+2],x[i+3]
    y=b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))
    return y.astype('float32')
CNT={}
def note(buf,ins,t,m,vel,dur=None,gain=1.,pan=0.,rel=.3,ring=5.,att=0):
    if ins not in INS: INS[ins]=parse(ins)
    rs=[r for r in INS[ins] if r['lokey']<=m<=r['hikey'] and r['lovel']<=vel<=r['hivel']]
    if not rs:
        rs=[r for r in INS[ins] if r['lokey']<=m<=r['hikey']]
        if not rs:
            k=min(INS[ins],key=lambda r:abs(r['pitch_keycenter']-m))['pitch_keycenter']; rs=[r for r in INS[ins] if r['pitch_keycenter']==k]
        d=min(abs((r['lovel']+r['hivel'])/2-vel) for r in rs); rs=[r for r in rs if abs((r['lovel']+r['hivel'])/2-vel)<=d]
    c=CNT[ins]=CNT.get(ins,0)+1; r=rs[c%len(rs)]
    L=(dur+rel) if dur else ring
    on,cents=calib(r['sample'],r['pitch_keycenter'],'Sus' in ins)
    x=load(r['sample'],m-r['pitch_keycenter']-cents/100,round(L+.1+on*1.3,1))[int(on*SR/2**((m-r['pitch_keycenter'])/12)):][:int(L*SR)]
    # normalise each sample so dynamics come from the score, not the library's trims
    pk=PK.setdefault((r['sample']),float(np.sqrt((x[:SR//2]**2).mean())*3.2+1e-5))
    e=np.ones(len(x),'float32'); k=int((rel if dur else .4)*SR); k=min(k,len(x)); e[-k:]*=np.cos(np.linspace(0,np.pi/2,k))**2
    att=max(att,.045 if 'Sus' in ins else .002)
    if att: a=min(int(att*SR),len(x)); e[:a]*=np.linspace(0,1,a)
    g=gain*(vel/127)**1.5/pk*.25
    pan+=0; l=np.cos((pan+1)*np.pi/4)*1.414;rr=np.sin((pan+1)*np.pi/4)*1.414
    i=int(max(0,t)*SR); y=x*e[:,None]*g*np.array([l,rr],'float32')
    n=min(len(y),len(buf)-i)
    if n>0: buf[i:i+n]+=y[:n]
PK={}
def hall(x,wet=.35,T=2.4,seed=1):
    rng=np.random.default_rng(seed);n=int(T*SR);t=np.arange(n)/SR
    ir=np.zeros((n,2))
    for (lo,hi,rt) in((120,500,T),(500,2200,T*.8),(2200,7000,T*.45)):
        s=butter(2,[lo,hi],'band',fs=SR,output='sos'); ir+=sosfilt(s,rng.standard_normal((n,2)),axis=0)*np.exp(-6.9*t/rt)[:,None]*{120:1,500:.8,2200:.5}[lo]
    ir[:int(.022*SR)]=0; ir*=np.minimum(1,(t-.022).clip(0)/.03)[:,None]
    for d,g in((.013,.5),(.019,.4),(.027,.35),(.038,.25)): ir[int(d*SR),0]+=g*6;ir[int((d+.004)*SR),1]+=g*6
    ir/=np.sqrt((ir**2).sum(0))
    w=np.stack([fftconvolve(x[:,c],ir[:,c])[:len(x)] for c in(0,1)],1)
    return x+wet*w
