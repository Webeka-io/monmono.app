"""Controlled plans in French right-hand traffic. Positive travel is up screen."""
from functools import lru_cache
import math
from PIL import Image, ImageDraw, ImageFilter

W = 960
NIGHT = '#091436'
CYAN = '#42D9FE'
CREAM = '#FFFAEE'
ORANGE = '#FF6419'


def disk(d, x, y, r, color):
    d.ellipse((x-r, y-r, x+r, y+r), color)


@lru_cache(None)
def car(color, angle=0):
    # Shadows, chassis, glass, reflection, wing mirrors, brake lights.
    image = Image.new('RGBA',(202,334))
    d = ImageDraw.Draw(image)
    d.rounded_rectangle((36,33,185,319), 46, '#081020cc')
    image = image.filter(ImageFilter.GaussianBlur(12))
    d = ImageDraw.Draw(image)
    d.rounded_rectangle((30,18,172,307), 41, '#131b27')
    d.rounded_rectangle((32,20,170,302), 39, color)
    d.rounded_rectangle((43,76,159,257),27,'#111c32')
    d.polygon([(49,85),(91,74),(145,125),(115,130)],'#3c536c')
    d.rounded_rectangle((54,128,148,229),17,color)
    d.line([(64,131),(134,131)],'#fff0d6',3)
    d.line([(57,142),(57,217)],'#ffffff88',4)
    d.arc((38,34,164,92),195,340,'#ffffffaa',4)
    for x in (41,161):
        d.rounded_rectangle((x-8,292,x+8,302),4,'#ff4328')
        d.rounded_rectangle((x-11,33,x+11,43),4,CREAM)
        d.rounded_rectangle((x-12,96,x+12,112),7,color)
    return image.rotate(angle,expand=True)


def paste(image, sprite, x, y):
    image.paste(sprite,(round(x-sprite.width/2),round(y-sprite.height/2)),sprite)


@lru_cache(None)
def base(scene):
    image = Image.new('RGB',(W,W),'#303d51')
    d = ImageDraw.Draw(image)
    for x in (0,780):
        d.rectangle((x,0,x+180,W),'#e1d5b9')
        for y in range(0,W,90):
            d.line((x,y,x+180,y),'#c9bd9f',3)
    if scene=='stop':
        d.rectangle((0,35,W,346),'#303d51')
        d.line((486,400,768,400),CREAM,22)
        d.line((480,400,480,1050),CREAM,9)
        for x in range(0,960,152):
            d.line((x,193,x+88,193),CREAM,8)
        d.regular_polygon((852,433,61),8,22.5,'white')
        d.regular_polygon((852,433,54),8,22.5,'#dc283a')
    else:
        for y in range(-24,W,146):
            d.line((480,y,480,y+80),CREAM,9)
    for x in (185,773):
        d.line((x,357 if scene=='stop' else 0,x,W), '#88949e', 7)
    if scene=='pieton':
        for x in range(212,760,82):
            d.rectangle((x,254,x+52,436),CREAM)
    if scene=='ballon':
        d.rectangle((736,0,906,W),'#576276')
        paste(image,car('#7aa6bb'),823,192)
        paste(image,car('#d5cbc6'),823,701)
    if scene=='angle':
        # Two lanes in the same direction.
        for x in (330,630):
            d.polygon(((x,114),(x-46,168),(x-15,168),(x-15,226),
                       (x+15,226),(x+15,168),(x+46,168)),CREAM)
    for x,y in [(54,60),(30,770),(892,635),(954,903),(878,72),(96,506)]:
        if y<380 and scene=='stop':continue
        if x>700 and scene=='ballon':continue
        disk(d,x+16,y+25,74,'#b0a88b')
        for dx,dy,r,c in [(4,9,71,'#164346'),(0,2,68,'#24756b'),(-16,-9,51,'#48a974'),(-29,-25,32,'#7ac76e'),(40,-21,23,'#67ac65')]:
            disk(d,x+dx,y+dy,r,c)
    mask=Image.new('L',(W,W))
    ImageDraw.Draw(mask).rounded_rectangle((0,0,W-1,W-1),60,255)
    return image,mask


def road(frame, scene, fraction, replay, font):
    template, mask=base(scene)
    tile=template.copy()
    d=ImageDraw.Draw(tile)
    t=min(1,max(0,fraction))
    s=t*t*(3-2*t)
    x,y=621,920-236*s
    if scene=='ballon':
        xx,yy=820-272*s,436-40*abs(math.sin(s*math.pi*2.7))
        disk(d,xx+7,466,26,'#1b2433')
        disk(d,xx,yy,37,'#a73716')
        disk(d,xx,yy-5,33,ORANGE)
        d.arc((xx-34,yy-41,xx+34,yy+22),37,160,CREAM,7)
        disk(d,xx-12,yy-18,8,'#ffc794')
    elif scene=='pieton':
        y=920-236*max(0,(s-.25)/.75)
        xx,yy=854-151*s,341
        disk(d,xx+14,yy+17,37,'#192e42')
        d.line((xx,yy-36,xx,yy+36),ORANGE,39)
        disk(d,xx,yy,30,'#693317')
        disk(d,xx+5,yy-5,24,'#994b25')
    elif scene=='angle':
        x,y=621,736-297*s
        xx,yy=424,1051-499*s
        d.line((xx,yy-61,xx,yy+61),NIGHT,13)
        d.line((xx-26,yy-27,xx+26,yy-27),CREAM,8)
        d.rounded_rectangle((xx-21,yy-35,xx+21,yy+33),18,ORANGE)
        disk(d,xx,yy-12,23,CREAM)
    else:
        d.text((852,430),'STOP',font=font(31),anchor='mm',fill='white')
        xx,yy=82+s*566,260
        paste(tile,car('#e27445',270).resize((225,136)),xx,yy)
        xx,yy=631,401
        y=901-298*s
    paste(tile,car('#ffc423'),x,y)
    if replay:
        if scene=='ballon':
            # Reveal where the ball came from, then hold the hidden zone.
            xx,yy=820,444
            for dx in range(round(272*s/39)):
                disk(d,760-dx*39,448,6,CREAM)
        r=96+int(9*math.sin(math.pi*t*5))
        for width,color in [(18,CREAM),(10,ORANGE)]:
            d.ellipse((xx-r,yy-r,xx+r,yy+r),outline=color,width=width)
    frame.paste(tile,(60,644),mask)
