"""Fixed scene library. Every movement is computed from the current shot clock."""
from functools import lru_cache
import math
from PIL import Image, ImageDraw
from road import car, disk, paste, NIGHT, ORANGE, CYAN, CREAM, W

YELLOW='#ffc423'
SLATE='#303d51'
GREEN='#5abc91'
BLUE='#4f9ee7'
WALL='#e6d9bb'


def ease(t):
    t=min(1,max(0,t))
    return t*t*(3-2*t)


@lru_cache(80)
def sprite(color,width):
    return car(color).resize((width,round(width*1.65)),Image.Resampling.LANCZOS)


def vehicle(tile,x,y,color=YELLOW,angle=0,width=130):
    image=sprite(color,width)
    paste(tile,image.rotate(angle,expand=True,resample=Image.Resampling.BILINEAR) if angle else image,x,y)


def tag(d,text,x,y,font,size=39,bg=NIGHT,color=CREAM):
    # Poppins in the kit omits directional arrow code points.
    sign=next((v for v in ('←','→','↑','↗') if v in text),None)
    if sign:
        text=text.replace(sign,'').strip()
    face=font(size)
    extra=size*.83 if sign else 0
    w=face.getlength(text)/2+22+extra
    h=size*.85
    d.rounded_rectangle((x-w,y-h,x+w,y+h),16,bg)
    if sign:
        side=-1 if sign=='←' else 1
        xx=x+side*(w-22-extra)
        angle={'←':math.pi,'→':0,'↑':-math.pi/2,'↗':-math.pi/4}[sign]
        co,si=math.cos(angle)*size,math.sin(angle)*size
        d.polygon([(xx+co*a-si*b,y+si*a+co*b) for a,b in
                   [(-.54,-.12),(.02,-.12),(.02,-.49),(.59,0),(.02,.49),(.02,.12),(-.54,.12)]],color)
        x-=side*extra
    d.text((x,y),text,color,face,'mm')


def highlight(d,x,y,r=70):
    for w,c in [(15,CREAM),(9,ORANGE)]:
        d.ellipse((x-r,y-r,x+r,y+r),outline=c,width=w)


@lru_cache(1)
def mask():
    alpha=Image.new('L',(W,W))
    ImageDraw.Draw(alpha).rounded_rectangle((0,0,W-1,W-1),50,255)
    return alpha


def base(d):
    d.rectangle((197,0,763,960),SLATE)
    for x in (202,758):
        d.line((x,0,x,960),'#768399',9)
    for y in range(0,960,135):
        d.line((480,y,480,y+70),CREAM,8)
    for x in (0,767):
        for y in range(0,960,135):
            d.line((x,y,x+192,y),'#c5b794',4)


def pedestrian(d,x,y,t):
    # Walking towards screen left. The head turns before the last step.
    foot=math.sin(11*t)
    for i in (-1,1):
        xx=x-14+21*foot*i
        yy=y+i*17
        d.rounded_rectangle((xx-19,yy-9,xx+16,yy+9),9,NIGHT)
        d.line((x,y,x+13*foot*i,y+i*44),ORANGE,26)
        disk(d,x+14*foot*i,y+i*43,12,ORANGE)
    disk(d,x,y,32,'#834521')
    a=1.1*(1-ease((t-.3)*2))
    disk(d,x-21*math.cos(a),y+21*math.sin(a),12,'#ffc586')
    disk(d,x-3,y-3,26,'#522917')
    d.arc((x-30,y-30,x+30,y+30),200,290,'#ba673e',5)


def crossing(tile,d,t,replay):
    base(d)
    for x in range(223,728,76):
        d.rectangle((x,262,x+47,441),CREAM)
    s=ease(t*1.18)
    vehicle(tile,619,876-267*s,width=165)
    x=906-110*s
    pedestrian(d,x,350,t)
    if replay:
        highlight(d,x,350,85)
        d.line((x-42,351,x-108,351),ORANGE,11)
        d.polygon([(x-125,351),(x-93,332),(x-93,370)],ORANGE)


def yield_sign(d,x,y,r):
    for shade,scale in [(CREAM,1),('#d5293a',.91),(CREAM,.62)]:
        d.regular_polygon((x,y,r*scale),3,180,fill=shade)


def ring_sign(d,x,y,r):
    for shade,scale in [(CREAM,1),('#d5293a',.91),(CREAM,.67)]:
        d.regular_polygon((x,y,r*scale),3,0,fill=shade)
    d.arc((x-r*.27,y-r*.27,x+r*.27,y+r*.27),40,350,NIGHT,max(4,round(r*.08)))
    d.polygon([(x+r*.15,y-r*.04),(x+r*.28,y-r*.25),(x+r*.45,y-r*.05)],NIGHT)


def driver(d,font):
    d.rectangle((0,731,960,960),NIGHT)
    for r,c in [(238,'#18234a'),(213,'#344367'),(202,NIGHT)]:
        d.arc((480-r,988-r,480+r,988+r),180,360,c,25)
    d.line((260,885,700,885),'#3c4f7b',34)
    disk(d,480,904,66,'#24365f')
    d.text((480,901),'M',CYAN,font(62),'mm')


