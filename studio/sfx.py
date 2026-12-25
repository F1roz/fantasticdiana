from orch import *
import subprocess
D={}
def go(name,sec,fn,wet=.18):
    b=np.zeros((int(sec*SR),2),'float32');fn(b);x=hall(b,wet,1.6);x/=abs(x).max()/.8;x[-4000:]*=np.linspace(1,0,4000)[:,None];sf.write(f'mus/fx_{name}.wav',x,SR)
P='GM-StylePerc'
go('ding',2.5,lambda b:(note(b,'Glockenspiel',.0,79,90),note(b,'Glockenspiel',.1,86,90)))
go('tap',.5,lambda b:note(b,P,0,76,80,ring=.4))
go('stamp',1.2,lambda b:(note(b,P,0,36,120,gain=1.2,ring=1),note(b,P,.004,75,110,gain=.5,ring=.3),note(b,'ContrabassPizz',0,31,100,gain=.6)))
go('nope',1.5,lambda b:(note(b,'BassoonStac',0,43,115,ring=.5),note(b,'BassoonStac',.17,38,115,ring=.8),note(b,'TubaStac',.17,38,105,gain=.7,ring=.8)))
go('accept',2.6,lambda b:([note(b,'Harp',.05*i,n,85) for i,n in enumerate([67,71,74,79,83,86])],note(b,P,.3,82,100,gain=.6),note(b,'Glockenspiel',.3,91,70)))
go('gong',5,lambda b:(note(b,'Timpani',0,38,115,ring=3),note(b,'TromboneSus',.02,37,115,dur=.9),note(b,'TubaSus',.02,38,115,dur=.9)))
go('ring',1.6,lambda b:[note(b,'Glockenspiel',i*.045,84 if i%2 else 88,95,gain=.6,ring=.35) for i in range(22)],.1)
go('lift',1.6,lambda b:([note(b,P,i*.11,[75,76][i%2],60+i*3,gain=.5,ring=.2) for i in range(9)],note(b,'Glockenspiel',1.05,84,80)))
go('whoosh',2.2,lambda b:note(b,'BellTree' if 0 else 'Harp',0,43,70) or [note(b,'Harp',i*.045,n,50+i*3) for i,n in enumerate([43,46,50,55,58,62,67,70,74,79,82,86,91])])
go('type',.25,lambda b:note(b,P,0,75,50,ring=.12),.03)
