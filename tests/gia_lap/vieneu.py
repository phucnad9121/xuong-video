import numpy as np,soundfile as sf
class Vieneu:
    def infer(s,t,voice=None): n=int(48000*len(t)/16); return (0.3*np.sin(np.arange(n)*.03)).astype('float32')
    def save(s,a,p): sf.write(p,a,48000)
