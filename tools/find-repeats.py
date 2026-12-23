"""How much of a file is genuinely new: each 2 s window is matched (normalised cross-correlation, >300 Hz) against everything earlier."""
import subprocess,numpy as np,sys
def load(f,sr=8000):
    return np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",f,"-af","highpass=f=300:p=2,highpass=f=300:p=2","-ac","1","-ar",str(sr),"-f","f32le","-"],capture_output=True).stdout,np.float32).astype(float)
def repeats(m,sr=8000,win=2.0,hop=2.0,guard=3.0):
    w=int(win*sr); N=2**int(np.ceil(np.log2(len(m)+w))); M=np.fft.rfft(m,N); e=np.concatenate([[0],np.cumsum(m**2)]); E=np.sqrt(np.maximum(e[w:]-e[:-w],1e-12)); out=[]
    for a in range(0,len(m)-w,int(hop*sr)):
        q=m[a:a+w]; c=np.fft.irfft(M*np.conj(np.fft.rfft(q,N)),N)[:len(m)-w+1]/(E*np.linalg.norm(q)+1e-9); lim=max(0,a-int(guard*sr)); c=c[:lim]
        if len(c): j=int(np.argmax(c)); out.append((a/sr,j/sr,c[j]))
        else: out.append((a/sr,0,0))
    return out
if __name__=="__main__":
    for f in sys.argv[1:]:
        m=load(f); o=repeats(m); h=[x for x in o if x[2]>.35]; print(f.split('/')[-1],f"{len(m)/8000:.0f}s","repeated windows",len(h),"of",len(o),"first at",h[0] if h else None,"genuinely new ~%.0fs"%(len(m)/8000-2*len(h)),"max corr of the rest %.2f"%max([x[2] for x in o if x[2]<=.35] or [0]))
