import sys;sys.path.insert(0,'/home/claude/t')
from orch import *
import subprocess
rng=np.random.default_rng(24)
G4,A4,Bb4,C5,D5,Eb5,F5,G5=67,69,70,72,74,75,77,79
mot=[(Bb4,2),(A4,1),(Bb4,1),(G4,2)]; upp=[(D5,2),(C5,1),(D5,1),(Bb4,2)]
th=[[(G5,2),(G5,1),(G5,1),(F5,1),(Eb5,1)],[(D5,2),(D5,1),(D5,1),(C5,1),(Bb4,1)],[(C5,2),(C5,1),(C5,1),(D5,1),(C5,1)],mot]
climb=[[(D5,1),(76,1),(78,1),(G5,1),(81,1),(82,1)],[(84,1),(82,1),(81,1),(G5,1),(78,1),(76,1)]]
# chords: bass + triad voicing around middle C
Gm=(43,[55,62,67,70]);F=(41,[57,60,65,69]);Eb=(39,[55,58,63,67]);D=(38,[54,57,62,66]);Cm=(36,[55,60,63,67]);Bf=(46,[58,62,65,70]);GM=(43,[55,59,62,67])
desc=[Gm,F,Eb,D]; tch=[Eb,Bf,Cm,Gm]
form=[('A',mot,desc[i%4]) for i in range(8)]+[('B',upp,desc[i%4]) for i in range(8)]+[('C',th[i%4],tch[i%4]) for i in range(8)]+[('D',climb[i%2],D) for i in range(4)]+[('C',th[i%4],tch[i%4]) for i in range(4)]+[('E',mot,desc[i%4]) for i in range(8)]
B=1.16;E8=B/6
hum=lambda s=.006:float(rng.normal(0,s))
def mel(b,ins,bar,t0,v,oct=0,e=E8,**k):
    t=t0
    for i,(m,d) in enumerate(bar):
        kk=dict(k)
        if 'sus' in kk: kk.pop('sus'); kk['dur']=d*e*1.02
        note(b,ins,t+hum(),m+oct,int(np.clip(v*(1 if i==0 else .86)+rng.normal(0,3),1,127)),**kk); t+=d*e
N=len(form);LEN=N*B
def fresh(sec): return np.zeros((int(sec*SR),2),'float32')
def stem(fn):
    b=fresh(LEN+7)
    for i,(s,m,c) in enumerate(form): fn(b,i,s,m,c,i*B)
    return b
def snow(b,i,s,m,c,t):
    if s in'ABE': mel(b,'Harp',m,t,86,gain=1.5,pan=-.25)
    if s=='B': mel(b,'Harp',mot,t,55,gain=.6,pan=-.1,oct=-12)
    if s in 'AE' and i%4>1 or s=='B': mel(b,'Glockenspiel',m,t,60,oct=12,gain=.33,pan=.35,ring=2.5)
    if s=='C':
        for k in range(6): note(b,'Harp',t+k*E8+hum(),c[1][[0,1,2,3,2,1][k]]+(12 if k==3 else 0),64,gain=.75,pan=-.25)
        mel(b,'Glockenspiel',m,t,64,oct=0,gain=.33,pan=.35,ring=2.5)
    if s=='D': mel(b,'Harp',m,t,70+i,gain=.9,pan=-.25)
    if i%4==0: note(b,'Harp',t,c[0],70,gain=.7,pan=-.2)
