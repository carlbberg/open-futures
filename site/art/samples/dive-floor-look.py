import sys,numpy as np
from PIL import Image
for f in sys.argv[1:]:
    d=np.load(f.replace(".png",".exr")+".npz"); c,far=d["c"].astype(np.float32),d["far"]; H,W=far.shape
    t=np.exp(-np.maximum(far-8,0)[...,None]*np.array([.105,.040,.030])); v=np.linspace(0,1,H)[:,None,None]
    yy,xx=np.mgrid[0:H,0:W]; glow=np.exp(-(((xx-W*.60)/(W*.55))**2+((yy+H*.10)/(H*.50))**2))[...,None]
    water=np.array([.10,.50,.60])*(1-v)+np.array([.055,.34,.44])*v+glow*np.array([.62,.72,.62])
    a=np.arctan2(xx-W*.62,yy+H*.45); ray=(np.clip(np.sin(a*37+.6)*.6+np.sin(a*83+2)*.4,0,1)**1.6)*.13*np.clip(1-yy/H*1.15,0,1)**1.2
    o=c*t*1.22+water*(1-t)+ray[...,None]*np.array([.85,1,.95])*(1-t.mean(-1,keepdims=True)*.6)
    o=o*(1+o/12)/(1+o*.55)*1.28; g=np.clip(o,0,1)**(1/2.2); g=g+(g-.5)*.22*(1-np.abs(2*g-1)); m=g.mean(-1,keepdims=True); g=np.clip(m+(g-m)*1.14,0,1)
    g+=np.random.default_rng(1).normal(0,.006,(H,W,1)); Image.fromarray((np.clip(g,0,1)*255).astype(np.uint8)).save(f)