def roundabout(tile,d,t,index,lesson,font):
    # Looking north from the south entry. Counter-clockwise French circulation.
    exit_early=index>=(11 if lesson==13 else 4)
    if lesson==13 and index in (1,2,3,8,9,15):
        d.rectangle((0,0,960,376),'#9cdcff')
        for x in range(0,1030,90):
            disk(d,x,350,72,'#269277')
        d.rectangle((0,377,960,960),GREEN)
        d.polygon(((2,796),(374,425),(563,425),(944,796)),SLATE)
        d.rectangle((0,427,960,537),SLATE)
        d.ellipse((90,351,862,485),SLATE)
        d.ellipse((240,374,708,434),GREEN)
        d.line((480,554,480,770),CREAM,10)
        for x in range(505,685,46):
            d.line((x,562,x+28,562),CREAM,12)
        d.line((765,317,765,591),'#536075',16)
        if index<=2:
            ring_sign(d,765,289,122)
        else:
            yield_sign(d,765,304,108)
        x=145+555*ease(t)
        y=453+57*math.sin(t*math.pi)
        d.rounded_rectangle((x-97,y-44,x+98,y+12),21,ORANGE)
        d.polygon(((x-64,y-46),(x-43,y-83),(x+31,y-83),(x+71,y-46)),NIGHT)
        for side in (-1,1):
            disk(d,x+side*56,y+10,23,NIGHT)
            disk(d,x+side*56,y+10,10,CREAM)
        driver(d,font)
        return
    d.rectangle((0,0,960,960),GREEN)
    d.rectangle((339,0,621,960),SLATE)
    d.rectangle((0,268,960,550),SLATE)
    disk(d,480,409,342,SLATE)
    disk(d,480,409,166,CREAM)
    disk(d,480,409,155,'#317e66')
    disk(d,480,409,131,'#4eaf73')
    for s in (-1,1):
        d.line((480,409+342*s,480,409+550*s),CREAM,8)
        d.line((480+342*s,409,480+500*s,409),CREAM,8)
    for x in range(492,609,40):
        d.line((x,751,x+21,751),CREAM,10)
    yield_sign(d,694,765,58)
    vehicle(tile,557,887-39*ease(t),width=104)
    for a in range(0,360,90):
        th=math.radians(a)
        x,y=480+112*math.sin(th),409+112*math.cos(th)
        d.line((x,y,x+22*math.cos(th),y-22*math.sin(th)),CREAM,9)
        d.line((x+22*math.cos(th),y-22*math.sin(th),x+6*math.cos(th)+18*math.sin(th),y-6*math.sin(th)+18*math.cos(th)),CREAM,9)
    u=ease(t*1.1)
    if exit_early:
        a=-2.56+u*.88
        x=480+253*math.sin(a)-295*u*u
        y=409+253*math.cos(a)-64*u*u
        angle=180-90*u
    else:
        a=-2.35+u*3.13
        x=480+253*math.sin(a)
        y=409+253*math.cos(a)
        angle=270+math.degrees(a)
    vehicle(tile,x,y,ORANGE,angle,104)
    if index>=2:
        highlight(d,x,y,88)
    tag(d,'PASSAGE 2' if exit_early else 'PASSAGE 1',480,409,font,32)


def dialogue(tile,d,t,index,font):
    d.rectangle((0,0,960,365),'#8ed9f9')
    d.rectangle((0,366,960,960),GREEN)
    d.polygon(((30,830),(420,358),(537,358),(934,830)),SLATE)
    d.rectangle((0,481,960,552),SLATE)
    d.line((480,382,480,487),CREAM,7)
    d.line((480,567,480,816),CREAM,13)
    d.line((746,242,746,540),NIGHT,18)
    d.polygon(((603,207),(850,207),(920,265),(850,324),(603,324)),NIGHT)
    d.text((744,259),'GARE',CREAM,font(58),'mm')
    driver(d,font)
    tag(d,'EXAMINATEUR' if index==2 else 'À TON TOUR',480,89,font,45)
    for i in range(21):
        x=300+i*18
        h=10+43*math.sin(16*t-.5*i)**2
        d.rounded_rectangle((x-6,648-h,x+6,648+h),6,CYAN if index==2 else ORANGE)