def sneak(b,i,s,m,c,t):
    note(b,'ContrabassPizz',t+hum(),c[0],92,gain=1.15,pan=.15,ring=1.5)
    for q in(1,2):
        for j,n in enumerate(c[1][:3]): note(b,'ViolaEnsPizz' if j else 'CelloEnsPizz',t+q*2*E8+hum(),n,66,gain=.42,pan=.05+.1*j,ring=1)
    if s=='C': mel(b,'ViolinEnsPizz',m,t,96,gain=.85,pan=-.35,ring=1)
    if s in'AE' and i%8>3: mel(b,'ViolinEnsPizz',m,t,80,gain=.7,pan=-.35,ring=1)
    if s=='D': mel(b,'ViolinEnsPizz',m,t,90,gain=.7,pan=-.35,ring=1); 
    if i%8==7: 
        for k,n in enumerate([50,54,57,62]): note(b,'CelloEnsPizz',t+(2+k)*E8,n,85,gain=.7,ring=1)
def gears(b,i,s,m,c,t):
    for k in range(6):
        if k!=0: note(b,'Marimba',t+k*E8+hum(),c[1][[0,2,1,2,3,2][k]],62+8*(k%2==0),gain=.38,pan=.45,ring=1)
    if s in'ACE': 
        for k,n in((1,c[0]+12),(3,c[1][1]-0),(5,c[1][0])): note(b,'BassoonStac',t+k*E8+hum(),n,82,gain=.6,pan=.3,ring=.8)
    if s=='B': mel(b,'ClarinetStac',mot,t,88,gain=.62,pan=-.2,ring=.8)
    if s in'AE' and i%4==3: mel(b,'FluteStac',[(D5,1),(Eb5,1),(D5,1),(C5,1),(Bb4,1),(A4,1)],t,85,oct=12,gain=.45,pan=-.4,ring=.7)
    if s=='C': mel(b,'ClarinetStac',m,t,84,gain=.55,pan=-.2,ring=.8);mel(b,'FluteStac',m,t,84,oct=12 if m[0][0]<76 else 0,gain=.4,pan=-.4,ring=.7)
    if s=='D': mel(b,'ClarinetStac',m,t,90,oct=-12,gain=.6,pan=-.2,ring=.8)
    for k in([0,2,3,5] if i%2 else [0,1,3,4]): note(b,'GM-StylePerc',t+k*E8+hum(.003),75 if k%3 else 76,60,gain=.13,pan=.6,ring=.5)
hc=[62,60,58,57];h2=[58,57,55,54]
def intl(b,i,s,m,c,t):
    if s in'ABE':
        j=i%4; note(b,'FHornSus',t,hc[j],84,dur=B*.98,gain=.6,pan=-.4,rel=.4,att=.04);note(b,'FHornSus',t,h2[j],78,dur=B*.98,gain=.5,pan=-.5,rel=.4,att=.04)
    if s=='C':
        note(b,'FHornSus',t,c[1][2],92,dur=B*.98,gain=.7,pan=-.45,rel=.4,att=.03);note(b,'FHornSus',t,c[1][1],88,dur=B*.98,gain=.6,pan=-.45,rel=.4,att=.03)
        mel(b,'TrumpetStac',m,t,78,gain=.34,pan=.3,ring=.7)
    if s=='D': note(b,'FHornSus',t,62,80+5*(i%4),dur=B,gain=.7,pan=-.45,rel=.3);note(b,'FHornSus',t,50,80+5*(i%4),dur=B,gain=.6,pan=-.3,rel=.3)
    for q in range(3): note(b,'GM-StylePerc',t+q*2*E8+hum(.003),82,90 if q==0 else 62,gain=.3,pan=-.6,ring=.8)
    if s in'BC': note(b,'GM-StylePerc',t+4*E8,54,70,gain=.16,pan=.5,ring=.8)
