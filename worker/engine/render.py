"""Private, isolated portrait renderer. No network and no provider credentials."""
from functools import lru_cache
import json
import math
from pathlib import Path
import subprocess
import sys
import signal
from PIL import Image,ImageDraw,ImageFont
from sound import assemble,beats,TICK,CAPTION_WIDTH
from actor import Actor
from road import road, NIGHT,CYAN,CREAM,ORANGE,disk

W,H=1080,1920
ROOT,OUT=map(Path,sys.argv[1:])
timeline=json.loads((ROOT/'timeline.json').read_text())
assets=timeline['assets']
plan=json.loads((OUT/'plan.json').read_text())
style=plan['rubric']
lesson=plan.get('lesson')
label=(dict(defi='LE DÉFI',examen='OBJECTIF EXAMEN',lecon='LA LEÇON',erreur='ERREUR CLASSIQUE')
       if lesson else dict(defi='LE DÉFI',examen='À L’EXAMEN',chiffre='LE CHIFFRE'))[style]
sizes=set()


@lru_cache(None)
def font(size):
    sizes.add(size)
    return ImageFont.truetype(str(ROOT/assets['font_bold']),size)


def fitted(text,size,max_w,minimum=34):
    f=font(size)
    length=f.getlength(text)
    if length>max_w:
        f=font(max(1,int(size*max_w/length)))
    if f.size<minimum or f.getlength(text)>max_w+1:
        raise ValueError('illegible_text')
    sizes.add(f.size)
    return f


def split(text):
    words=text.upper().split()
    if len(words)==1:
        return ['',words[0]]
    def length(i):
        first=' '.join(words[:i])
        second=' '.join(words[i:])
        return max(font(64).getlength(first),font(72).getlength(second)) + (800 if second in ['?','!'] else 0)
    k=min(range(1,len(words)),key=length)
    return [' '.join(words[:k]),' '.join(words[k:])]