def scene(frame,lesson,shot,t,replay,font):
    tile=Image.new('RGB',(960,960),WALL)
    d=ImageDraw.Draw(tile)
    i=shot.get('index',0)
    if shot['kind']=='countdown':
        t=1
    if lesson==1:
        seat(d,font,t,i)
    elif lesson in (2,3,6):
        transmission(tile,d,t,i,lesson,font)
    elif lesson==4:
        reverse(tile,d,t,replay,font)
    elif lesson==5:
        bend(tile,d,t,i,font)
    elif lesson==7:
        braking(tile,d,t,i,font)
    elif lesson==8:
        entrance(tile,d,t,replay,font)
    elif lesson==9:
        stop_line(tile,d,t,replay,font)
    elif lesson==11:
        mirror(tile,d,t,replay,font)
    elif lesson==12:
        from road import road
        return road(frame,'ballon',ease(t),replay,font)
    elif lesson==10:
        crossing(tile,d,t,replay)
    elif lesson in (13,14):
        roundabout(tile,d,t,i,lesson,font)
    elif lesson==15:
        parking(tile,d,t,i,font)
    elif lesson in (16,24):
        turn(tile,d,t,i,replay,font,lesson)
    elif lesson==17:
        merging(tile,d,t,i,font)
    elif lesson==18:
        exit_lane(tile,d,t,i,replay,font)
    elif lesson==19:
        narrow(tile,d,t,replay,font)
    elif lesson==20:
        cyclist(tile,d,t,replay,font)
    elif lesson==21:
        weather(d,t,i,font)
    elif lesson==22:
        reflector(tile,d,t,replay)
    elif lesson==23:
        interval(tile,d,t,i,font)
    elif lesson==25:
        queue(tile,d,t,i,font)
    elif lesson==26:
        trip(d,t,i,font)
    elif lesson==27:
        fork(tile,d,t,i,font)
    elif lesson==28:
        seat(d,font,t,1)
    elif lesson==30:
        assessment(tile,d,t,i,font)
    elif lesson==29:
        dialogue(tile,d,t,i,font)
    else:
        raise ValueError('unsupported_scene')
    frame.paste(tile,(60,644),mask())


def seated(d,x,y,scale,lean=0):
    # Side elevation. The hip pivot stays on the cushion during a braking jolt.
    h=200*scale
    d.rounded_rectangle((x-86,y+12,x+161,y+69),23,NIGHT)
    d.line((x-86,y+41,x-123,y-233),NIGHT,52)
    d.rounded_rectangle((x-166,y-332,x-86,y-244),25,NIGHT)
    d.line((x,y,x+146,y-32,760,y+165),'#31547d',47)
    d.line((736,y+142,791,y+166),NIGHT,34)
    shoulder=x-33+lean
    d.line((x,y,shoulder,y-h),BLUE,98)
    d.line((shoulder,y-h,x+82+lean*.4,y-h+73,582,539),ORANGE,33)
    head=(shoulder+21+lean*.4,y-h-84)
    disk(d,*head,64,ORANGE)
    disk(d,head[0]+37,head[1]-10,11,NIGHT)
    return head[0]+37,head[1]-10


def seat(d,font,t,index):
    second=index>=7
    move=ease(t)
    x=279 if index<3 else 279+65*(move if index==3 else 1)
    if second and index>=9:
        x-=74*move
    d.rectangle((0,0,960,960),'#d0ecf4')
    d.polygon(((0,200),(560,200),(895,464),(960,464),(960,960),(0,960)),WALL)
    d.polygon(((0,226),(550,226),(820,434),(0,434)),'#9bdefb')
    d.line((551,217,876,468),NIGHT,23)
    d.polygon(((654,467),(950,467),(950,848),(874,848),(833,574),(673,574)),NIGHT)
    d.line((616,538,773,530),NIGHT,41)
    d.line((577,460,637,619),NIGHT,38)
    d.rounded_rectangle((0,850,960,960),20,SLATE)
    xx,yy=seated(d,x,649,1.22 if second else .96)
    d.line((xx,yy,500,304),ORANGE,7)
    d.line((500,304,87,243+55*move),ORANGE,7)
    d.rounded_rectangle((445,286,555,327),11,NIGHT)
    d.rounded_rectangle((452,293,548,320),7,CYAN)
    d.rounded_rectangle((604,38,886,185),32,NIGHT)
    d.rounded_rectangle((620,54,870,168),25,CYAN)
    horizon=138-39*move if index in (0,8,9,10,11) else 112
    d.polygon(((647,167),(700,horizon),(784,horizon),(845,167)),SLATE)
    d.line((746,horizon+6,746,163),CREAM,6)
    tag(d,'GABARIT B' if second else 'GABARIT A',270,110,font)
    tag(d,'VÉHICULE À L’ARRÊT',480,898,font,37,SLATE)


def pedals(d,font,automatic,fraction):
    positions=[(251,435,'FREIN'),(700,765,'ACCÉLÉRATEUR')] if automatic else [
        (131,223,'EMBRAYAGE'),(431,548,'FREIN'),(737,804,'ACCÉLÉRATEUR')]
    for j,(left,right,label) in enumerate(positions):
        x=(left+right)//2
        y=647+98*(1-fraction) if j==0 else 714
        d.line((x-18,556,x,y),NIGHT,27)
        d.rounded_rectangle((left,y-46,right,y+46),16,SLATE,outline=NIGHT,width=9)
        for k in range(-2,3):
            d.line((left+16,y+k*12,right-16,y+k*12),'#70869d',5)
        tag(d,label,x,862,font,30)
    if automatic:
        d.rounded_rectangle((61,634,138,777),16,'#7c93a8')
        tag(d,'REPOS',105,565,font,30)
    x=(positions[0][0]+positions[0][1])//2
    if automatic:
        x+=round(389*fraction)
    y=(674 if automatic else 635+98*(1-fraction))
    d.rounded_rectangle((x-31,y-55,x+31,y+92),31,ORANGE,outline=NIGHT,width=6)
    d.line((x-20,y+48,x+18,y+47),CREAM,5)