def rush(b,i,s,m,c,t):
    for k in range(6):
        v=96 if k==0 else 74+6*(k==3)
        n=c[1]; note(b,'ViolinEnsSpic',t+k*E8+hum(),(n[3] if k%2==0 else n[2])+(12 if s in'CD' else 0),v,gain=.5,pan=-.45,ring=.6)
        note(b,'ViolaEnsSpic',t+k*E8+hum(),n[1] if k%2 else n[2],v,gain=.45,pan=.15,ring=.6)
        if k in(0,2,3,5): note(b,'CelloEnsSpic',t+k*E8+hum(),c[0]+12 if k else c[0]+12,v,gain=.6,pan=.4,ring=.6)
    r={43:43,41:41,39:39,38:38,36:36,46:46}[c[0]]
    if s in'CD' or i%4==0: note(b,'Timpani',t,r if r>=38 else r+12,88 if s!='D' else 80+6*(i%4),gain=.65,ring=2)
    if s in 'CD': note(b,'Timpani',t+4*E8,r if r>=38 else r+12,66,gain=.45,ring=1.5)
    if i%4==0: note(b,'GM-StylePerc',t,81,80,gain=.14,pan=.5,ring=2)
def finish(b,name,wet=.3,peak=None,loop=True,br='112k'):
    x=hall(b,wet)
    if loop:
        n=int(round(LEN*SR)); y=x[:n].copy(); tail=x[n:]; y[:len(tail)]+=tail
        x=np.vstack([y[-SR//2:],y,y[:SR]])
    return x
if __name__=='__main__':
    os.makedirs('/home/claude/t/mus',exist_ok=True);out={}
    for nm,fn in dict(snow=snow,sneak=sneak,gears=gears,intl=intl,rush=rush).items(): out[nm]=finish(stem(fn),nm); print(nm,abs(out[nm]).max(),np.sqrt((out[nm]**2).mean()))
    # balance by loudness target, then one shared gain so the full stack never clips
    tgt=dict(snow=.055,sneak=.055,gears=.042,intl=.05,rush=.055)
    for k in out: out[k]*=tgt[k]/np.sqrt((out[k]**2).mean())
    tot=sum(out.values()); g=.85/np.percentile(abs(tot),99.97); print('gain',g)
    for k,x in out.items(): sf.write(f'/home/claude/t/mus/{k}.wav',np.tanh(x*g),SR,subtype='FLOAT')
    sf.write('/home/claude/t/mus/mix.wav',np.tanh(tot*g),SR,subtype='FLOAT')
    # ---------- finale ----------
    b=fresh(100);t=.3;P=lambda i,n,ts,**k:note(b,i,ts,n,**k)
    def pad(c,t,d,v,g=1,hi=False):
        for j,n in enumerate(c[1]): note(b,['CelloEnsSusVib','ViolaEnsSusVib','ViolaEnsSusVib','ViolinEnsSusVib'][j],t,n+(12 if hi and j==3 else 0),v,dur=d*1.03,gain=.3*g,pan=[.4,.15,.1,-.4][j],rel=.5,att=.12)
        note(b,'ContrabassSusVB',t,c[0],v,dur=d*1.03,gain=.5*g,pan=.3,rel=.5,att=.1)
    for i in range(8):
        d=1.62-.02*i; mel(b,'Harp',mot,t,58+i*2,e=d/6,gain=.95,pan=-.15)
        if i>1 and i%2: note(b,'Glockenspiel',t+d*2/3,[79,82,86,82][i//2],42,gain=.25,pan=.4)
        if i>3: note(b,'CelloEnsSusVib',t,desc[i%4][0]+12,56,dur=d,gain=.55,pan=.35,rel=.6,att=.2)
        t+=d
    for i in range(8):
        d=1.44-.025*i;c=desc[i%4]; mel(b,'Harp',mot,t,64,e=d/6,gain=.75,pan=-.15); pad(c,t,d,58+i*3,.75)
        mel(b,'FluteSusVib',upp,t,70+i*2,e=d/6,oct=0,gain=.5,pan=-.2,sus=1,rel=.15)
        if i>3: note(b,'FHornSus',t,hc[i%4],70,dur=d,gain=.45,pan=-.45,rel=.5,att=.06)
        t+=d
    for i in range(8):
        d=1.22-.01*i;c=desc[i%4] if i<4 else D;e=d/6;v=72+i*6
        mel(b,'ViolinEnsSpic',[(n,1) for n in((c[1][3],c[1][2])*3)],t,v,e=e,gain=.55,pan=-.4,ring=.6);mel(b,'CelloEnsSpic',[(c[0]+12,1)]*6,t,v,e=e,gain=.6,pan=.4,ring=.6)
        mel(b,'Harp',upp if i<4 else climb[i%2],t,80,e=e,gain=.8); mel(b,'ViolinEnsSusVib',upp if i<4 else climb[i%2],t,v,e=e,gain=.6,pan=-.35,sus=1,rel=.15)
        pad(c,t,d,v,.7); note(b,'FHornSus',t,hc[i%4] if i<4 else 62,v,dur=d,gain=.65,pan=-.45,rel=.3,att=.03)
        if i>=4: note(b,'Timpani',t,38,v-6,gain=.6,ring=2);[note(b,'Timpani',t+k*e,38,v-22,gain=.4,ring=1) for k in(2,3,4,5)]
        if i==6: note(b,'TimpaniRolls',t,38,100,dur=2.35,gain=.6,rel=.1,att=.8)
        t+=d
    cres=[f for f in IDX if 'suscymb1-cresc-med' in f]
    if cres:
        x,sr=sf.read(IDX[sorted(cres)[-1]],always_2d=True);x=np.repeat(x[:,:1],2,1);k=int(np.argmax(np.convolve(np.abs(x[:,0]),np.ones(2000)/2000,'same')));st=int(t*SR)-k;x=x/abs(x).max()*.16
        a=max(0,-st);m=min(len(x)-a,len(b)-max(st,0));b[max(st,0):max(st,0)+m]+=x[a:a+m]
    for i in range(8):
        d=1.16 if i<7 else 1.3;e=d/6;c=tch[i%4];m=th[i%4]
        for ins,o,g,p in(('ViolinEnsSusVib',12 if m[0][0]<76 else 0,.75,-.4),('ViolinEnsSusVib',0,.8,-.3),('ViolaEnsSusVib',-12,.6,.1),('TrumpetSus',0,.5,.3),('FHornSus',-12,.75,-.45)): mel(b,ins,m,t,112,e=e,oct=o,gain=g,pan=p,sus=1,rel=.15)
        pad(c,t,d,110,.9); note(b,'TromboneSus',t,c[0]+12,108,dur=d,gain=.55,pan=.35,rel=.2);note(b,'TubaSus',t,c[0],108,dur=d,gain=.55,pan=.2,rel=.2)
        mel(b,'CelloEnsSpic',[(c[0]+12,1)]*6,t,110,e=e,gain=.6,pan=.4,ring=.6);mel(b,'ViolinEnsSpic',[(c[1][3]+12,1),(c[1][2]+12,1)]*3,t,100,e=e,gain=.45,pan=-.5,ring=.6)
        r=c[0] if c[0]>=38 else 48; note(b,'Timpani',t,r,112,gain=.85,ring=2.5); note(b,'Timpani',t+4*e,r,90,gain=.55,ring=2)
        note(b,'TubularBells',t,[75,74,72,67][i%4],105,gain=.55,pan=.5,ring=4)
        mel(b,'Glockenspiel',m,t,95,e=e,oct=12 if m[0][0]<76 else 0,gain=.32,pan=.45)
        if i%4==0: note(b,'GM-StylePerc',t,49,110,gain=.4,ring=5)
        for q in range(3): note(b,'GM-StylePerc',t+q*2*e,82,80,gain=.25,pan=-.6,ring=.8)
        t+=d
    CL=t
    for i in range(4):
        d=[1.18,1.24,1.36,1.7][i];e=d/6;c=[Gm,Eb,Cm,D][i]
        for ins,o,g in(('ViolinEnsSusVib',12,.7),('ViolinEnsSusVib',0,.7),('FHornSus',-12,.75),('TrumpetSus',0,.4)): mel(b,ins,mot if i<3 else [(D5,2),(C5,1),(Bb4,1),(A4,2)],t,112-3*i,e=e,oct=o,gain=g,pan=-.3,sus=1,rel=.15)
        pad(c,t,d,106,.9);note(b,'TubularBells',t,[67,75,72,74][i],100,gain=.55,pan=.5,ring=4);note(b,'Timpani',t,c[0] if c[0]>37 else 48,100,gain=.8,ring=2.5);note(b,'TromboneSus',t,c[0]+12,100,dur=d,gain=.5,pan=.3,rel=.2)
        t+=d
    # home: G major
    pad(GM,t,4.2,96,1.0,True);note(b,'ViolinEnsSusVib',t,79,100,dur=4.2,gain=.5,pan=-.4,rel=1.6,att=.05);note(b,'FHornSus',t,59,95,dur=4,gain=.6,pan=-.4,rel=1.4);note(b,'FHornSus',t,62,95,dur=4,gain=.5,pan=-.4,rel=1.4);note(b,'TubaSus',t,43,90,dur=3.6,gain=.4,rel=1);note(b,'Timpani',t,43,108,gain=.8,ring=4);note(b,'TubularBells',t,67,105,gain=.6,pan=.5,ring=6);note(b,'GM-StylePerc',t,49,95,gain=.3,ring=5)
    for k,n in enumerate([43,50,55,59,62,67,71,74,79,83,86,91]): note(b,'Harp',t+.25+k*.09,n,70,gain=.6,pan=-.2+k*.03)
    MAJ=t; t+=5.4
    bd=[(62,.75),(62,.25),(64,1),(62,1),(67,1),(66,2),(62,.75),(62,.25),(64,1),(62,1),(69,1),(67,2),(62,.75),(62,.25),(74,1),(71,1),(67,1),(66,1),(64,2),(72,.75),(72,.25),(71,1),(67,1),(69,1),(67,3)]
    ch={2:GM,5:(38,[54,57,62,66]),8:(38,[54,57,60,66]),11:GM,14:GM,18:(36,[55,60,64,67]),21:GM,23:(38,[54,57,60,66]),24:GM}
    q=.58;BD=t
    for i,(n,l) in enumerate(bd):
        qq=q*(1+.10*max(0,i-20)); note(b,'Harp',t+hum(.01),n+12,76,gain=.95,pan=-.1); note(b,'Glockenspiel',t+hum(.008),n+12,44,gain=.2,pan=.35)
        if i in ch:
            c=ch[i];dd=3*q if i not in(23,) else q*1.4
            if i==24: dd=4.5
            pad(c,t,dd*.98,58,.75); note(b,'Harp',t,c[0]+12,60,gain=.6)
        t+=l*qq
    t+=.4
    for k,(n,l) in enumerate([(83,2),(81,1),(83,1),(79,2),(83,2),(81,1),(83,1),(79,2)]): note(b,'Glockenspiel',t,n,46-k*2,gain=.24,pan=.3); note(b,'Harp',t,n-12,48-k*2,gain=.5); t+=l*(.25+k*.02)
    note(b,'Glockenspiel',t+.2,91,40,gain=.2,pan=.3);note(b,'Harp',t+.2,43,55,gain=.6)
    end=t+4.5;x=hall(b[:int(end*SR)],.42,3.0);x[-SR*2:]*=np.linspace(1,0,SR*2)[:,None]
    T=np.arange(len(x))/SR;x*=np.interp(T,[0,22,33,46,52,end],[1.9,1.6,1,1,1.8,2])[:,None];x/=np.percentile(abs(x),99.95)/.8; sf.write('/home/claude/t/mus/finale.wav',np.tanh(x),SR,subtype='FLOAT'); print(dict(climax=CL-9.4,major=MAJ,birthday=BD,end=end))
