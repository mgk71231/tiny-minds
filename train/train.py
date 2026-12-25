"""Train the 24-cell digit reader from scratch (NumPy only, a few minutes on a laptop).

    npm pack mnist@1.1.0 && tar xzf mnist-1.1.0.tgz     # 10,000 MNIST digits
    python3 train/train.py                              # writes train/m24.npz
    python3 train/export.py train/m24.npz assets/model.js

1,500 digits are held out. The 500 shown in the page come from those.
"""
import json,os,numpy as np
D=os.environ.get('DIGITS','package/src/digits')+'/'
X=[];Y=[]
for d in range(10):
    a=np.array(json.load(open(D+f'{d}.json'))['data'],dtype=np.float32).reshape(-1,28,28)
    X.append(a);Y+=[d]*len(a)
X=np.concatenate(X);Y=np.array(Y);X/=X.max()
r=np.random.RandomState(7);p=r.permutation(len(X));X=X[p];Y=Y[p]
print(X.shape,np.bincount(Y))
pool=lambda a:a.reshape(-1,14,2,14,2).mean((2,4))
te=pool(X[:1500]);yte=Y[:1500];XT=X[1500:];yt=Y[1500:]
def shift(a):
    o=np.zeros_like(a);
    dx,dy=r.randint(-3,4,2);b=np.roll(np.roll(a,dy,1),dx,2);return b
def train(H,seed,ep=60):
    global r;r=np.random.RandomState(seed)
    W=[r.randn(196,H)*.1,np.zeros(H),r.randn(H,10)*.2,np.zeros(10)]
    m=[0*w for w in W];v=[0*w for w in W];t=0
    for e in range(ep):
        q=r.permutation(len(XT));lr=.004*(1-e/ep)+.0002
        for i in range(0,len(q),100):
            b=q[i:i+100];x=pool(shift(XT[b])).reshape(-1,196);y=yt[b]
            h=np.maximum(0,x@W[0]+W[1]);o=h@W[2]+W[3];o-=o.max(1,keepdims=1);P=np.exp(o);P/=P.sum(1,keepdims=1)
            P[range(len(y)),y]-=1;P/=len(y);gh=(P@W[2].T)*(h>0)
            G=[x.T@gh+1e-4*W[0],gh.sum(0),h.T@P+1e-4*W[2],P.sum(0)];t+=1
            for k in range(4):
                m[k]=.9*m[k]+.1*G[k];v[k]=.999*v[k]+.001*G[k]**2
                W[k]=W[k]-lr*(m[k]/(1-.9**t))/(np.sqrt(v[k]/(1-.999**t))+1e-8)
    return W
if __name__=='__main__':
    W=train(24,1)
    x=te.reshape(-1,196);p=(np.maximum(0,x@W[0]+W[1])@W[2]+W[3]).argmax(1)
    print('held-out accuracy',(p==yte).mean())
    np.savez(os.path.join(os.path.dirname(os.path.abspath(__file__)),'m24.npz'),*W)