def transmission(tile,d,t,index,lesson,font):
    automatic=lesson==6
    quick=lesson==3 and index<4
    s=ease(t*2.7 if quick else t)
    if index==2 and lesson==2:
        s=1-s
    d.rectangle((0,0,960,960),'#d4e5e9')
    pedals(d,font,automatic,s)
    if automatic:
        tag(d,'COMMANDES B' if index>=7 else 'COMMANDES A',480,79,font)
        if index>=7:
            for n,c in enumerate('PRND'):
                tag(d,c,213+n*178,302,font,79,NIGHT if n else ORANGE)
        else:
            d.rounded_rectangle((182,277,770,338),31,SLATE)
            for n,c in enumerate('PRND'):
                x=237+n*157
                d.text((x,211),c,NIGHT,font(56),'mm')
            disk(d,237,304,44,NIGHT)
            disk(d,237,304,29,ORANGE)
        tag(d,'IMMOBILISÉE  •  P',480,450,font)
        return
    slope=lesson==2 and index>=10
    tag(d,'PENTE' if slope else ('ESSAI 1' if quick else 'ESSAI 2') if lesson==3 else 'DÉPART SUR LE PLAT',480,83,font)
    if slope:
        d.line((128,336,774,196),SLATE,17)
        x=392+126*s
        y=279-(x-392)*.217
        d.polygon(((x-80,y-7),(x-61,y-52),(x+18,y-71),(x+79,y-47),(x+93,y-23)),BLUE)
        for i in [-1,1]:
            disk(d,x+55*i,y-6-12*i,20,NIGHT)
        tag(d,'FREIN' if t<.24 else 'DÉPART',481,443,font)
    else:
        d.line((121,312,379,312),SLATE,33)
        d.line((548,312,844,312),SLATE,33)
        for x,motion,color in [(203,min(.38,t) if quick else t,ORANGE),(765,0 if quick else max(0,t-.42),BLUE)]:
            disk(d,x,312,96,NIGHT)
            disk(d,x,312,67,color)
            phase=motion*14
            for n in range(3):
                a=phase+n*math.tau/3
                d.line((x,312,x+67*math.cos(a),312+67*math.sin(a)),CREAM,12)
        for x,color in [(379+68*min(1,s*2),ORANGE),(512,BLUE)]:
            d.rounded_rectangle((x-33,197,x+33,427),13,color,outline=NIGHT,width=9)
        tag(d,'MOTEUR',204,471,font,31)
        tag(d,'ROUES',756,471,font,31)
        if lesson==3:
            d.line((353,481,604,481),SLATE,8)
            disk(d,353+251*t,481,17,ORANGE)


def reverse(tile,d,t,replay,font):
    # The lower inset is the projected view from the rear camera. The walker
    # approaches from the left, outside the triangular field of this camera.
    d.rectangle((144,0,792,536),SLATE)
    for x in (161,785):
        d.line((x,0,x,537),CREAM,7)
    y=170+29*ease(t)
    vehicle(tile,474,y,width=134)
    d.polygon(((442,y+108),(507,y+108),(645,526),(304,526)),'#38667c')
    for x in (304,645):
        d.line((474,y+108,x,526),CYAN,6)
    x=42+223*ease(t)
    pedestrian(d,x,367,t)
    if replay:
        highlight(d,x,367,75)
    d.rectangle((0,536,960,960),NIGHT)
    d.rounded_rectangle((62,568,898,927),36,SLATE)
    for a,b in [(342,150),(619,810)]:
        d.line((a,593,b,890),CYAN,10)
    for i in range(3):
        y=647+102*i-27*ease(t)
        d.line((258-i*41,y,695+i*41,y),CREAM,6)
    tag(d,'CAMÉRA ARRIÈRE',480,848,font,36)


def bend(tile,d,t,i,font):
    d.rectangle((0,0,960,960),WALL)
    d.rectangle((176,690,701,960),SLATE)
    d.rectangle((868,0,960,520),SLATE)
    d.pieslice((176,-2,1560,1382),180,270,SLATE)
    d.pieslice((701,523,1035,857),180,270,WALL)
    d.line((701,690,701,960),CREAM,13)
    d.arc((701,523,1035,857),180,270,CREAM,12)
    d.line((868,523,960,523),CREAM,11)
    for a in range(180,269,14):
        d.arc((439,261,1297,1119),a,a+7,CREAM,9)
    d.line((439,690,439,960),CREAM,9)
    def point(q,radius):
        if q<.24:
            return 868-radius,903-q*887
        angle=math.pi*(q-.24)/1.52
        return 868-radius*math.cos(angle),690-radius*math.sin(angle)
    correct=i>=3
    r=309 if correct else 234
    p=ease(.85*t+.08)
    x,y=point(p,r)
    if i>=5:
        for radius,color in [(234,ORANGE),(309,CYAN)]:
            d.line([point(k/80,radius) for k in range(81)],color,11)
    tx,ty=point(min(1,p+(.46 if correct else .18)),r if correct else 167)
    d.line((x,y,tx,ty),CYAN if correct else ORANGE,9)
    highlight(d,tx,ty,43)
    vehicle(tile,x,y,angle=-90*max(0,(p-.24)/.76),width=104)
    tag(d,'PASSAGE 2' if correct else 'PASSAGE 1',473,108,font)