@lru_cache(60)
def letters(text, ink, block, pt=116, limit=846, minimum=40):
    f=fitted(text,pt,limit,minimum)
    x,y,r,b=f.getbbox(text)
    w=math.ceil(f.getlength(text))+112
    im=Image.new('RGBA',(w,b-y+68))
    brush=ImageDraw.Draw(im)
    if block:
        brush.rounded_rectangle((20,0,w-20,im.height-1),18,block)
    brush.text((w//2,-y+34),text,ink,font=f,anchor="ma")
    # Poppins Bold, inclinaison puis léger désaxage du cartouche.
    im=im.transform(im.size,Image.Transform.AFFINE,(1,.17,-.085*im.height,0,1,0),Image.Resampling.BICUBIC)
    if block:
        im=im.rotate(3,expand=True,resample=Image.Resampling.BICUBIC)
    return im


def put(bg,img,cx,cy):
    bg.paste(img,(round(cx-img.width/2),round(cy-img.height/2)),img)


def sparkle(d,x,y,r,color):
    d.polygon([(x,y-r),(x+.19*r,y-.25*r),(x+.75*r,y),(x+.19*r,y+.25*r),
               (x,y+r),(x-.19*r,y+.25*r),(x-.75*r,y),(x-.19*r,y-.25*r)], color)


@lru_cache(12)
def decor(bg,heading):
    dark=bg==NIGHT
    frame=Image.new('RGB',(W,H),bg)
    d=ImageDraw.Draw(frame)
    if dark:
        disk(d,533,1420,620,'#152552')
        road_color='#1e3268'
        dash='#415993'
    else:
        disk(d,445,1390,678,'#8feafe' if bg==CYAN else '#fff1cc')
        road_color='#5ed8f6' if bg==CYAN else '#ffe6ad'
        dash=CREAM
    path=[(x,1400-350*math.sin(x/460-1.6)+50*math.cos(x/160)) for x in range(-180,1300,6)]
    d.polygon([(x,y-155) for x,y in path]+[(x,y+155) for x,y in reversed(path)],road_color)
    for n in range(0,len(path)-12,20):
        d.line(path[n:n+12],dash,20)
    for x in range(0,240,26):
        for y in range(0,220,26):
            if x+1.6*y<295:
                disk(d,x,825+y,4,road_color)
    sparkle(d,827,915,42,ORANGE)
    sparkle(d,873,842,24,CREAM)
    sparkle(d,124,1230,33,CREAM)
    logo=Image.open(ROOT/assets['logo_on_dark' if dark else 'logo_on_light']).convert('RGBA').resize((336,66),Image.Resampling.LANCZOS)
    frame.paste(logo,(76,163),logo)
    d.text((960,201),heading,font=fitted(heading,43,464),fill=CREAM if dark else NIGHT,anchor='rm')
    if plan['offline']:
        d.rounded_rectangle((265,44,815,113),28,ORANGE)
        d.text((540,78),'TEST LOCAL · VOIX SIMULÉE',font=font(33),fill=NIGHT,anchor='mm')
    return frame


def text_frame(shot,n):
    kind=shot['kind']
    length=shot['last']-shot['first']
    age=n-shot['first']
    local=(n+.5)/30-shot['sample']/48000
    text=shot['text']
    challenge=style=='defi'
    replay=challenge and kind in ['answer','advice'] and not (kind=='advice' and plan.get('reference'))
    show_road=challenge and (replay or kind in ['question','countdown'])
    if lesson:
        show_road=shot.get('gesture') in ('route','repere') or kind=='countdown'
    number=style=='chiffre' and kind in ['answer','advice']
    is_rule=kind=='advice' and bool(plan.get('reference'))
    heading=dict(reaction='PAUSE PACO',answer='LE DÉTAIL' if challenge else label,close='AVEC PACO',
                 advice='LE REPÈRE' if is_rule else 'LE CONSEIL').get(kind,label)
    bg=CYAN if kind=='close' or show_road else CREAM if number or is_rule or (style=='chiffre' and kind=='question') else NIGHT
    if lesson:
        heading=label
        bg=dict(defi=CYAN,examen=NIGHT,erreur=NIGHT,lecon=CREAM)[style]
    frame=decor(bg,heading).copy()
    d=ImageDraw.Draw(frame)
    # Long interventions are broken into readable beats without losing any words.
    if len(text)>CAPTION_WIDTH and kind!='countdown':
        for start,phrase in beats(shot):
            if start>n*TICK and start!=shot['sample']:
                break
            text=phrase
    if len(text)>CAPTION_WIDTH and kind=='countdown':
        text=shot['hold']
    top,banner=split(text)
    if kind=='reaction':
        top,banner='MINUTE,','JE BALISE !'
    dark=bg==NIGHT
    ink,base=(CREAM,NIGHT) if dark else (NIGHT,CREAM)
    y=359 if show_road else 374
    jump=0 if kind=='countdown' else round(14*math.exp(-age/3)*math.cos(.36*age))
    if top:
        put(frame,letters(top,ink,None,114 if show_road else 138),515,y+jump)
    block=ORANGE if style=='erreur' else CYAN if dark and not replay else ink
    put(frame,letters(banner,base,block,121 if show_road else 153),511,(510 if show_road else 581)+jump)
    if show_road:
        if kind=='question':
            pos=.28*min(1,age/(length*.9))
        elif kind=='countdown':
            pos=.28+.72*min(1,age/75)
        elif kind=='answer':
            pos=min(1,age/(length*.74))
        else:
            pos=1
        if lesson:
            from classroom import scene
            scene(frame,lesson,shot,age/length,replay,font)
        else:
            road(frame,plan['scene'],pos,replay,font)
        if kind=='countdown':
            seconds=4-age//30
            disk(d,174,759,89,NIGHT)
            d.arc((96,681,252,837),-90,270-360*(age%30)/30,CYAN,10)
            d.text((174,756),str(seconds),font=font(94),anchor='mm',fill=CREAM)
        d.rounded_rectangle((89,1637,933,1646),5,CREAM)
        fraction=age/length if kind!='question' else 0
        if fraction:
            d.rounded_rectangle((89,1637,89+844*fraction,1646),5,NIGHT)
    elif number or is_rule:
        value=plan['figure'] if number else plan['article'].split(' · ')[-1]
        put(frame,letters(value,NIGHT,None,364 if number else 134,790),516,982)
        for k in range(3):
            angle=k*.6-.65
            d.line((842+21*math.cos(angle),805-21*math.sin(angle),842+70*math.cos(angle),805-70*math.sin(angle)),ORANGE,13)
        sparkle(d,94,866,49,ORANGE)
        if plan['scope']:
            scope=plan['scope']
            for i,line in enumerate(scope_lines(scope)):
                d.text((508,1220+i*70),line,font=fitted(line,49,814),fill=NIGHT,anchor='mm')
        if plan['reference']:
            put(frame,letters(plan['reference'],NIGHT,CYAN,44,810,30),509,1550)
    else:
        if lesson==28 and kind!='close':
            i=1
        else:
            i={'reaction':1,'close':2}.get(kind,{'complice':2,'volant':1}.get(shot.get('gesture'),0))
        actor.draw(frame,shot,local,i)
    return frame


@lru_cache(1)
def scope_lines(scope):
    lines=[]
    for word in scope.upper().split():
        if lines and font(40).getlength(lines[-1]+' '+word)<=814:
            lines[-1]+=' '+word
        else:
            lines.append(word)
    if len(lines)>4:
        raise ValueError('illegible_text')
    return lines


def transition(frame,offset):
    draw=ImageDraw.Draw(frame)
    pos=round(131*(offset+5))
    for j,c in enumerate((CREAM,ORANGE,CREAM)):
        x=pos-j*39
        draw.polygon([(x,0),(x+40,0),(x-190,1920),(x-230,1920)],c)


def draw_shot(shot,index):
    for n in range(shot['first'],shot['last']):
        frame=text_frame(shot,n)
        delta=n-shot['first']
        if index and shot['kind'] not in ('countdown','reaction') and delta<10:
            transition(frame,delta-5)
        yield frame.tobytes()


def render():
    shots=assemble(plan,ROOT,timeline,OUT)
    end=shots[-1]['last']
    info=dict(format='paco.render.v1',fps=30,rate=48000,offline=plan['offline'],lesson=lesson,
              voice='eSpeak NG · test uniquement' if plan['offline'] else timeline['voice']['name'],
              kit=plan['manifestHash'],scene=plan['scene'],shots=shots,
              outro=dict(first=end,last=end+138,file=timeline['embedded_outro']))
    print(24,flush=True)
    metadata=['-metadata','comment=PACO_TEST_ONLY'] if plan['offline'] else []
    delivery=['-bf','0','-g','60','-flags','+cgop','-x264-params','open-gop=0:force-cfr=1',
              '-maxrate','4000k','-bufsize','630k','-bsf:a',"noise=drop='eq(n,0)'",'-use_editlist','0'] if lesson else []
    cmd=['ffmpeg','-v','error','-nostdin','-n','-threads','2','-filter_threads','1',
         '-f','rawvideo','-pix_fmt','rgb24','-s','1080x1920','-r','30','-i','-',
         '-i',str(OUT/'mix.wav'),'-c:v','libx264','-preset','superfast' if lesson and plan['offline'] else 'veryfast',
         # VBV rate control can choose different quantization with parallel encoding.
         '-threads','1' if plan.get('frameCache') else '2',
         '-crf','17' if lesson else '16','-pix_fmt','yuv420p','-c:a','aac','-b:a','126k' if lesson else '192k','-ar','48000',
         '-movflags','+faststart',*delivery,*metadata,str(OUT/'episode.mp4')]
    with subprocess.Popen(cmd,stdin=subprocess.PIPE) as encoder:
        title=plan['poster'].strip()
        cover={**shots[0],'text':title} if title else shots[0]
        text_frame(cover,min(14,shots[0]['last']-1)).save(OUT/'poster.jpg',quality=94)
        for index,shot in enumerate(shots):
            if lesson and plan.get('frameCache'):
                from shot_cache import frames
                images=frames(plan,shot,lambda:draw_shot(shot,index),sizes)
            else:
                images=draw_shot(shot,index)
            for n,raw in enumerate(images,shot['first']):
                encoder.stdin.write(raw)
                if n%60==0:
                    print(25+int(70*n/end),flush=True)
        outro=['ffmpeg','-v','error','-nostdin','-threads','2','-filter_threads','1',
               '-i',str(ROOT/timeline['embedded_outro']),'-an','-f','rawvideo','-pix_fmt','rgb24','-']
        encoder.stdin.flush()
        subprocess.run(outro,stdout=encoder.stdin,check=True)
        encoder.stdin.close()
        if encoder.wait():
            raise ValueError('encode')
    info['minimumFontPx']=min(sizes)
    (OUT/'manifest.json').write_text(json.dumps(info,ensure_ascii=False,indent=2))
    print(98,flush=True)


def stop(*_):
    raise SystemExit(1)


if __name__=='__main__':
    signal.signal(signal.SIGTERM,stop)
    actor=Actor(ROOT,plan.get('poses',assets['poses']),OUT,bool(lesson))
    render()
