"""Render transparent SEYVEO Calendar horizon plates (requires NumPy and Pillow).
The app paints its own interactive gold arc and pearl above these images.
Run: python tools/render-calendar-landscape.py
"""
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / "assets" / "seyveo-2030"
WIDTH, HEIGHT = 1280, 520
Y, X = np.mgrid[:HEIGHT, :WIDTH].astype(np.float32) * .5
def bell(v, spread):
    return np.exp(-.5 * (v / spread)**2)
def rgb(value):
    return np.array(tuple(bytes.fromhex(value)), dtype=np.float32) / 255
def mix(a, b, weight):
    k = np.clip(weight, 0, 1)[...,None]
    return a * (1-k) + b*k
def amp(x, x0, sx, y, y0, sy):
    return bell(x-x0,sx) * bell(y-y0,sy)
def render(night):
    layer = np.zeros((HEIGHT, WIDTH, 3), np.float32)
    alpha = np.zeros((HEIGHT, WIDTH), np.float32)
    # Work in linear light with premultiplied alpha; no opaque background.
    def over(color, opacity):
        nonlocal layer, alpha
        a=np.broadcast_to(np.clip(opacity,0,1), alpha.shape)
        layer = layer*(1-a[...,None])+np.asarray(color)**2.2*a[...,None]
        alpha = alpha*(1-a)+a
    sky = rgb('628397' if night else 'ffd994')
    glow = rgb('c1e0f3' if night else 'fff0bf')
    over(sky, .38*amp(X,306,96,Y,133,47))
    over(glow,.58*amp(X,305,69,Y,148,32))

    sunx,suny,rad=(307,140,41) if night else (303,163,50)
    dx,dy=X-sunx,Y-suny
    dist=np.hypot(dx,dy)
    angle=np.arctan2(dy,dx)
    if not night:
        fan=np.zeros_like(X)
        for i in range(25):
            ang=-2.96 + .119*i + .026*np.sin(i*37.27)
            f=(.39+.61*(.5+.5*np.cos(i*13.4))) * bell(angle-ang,.012+.009*(i%3))
            f*=bell(dist-(60+(i%7)*7), 12+(i%5)*6)
            fan+=f
        over(rgb('fff9da'), .5*fan * (dy<0))
        over(rgb('fffaf0'), .51*bell(dist-rad,11)*(dy<15))
    else:
        for xx,yy,s,o in [(166,90,.8,.7),(195,67,1,.8),(243,87,.8,.7),
                          (349,70,.85,.77),(384,49,1.05,.72),(436,76,.8,.77),(475,97,1,.67)]:
            over(rgb('f2faff'),o*amp(X,xx,s,Y,yy,s))
        over(rgb('dcefff'), .29*bell(dist-rad,8))
    # An opaque sun/moon; subsequent glass ridges occlude its lower limb.
    disc=mix(rgb('91abbf' if night else 'eec28d'),rgb('fffdf0' if night else 'fff9d8'),
             np.clip(.82 + dy/(rad*2.35) + .27*bell(dx+10,25),0,1))
    over(disc,np.clip((rad-dist)*1.6+.5,0,1))

    configs=[
      (183,[(125,68,-57),(515,82,-61),(300,93,0)], 36,'a9bda9','d9e7cb','527a70'),
      (194,[(150,69,-59),(548,88,-72),(319,69,3)], 32,'7aa490','cbe1be','355f58'),
      (204,[(68,73,-31),(493,69,-58),(271,86,8)], 28,'629b88','bedfc6','2c6e5f'),
      (217,[(96,85,-39),(426,72,-46),(301,64,3)], 22,'79af98','d1e6cd','438775'),
    ]
    ncolors=[('577985','93afb2','32565e'),('406f75','859da4','2c5861'),
             ('356e73','7faab0','244d58'),('589791','a0c4c0','396e75')]
    for j,(baseline,changes,depth,base,crest,shade) in enumerate(configs):
        if night:base,crest,shade=ncolors[j]
        slope=np.zeros_like(X);ridge=np.full_like(X,baseline)
        for at,spread,delta in changes:
            g=bell(X-at,spread);ridge+=delta*g;slope+=-delta*g*(X-at)/(spread*spread)
        offset=Y-ridge
        side=.35+.26*np.tanh(-slope*3)+.27*bell(X-343,123)
        body=mix(rgb(shade),rgb(base),np.clip(side+.22*bell(offset-12,9),0,1))
        body=mix(body,rgb(crest),np.clip(.76*bell(offset-1,4.7) + .18*bell(offset-24,11),0,1))
        # A crest-mounted highlight and a diffuse fold below each one.
        taper=np.clip((254-Y)/35,0,1)
        opaque=(.79+.18*bell(X-305,93))*np.clip(offset*1.35+.5,0,1)*taper
        if j==0:
            opaque=np.maximum(opaque,np.clip(offset*1.4+.5,0,1)*taper*.997*bell(X-sunx,75))
        opaque*=np.minimum(1,.17+1.22*bell(offset,depth*1.25))
        over(body,opaque)
        over(rgb('d5fffa' if night else 'ffffea'), bell(offset-.5,.64)*(.25+.49*bell(X-340,136))*(.45+.55*taper))
        over(rgb('a9e3ed' if night else 'ffefaf'),bell(offset-1.6,1.85)*bell(X-318,36)*(.26 if j<2 else .72))
        over(rgb('9ef4f0' if night else 'd3ffe5'),bell(offset-1.2,1.1)*bell(X-(414+j*18),40)*.51)
    # Narrow floor bounce, colored but not neon. Keep empty pixels alpha zero.
    over(rgb('3c7778' if night else '789f86'),.19*amp(X,344,170,Y,221,11))
    over(rgb('a3d8e6' if night else 'ffe9a8'),.64*amp(X,295,57,Y,222,6.2))
    over(rgb('a1eced' if night else '9ae3c2'),.47*amp(X,449,72,Y,224,5.7))
    over(rgb('a3eae3'),.29*amp(X,124,39,Y,220,4.9))
    over(rgb('dfedff' if night else 'ffffe9'),.5*amp(X,302,33,Y,224,1.5))
    over(rgb('c4f8e9'),.34*amp(X,452,43,Y,228,1.4))
    fade_x=np.clip(np.minimum(X,640-X)/84,0,1)
    fade_y=np.clip((258-Y)/31,0,1)
    fade=(fade_x*fade_x*(3-2*fade_x))*(fade_y*fade_y*(3-2*fade_y))
    rgb8 = np.clip((np.divide(layer,alpha[...,None],out=np.zeros_like(layer),where=alpha[...,None]>.0001))**(1/2.2)*255+.5,0,255).astype(np.uint8)
    alpha8 = np.clip(alpha*fade*255+.5,0,255).astype(np.uint8)
    photo = Image.fromarray(np.dstack((rgb8,alpha8)), "RGBA")
    photo.save(ROOT / ("calendar-horizon-night.webp" if night else "calendar-horizon-day.webp"),quality=90,method=6)

if __name__ == "__main__":
    for night in (False,True):
        render(night)