def braking(tile,d,t,i,font):
    correct=i>=3
    d.rectangle((0,0,960,960),'#cbecf8')
    d.rectangle((0,190,960,376),SLATE)
    d.line((108,278,842,278),CREAM,6)
    d.line((830,190,830,376),CREAM,17)
    # Progress is the integral of a normalized speed profile.
    q=min(1,t/.8)
    distance=2*q-q*q if correct else (5*q-q**5)/4
    x=159+554*distance
    vehicle(tile,x,278,angle=270,width=117)
    d.rectangle((0,425,960,960),NIGHT)
    d.line((65,520,65,834,482,834),CREAM,7)
    speed=lambda u: 1-u if correct else 1-u**4
    d.line([(65+k*4,834-278*speed(k/100)) for k in range(101)],CYAN,10)
    disk(d,65+q*400,834-278*speed(q),16,ORANGE)
    tag(d,'ALLURE',255,895,font,35)
    d.line((595,517,629,836,852,836),CREAM,32)
    lean=(27 if correct else 112)*math.exp(-((t-.79)/.09)**2)
    d.line((694,804,681+lean,645),BLUE,77)
    disk(d,674+lean*1.5,577,54,ORANGE)
    disk(d,706+lean*1.5,567,8,NIGHT)
    tag(d,'PASSAGE 2' if correct else 'PASSAGE 1',480,93,font)


def entrance(tile,d,t,replay,font):
    if not replay:
        d.rectangle((0,0,960,440),'#abe3ff')
        d.rectangle((0,440,960,960),WALL)
        d.polygon(((0,817),(431,414),(551,414),(822,817)),SLATE)
        d.polygon(((606,513),(960,440),(960,515),(699,650)),SLATE)
        d.line((480,473,366,766),CREAM,11)
        d.rectangle((629,257,960,443),'#ac6941')
        d.rectangle((761,199,960,412),'#ca8869')
        d.rectangle((742,382,960,446),'#ab6934')
        d.rectangle((730,537,960,688),'#a6abbb')
        d.polygon(((730,537),(960,487),(960,715),(730,688)),'#ac6541')
        d.rectangle((766,559,941,687),NIGHT)
        for y in range(576,672,20):
            d.line((767,y,941,y),'#546684',9)
        d.line((733,688,960,718),CREAM,13)
        driver(d,font)
        d.line((0,736,960,736),'#2e426e',16)
        # A nearby kerb passes the lower windscreen as the car approaches.
        d.line((642+82*t,695,708+106*t,715),WALL,12)
    else:
        base(d)
        d.rectangle((650,210,960,438),SLATE)
        d.line((808,323,935,323),CREAM,7)
        d.rectangle((823,570,960,787),NIGHT)
        for y in range(588,773,24):
            d.line((835,y,946,y),'#546684',10)
        vehicle(tile,619,819-222*ease(t),width=122)
        highlight(d,788,328,113)
        tag(d,'RUE',770,131,font,41)
        tag(d,'GARAGE',812,865,font,30)


def stop_line(tile,d,t,replay,font):
    base(d)
    d.rectangle((0,85,960,326),SLATE)
    for x in range(18,960,146):
        d.line((x,197,x+79,197),CREAM,9)
    d.rectangle((760,330,960,536),'#6b4d43')
    for y in range(366,532,48):
        d.line((763,y,960,y),'#a07e64',6)
    d.line((484,407,758,407),CREAM,24)
    d.regular_polygon((855,628,70),8,22.5,CREAM)
    d.regular_polygon((855,628,63),8,22.5,'#c32230')
    d.text((855,627),'STOP',CREAM,font(34),'mm')
    for k,y in enumerate((626,433,331)):
        color=ORANGE if replay and k==1 else NIGHT
        tag(d,'ABC'[k],375,y,font,43,color)
        d.line((422,y,526,y),ORANGE if replay and k==1 else CREAM,6)
    vehicle(tile,623,834-(294 if replay else 86)*ease(t),width=126)
    if replay:
        highlight(d,616,409,109)


def mirror(tile,d,t,replay,font):
    # The reflected view and exterior view use one longitudinal coordinate.
    d.rectangle((0,0,960,960),SLATE)
    for y in range(48,960,127):
        d.line((249,y,249,y+66),CREAM,9)
    vehicle(tile,369,407,width=123)
    vehicle(tile,369,157-208*ease(t),BLUE,width=115)
    y=865-382*ease(t)
    d.line((195,y-68,195,y+56),NIGHT,13)
    d.line((166,y-22,222,y-22),CREAM,7)
    disk(d,195,y,26,ORANGE)
    disk(d,195,y-7,17,CREAM)
    d.rectangle((476,0,960,960),'#274568')
    d.rounded_rectangle((513,91,927,498),88,NIGHT)
    d.rounded_rectangle((540,120,899,469),65,SLATE)
    d.line((691,175,813,443),CREAM,10)
    if y>605:
        size=28+19*(865-y)/260
        m=693-(865-y)*.34
        disk(d,m,298,size,ORANGE)
        disk(d,m,298-size,18,CREAM)
        d.line((m,314,m,377),NIGHT,12)
    tag(d,'RÉTRO GAUCHE',718,558,font,32)
    screen_x=596+216*ease(t)
    for dx in (-38,38):
        disk(d,screen_x+dx,768,24,NIGHT)
        disk(d,screen_x+dx,768,11,CREAM)
    d.line((screen_x-43,756,screen_x+47,756),CYAN,13)
    d.line((screen_x-21,752,screen_x+8,692),ORANGE,32)
    d.line((screen_x,711,screen_x+43,729),ORANGE,15)
    disk(d,screen_x+13,680,27,CREAM)
    d.line((518,802,937,802),CREAM,9)
    tag(d,'VUE LATÉRALE',713,902,font,30)
    if replay:
        highlight(d,195,y,75)


