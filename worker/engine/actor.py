"""Original 3D-painted pose art with the private kit's face rig, retimed per take."""
import ctypes as C
from functools import lru_cache
import hashlib
import math
import subprocess
import numpy as np
from PIL import Image, ImageDraw

# Pinned independently of the manifest. The compiler only sees these exact bytes.
FACE_SHA = 'f2629e610ed623e1286a0e568372a25d7350aef1d666c5b5f05d0c1b6165db81'
REG = [(792,296,.217,.90),(539,384,.332,1.015),(562,366,.24,1.10)]
WIDTHS = [1580,920,1110]
PLACEMENT = [(-278,800),(5,775),(-98,783)]
SHAPES = {
    'a':[133,68,.4,.55,.29,.88,0,4,10,0],
    'e':[148,48,.71,.30,.48,.58,0,1,7,0],
    'i':[147,25,.75,.22,.71,.13,.06,0,6,0],
    'o':[75,58,.15,.96,.04,.47,0,5,4,0],
    'u':[59,34,.10,.95,0,.35,0,2,3,0],
    's':[122,16,.47,.42,.71,0,.33,1,6,0],
    'v':[118,13,.44,.28,.96,0,0,0,8,0],
    'm':[107,0,.64,.04,0,0,0,0,6,0],
    'l':[119,40,.47,.38,.35,1.58,0,2,5,0],
    'd':[118,25,.41,.46,.54,1.25,0,1,4,0],
    ' ':[147,22,1,.08,.68,0,0,3,10,0],
}
PHONES={c:k for k,chars in [('a','aâàɑ'),('e','eéèêëɛœə'),('i','iijî'),('o','oɔô'),('u','uywø'),('s','szʃʒ'),('v','vf'),('m','bmp'),('l','l'),('d','ntdʁrkgq')] for c in chars}


def speech(shot,t):
    # Both French phoneme events and timed ElevenLabs characters use the
    # trimmed voice clock. Mark closures within a frame of /b/, /p/ and /m/.
    if t<0 or t >= (shot['endSample']-shot['sample'])/48000:
        return SHAPES[' ']
    vowel=' '
    for when,token in shot['marks']:
        if when>t+1/60:
            break
        vowel=next((PHONES[c] for c in token.lower() if c in PHONES),' ')
        # A brief stop and its following vowel can occupy the same image.
        if vowel=='m' and abs(when-t)<=1/60:
            return SHAPES['m']
    return SHAPES[vowel]


class Actor:
    def __init__(self,kit,paths,folder,library=False):
        src=(kit/'Historique/Sources/face.cpp').read_bytes()
        if hashlib.sha256(src).hexdigest()!=FACE_SHA:
            raise ValueError('face_sha')
        # The checked legacy mouth shader adds two cheek creases after the
        # teeth and lips. For the app rig skip that final shading block.
        if library:
            src=src.replace(b'// The cheek pads',b'return c; // The cheek pads')
        lib=folder/'expression.so'
        subprocess.run(['g++','-std=c++17','-O3','-fPIC','-shared','-x','c++','-','-o',str(lib)],input=src,check=True)
        self.rig=C.CDLL(str(lib))
        lib.unlink()
        self.rig.draw.argtypes=[C.c_void_p,C.c_int,C.c_int,C.c_void_p,C.c_void_p,C.c_int]
        self.rig.draw.restype=None
        self.paths=[kit/paths[p] for p in ['conseil','volant','complice']]

    @lru_cache(None)
    def base(self,i):
        image=Image.open(self.paths[i]).convert('RGBA')
        scale=WIDTHS[i]/image.width
        image=image.resize((WIDTHS[i],round(scale*image.height)), Image.Resampling.LANCZOS)
        x,y,a,s=REG[i]
        co,si=math.cos(a)/s,math.sin(a)/s
        mat=np.array([co/scale,si/scale,220-co*x-si*y,-si/scale,co/scale,240+si*x-co*y],np.float32)
        # Shader only writes to the small area around the head.
        bounds=(round(x*scale)-270,round(y*scale)-270,round(x*scale)+270,round(y*scale)+270)
        mat[2]+=mat[0]*bounds[0]+mat[1]*bounds[1]
        mat[5]+=mat[3]*bounds[0]+mat[4]*bounds[1]
        head=image.crop(bounds).tobytes('raw','BGRA')
        return image,head,bounds,mat,scale

    def draw(self,frame,shot,t,i):
        t=min(t,(shot['endSample']-shot['sample'])/48000)
        pose,head,bounds,mat,scale=self.base(i)
        f=lambda center,spread:math.exp(-((t-center)/spread)**2)
        wink=f(.72,.12) if i==2 else f(1.38,.056)
        energy=f(.25,.13)+.6*f(1.2,.15)
        gaze=math.sin(t*5)
        surprised=shot['kind']=='reaction'
        eyes=.96 if surprised else .54+.19*energy
        params=np.array([3*gaze,.052*math.sin(4*t),eyes,eyes*(1-wink),5*gaze,-3*energy,
                         12+7*energy,-10+15*energy,1,.73 if surprised else -.25]+speech(shot,t),np.float32)
        if surprised:
            params[10]*=.87
            params[12]*=.5
        raw=bytearray(head)
        self.rig.draw((C.c_ubyte*len(raw)).from_buffer(raw),540,540,mat.ctypes.data,params.ctypes.data,i)
        pose.paste(Image.frombytes('RGBA',(540,540),bytes(raw),'raw','BGRA'),bounds)
        x,y=PLACEMENT[i]
        x+=round(9*gaze)
        y+=round(13*math.cos(5.5*t)-25*energy)
        frame.paste(pose,(x,y),pose)
        phase=(t-.6)/.28
        if abs(phase)<1:
            px,py,a,s=REG[i]
            xx=round(x+scale*(px+38*s+95*phase))
            yy=round(y+scale*(py-161*s+20*phase))
            size=round(47*(1-phase**2))
            ImageDraw.Draw(frame).polygon([(xx,yy-size),(xx+6,yy-6),(xx+size,yy),(xx+6,yy+6),
                (xx,yy+size),(xx-6,yy+6),(xx-size,yy),(xx-6,yy-6)],'white')