def parking(tile,d,t,i,font):
    # Both views use the rear corner's position. Pause when another user
    # crosses, then resume only once the pedestrian has left the occupied bay.
    d.rectangle((0,0,960,590),SLATE)
    d.rectangle((831,0,960,590),WALL)
    d.line((674,0,674,590),CREAM,6)
    d.line((274,0,274,590),CREAM,8)
    for y in (78,508):
        vehicle(tile,752,y,BLUE,width=94)
    large=i>=13
    width=112 if large else 88
    stage=0 if i<=5 else ease(t)*.5 if i in (6,7) else .5 if i<=10 else .5+.5*ease(t)
    if i>=13:
        stage=ease(t)
    x=535+217*stage
    y=87+220*stage
    angle=math.sin(stage*math.pi)*33
    vehicle(tile,x,y,angle=angle,width=width)
    entrant=1002-(t if i==9 else 1+t)*352
    if i in (9,10):
        pedestrian(d,entrant,410,t)
        highlight(d,entrant,410)
    d.rectangle((0,592,960,960),NIGHT)
    d.rounded_rectangle((94,632,866,891),41,SLATE)
    # Right mirror. Blue rear bumper and kerb converge when reversing.
    p=705-91*stage
    d.line((p-165,635,p,884),WALL,41)
    edge=472-137*(1-stage)
    d.rounded_rectangle((edge-113,681,edge+96,764+67*stage),37,BLUE)
    d.line((edge-94,714,edge+80,714),NIGHT,22)
    if i in (9,10):
        if 353<=entrant<=809:
            pedestrian(d,entrant,749,t)
    tag(d,'RÉTRO DROIT',470,875,font,30)
    tag(d,'PAUSE' if 8<=i<=10 else 'GABARIT B' if large else 'GABARIT A',217,65,font,33)


def arrow(d,x,y,left=0):
    d.line((x,y+86,x,y),CREAM,23)
    if left:
        d.line((x,y,x-left*54,y),CREAM,23)
        tip=x-left*83
        d.polygon(((tip,y),(tip+left*44,y-45),(tip+left*44,y+45)),CREAM)
    else:
        d.polygon(((x,y-61),(x-44,y+8),(x+44,y+8)),CREAM)


def turn(tile,d,t,i,replay,font,lesson):
    left=lesson==16
    x=379 if left else 281
    d.rectangle((128,0,832,960),SLATE)
    d.rectangle((0,138,960,365),SLATE)
    for y in range(408,959,141):
        d.line((480,y,480,y+80),CREAM,10)
    d.line((125,399,826,399),CREAM,10)
    arrow(d,307,491,1 if left else 0)
    arrow(d,655,491,0 if left else -1)
    if not left:
        d.line((480,373,480,809),CREAM,15)
    tag(d,'← CENTRE' if left else 'GPS   •   GARE →',531,79,font)
    vehicle(tile,x,849-ease(t)*163,width=119)
    if replay:
        highlight(d,312,525,107)
        if not left:
            d.line((484,407,484,799),ORANGE,13)


def merging(tile,d,t,i,font):
    second=i>=10
    u=ease(t)
    d.rectangle((0,0,960,960),GREEN)
    d.rectangle((173,0,536,615),SLATE)
    d.polygon(((536,41),(761,334),(761,610),(531,610)),SLATE)
    d.line((535,38,757,329,757,612),CREAM,10)
    for y in range(10,611,103):
        d.line((353,y,353,y+62),CREAM,7)
        if y>=145:
            d.line((532,y,532,y+62),CREAM,7)
    a=222-150*u
    b=550-(149 if second else 306)*u
    vehicle(tile,445,a,BLUE,width=75)
    vehicle(tile,445,b,ORANGE,width=75)
    vehicle(tile,632,498-127*u,width=88)
    if i in (5,8,9,10,11,12):
        d.line((380,a+66,380,b-66),CYAN,9)
        for y in (a+66,b-66):
            d.line((365,y,395,y),CYAN,8)
    d.rectangle((0,612,960,960),NIGHT)
    d.rounded_rectangle((64,644,884,924),29,SLATE)
    d.line((488,645,668,920),CREAM,12)
    d.line((570,648,841,920),CREAM,12)
    tag(d,'AU VOLANT',257,690,font,30)
    d.rounded_rectangle((469,719,548,755),14,BLUE)
    d.rounded_rectangle((98,735,358,878),40,NIGHT)
    size=46+(14 if second else 67)*u
    d.rounded_rectangle((232-size,788,232+size,807+size*.26),13,ORANGE)
    d.arc((369,854,622,1073),180,360,'#849bb9',19)


def exit_lane(tile,d,t,i,replay,font):
    d.rectangle((0,0,960,960),GREEN)
    d.rectangle((148,0,736,960),SLATE)
    d.polygon(((504,391),(881,0),(960,0),(960,185),(735,488)),SLATE)
    d.polygon(((536,0),(823,0),(536,295)),GREEN)
    d.line((535,0,535,294,817,0),CREAM,8)
    for y in range(40,950,127):
        d.line((446,y,446,y+73),CREAM,9)
    arrow(d,608,359,-1)
    arrow(d,300,359,0)
    tag(d,'CENTRE ↑',260,71,font,34)
    tag(d,'SORTIE ↗',751,71,font,34)
    s=ease(t)
    y=815-229*s
    vehicle(tile,298,y,width=133)
    vehicle(tile,574,y+77-96*s,ORANGE,width=123)
    if replay:
        highlight(d,574,y+77-96*s,126)


def narrow(tile,d,t,replay,font):
    base(d)
    d.rectangle((200,301,772,565),SLATE)
    d.rectangle((484,305,759,555),NIGHT)
    for x in range(490,740,42):
        d.line((x,533,x+32,559),ORANGE,23)
    s=ease(t)
    vehicle(tile,353,43+521*s,ORANGE,180,width=121)
    vehicle(tile,623,837-128*s,width=121)
    if replay:
        d.rounded_rectangle((514,581,734,929),30,outline=CYAN,width=12)
    tag(d,'DOUBLE SENS',684,77,font,33)
    tag(d,'SANS PANNEAU',679,153,font,30)


def cyclist(tile,d,t,replay,font):
    base(d)
    u=ease(t)
    vehicle(tile,351,53+381*u,BLUE,180,153)
    vehicle(tile,610,856-147*u,width=154)
    y=507-141*u
    d.line((682,y-72,682,y+62),NIGHT,17)
    d.line((648,y-25,716,y-25),CREAM,10)
    for sign in (-1,1):
        disk(d,682+17*sign,y+16+16*sign*math.sin(17*t),13,CYAN)
    disk(d,682,y,29,ORANGE)
    disk(d,682,y-15,23,CREAM)
    if replay:
        highlight(d,351,53+381*u,138)
        d.line((479,y,628,y),ORANGE,10)
    tag(d,'LIGNE DROITE',693,79,font,32)


def weather(d,t,index,font):
    rain=index>=2
    d.rectangle((0,0,960,350),'#889cad' if rain else '#9fe5ff')
    d.rectangle((0,350,960,960),'#738f8b' if rain else GREEN)
    d.polygon(((0,719),(399,350),(568,350),(960,719),(960,960),(0,960)),'#667282' if rain else SLATE)
    for k in range(6):
        w=((k+2*t)%6)/6
        x=469-258*w*w
        y=350+341*w*w
        d.line((x,y,x-5-21*w,y+6+24*w),'#9eacbc' if rain else CREAM,round(4+9*w))
    y=415+64*ease(t)
    carcolor='#a25f4d' if rain else ORANGE
    d.rounded_rectangle((441,y,673,y+122),29,carcolor)
    d.rounded_rectangle((468,y+11,646,y+58),11,'#435364' if rain else NIGHT)
    for x in (454,612):
        d.rounded_rectangle((x,y+77,x+43,y+95),8,'#ffa6a1')
    if rain:
        for i in range(224):
            x=(i*167+211*t)%960
            y=(i*93+1855*t)%738
            d.line((x,y,x+7,y+28),'#acbecd',4)
        for k in range(75):
            a=((k*31+t*6)%11)/11
            x=530+(-1 if k%2 else 1)*(76+137*a)
            y=572+73*a+19*math.sin(k)
            disk(d,x,y,6+6*a,'#a1afbb')
    driver(d,font)
    tag(d,'SOUS LA PLUIE' if rain else 'PAR TEMPS SEC',480,97,font)


def reflector(tile,d,t,replay):
    d.rectangle((0,0,960,960),'#141e3b')
    d.rectangle((175,0,803,960),'#1c2745')
    d.polygon(((432,780),(248,176),(781,176),(756,780)),'#3a4b67')
    for y in range(44,960,122):
        d.line((431,y,431,y+58),'#7a8aa8',9)
    for x in (175,803):
        d.line((x,0,x,960),'#47547c',8)
    vehicle(tile,580,831-112*ease(t),width=128)
    x,y=764-92*ease(t),262+106*ease(t)
    disk(d,x,y,38,'#263354')
    d.line((x-19,y,x+19,y),'#ffdf67',15)
    d.line((x-12,y,x+12,y),CREAM,9)
    if replay:
        highlight(d,x,y)


def interval(tile,d,t,i,font):
    base(d)
    faster=i>=8
    slowing=5<=i<8
    # Fixed post at y=465. The distance between the rear of the leader
    # and the nose of our car scales with speed for the same delay.
    speed=826 if faster else 544
    first=465-91-speed*(t-.27)
    second=465+91-speed*(t-.67)
    if slowing:
        first+=124*ease((t-.3)*2)
    d.line((750,465,865,465),ORANGE,18)
    d.rounded_rectangle((803,389,869,483),17,NIGHT)
    d.rectangle((810,414,862,441),CREAM)
    vehicle(tile,618,first,BLUE,width=111)
    vehicle(tile,618,second,width=111)
    if .27<t<.67:
        d.line((630,first+90,630,second-90),CYAN,9)
    tag(d,'REPÈRE FIXE',387,83,font,34)
    for k,color in enumerate((BLUE,YELLOW)):
        y=702+k*92
        d.line((96,y,409,y),SLATE,23)
        d.line((96,y,96+313*t,y),color,17)
        if t>=.27+k*.4:
            disk(d,96+313*(.27+k*.4),y,16,CREAM)


def queue(tile,d,t,i,font):
    base(d)
    d.line((492,125,733,125),CREAM,18)
    d.rounded_rectangle((761,39,891,282),25,NIGHT)
    disk(d,827,89,29,'#ff4245')
    disk(d,827,158,29,SLATE)
    disk(d,827,230,29,SLATE)
    for y in (212,379):
        vehicle(tile,618,y,BLUE,width=88)
    s=ease(t)
    vehicle(tile,618,603-56*ease(t*1.6),ORANGE,width=88)
    vehicle(tile,618,839-(116*ease(t*1.55) if i<3 else 61*s),width=88)
    if i>=3:
        highlight(d,823,95)
        for k in range(5):
            disk(d,488,603-k*95,10,ORANGE)
    tag(d,'PASSAGE 1' if i<3 else 'PASSAGE 2',276,96,font,34)


def trip(d,t,i,font):
    d.rectangle((0,0,960,960),'#cef0e5')
    for n in range(-400,1400,99):
        d.line((n,0,n-255,960),CREAM,11)
        d.line((0,n,960,n-212),CREAM,12)
    d.line((0,554,351,459,712,533,960,427),CYAN,42)
    points=[(177,744),(351,684),(294,507),(625,421),(555,265),(786,179)]
    d.line(points,NIGHT,36,joint='curve')
    d.line(points,'#5074bd',24,joint='curve')
    halfway=i>=6
    end=3 if halfway else 0 if i>=3 else 5
    p=min(4.999,end*ease(t*1.5))
    k=int(p)
    x,y=points[k]
    x+=(points[k+1][0]-x)*(p-k)
    y+=(points[k+1][1]-y)*(p-k)
    tag(d,'DÉPART',194,834,font)
    tag(d,'ARRIVÉE',751,88,font)
    for n in (1,3):
        tx,ty=points[n]
        disk(d,tx,ty,36,NIGHT)
        tag(d,'AIRE',tx+129,ty,font,33)
    disk(d,x,y,39,ORANGE)
    disk(d,x,y,20,CREAM)
    if t>.7 and i>=3:
        highlight(d,x,y,61)
        tag(d,'PAUSE' if halfway else 'DÉPART REPORTÉ',281,211,font,37,ORANGE,NIGHT)


def fork(tile,d,t,index,font):
    d.rectangle((0,0,960,960),GREEN)
    d.polygon(((57,0),(369,0),(631,367),(918,0),(960,0),(960,296),(737,531),(737,960),
               (187,960),(187,361)),SLATE)
    for y in range(477,966,125):
        d.line((462,y,462,y+65),CREAM,9)
    d.line((406,0,613,350,884,0),CREAM,10)
    arrow(d,606,554,-1)
    arrow(d,311,554,1)
    # Destination remains constant while the second overhead sign approaches.
    shift=37*ease(t)
    tag(d,'← CENTRE',244,89+shift,font,37)
    tag(d,'GARE →',731,89+shift,font,37)
    vehicle(tile,609,833-155*ease(t),width=121)
    if index>=3:
        highlight(d,728,91+shift,127)
    if index<3:
        tag(d,'DIRECTION GARE',492,357,font,40)


def assessment(tile,d,t,i,font):
    if i in (0,1,2,3,8,9,10,11):
        d.rectangle((0,0,960,960),CREAM)
        tag(d,'EXTRAIT DE LA GRILLE',480,137,font)
        for row,text in enumerate(['Prendre l’information','Adapter son allure','Maintenir des espaces','Partager la chaussée']):
            y=294+row*126
            active=(i+int(t*4))%4==row
            d.rounded_rectangle((75,y-49,884,y+48),19,CYAN if active else '#f7e9be')
            d.text((127,y),text,NIGHT,font(46),'lm')
        tag(d,'AUCUN PRONOSTIC',480,839,font,39)
        return
    d.rectangle((0,0,960,960),SLATE)
    for y in range(65,960,120):
        d.line((481,y,481,y+72),CREAM,10)
    turn=i>=6
    p=ease(t)
    x=624-237*p if turn else 624
    y=773-p*360
    vehicle(tile,x,y,angle=11*math.sin(math.pi*t) if turn else 0)
    vehicle(tile,304-(87*ease((t-.35)*1.6) if turn else 0),816-454*p,ORANGE)
    tag(d,'SITUATION 2' if turn else 'SITUATION 1',480,110,font)
    if turn and p>.4:
        highlight(d,319,811-444*p,138)
