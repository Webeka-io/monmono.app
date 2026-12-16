"""48 kHz sample clock shared by the animation, speech, captions and music."""
import base64
import ctypes as C
import json
from pathlib import Path
import subprocess
import wave
import numpy as np

RATE = 48000
TICK = RATE // 30
CAPTION_WIDTH = 52


def decode(path, channels=1, payload=None):
    data = subprocess.run(
        ['ffmpeg', '-v', 'error', '-nostdin', '-xerror', '-threads', '1',
         *(['-protocol_whitelist','pipe','-f','mp3'] if payload else ['-protocol_whitelist','file']),
         '-i', str(path), '-vn', '-ac', str(channels), '-ar', str(RATE), '-f', 's16le', '-'],
        input=payload, stdout=subprocess.PIPE, check=True).stdout
    return np.frombuffer(data, dtype='<i2').astype('f') / 32768


class Phoneme(C.Structure):
    _fields_ = [('kind', C.c_int), ('uid', C.c_uint), ('offset', C.c_int),
                ('length', C.c_int), ('ms', C.c_int), ('sample', C.c_int),
                ('context', C.c_void_p), ('ipa', C.c_char * 8)]


def local_voice():
    """Only invoked by the explicitly watermarked, local-only test adapter."""
    try:
        import espeakng_loader
        path = str(Path(espeakng_loader.get_data_path()).parent).encode()
        library = espeakng_loader.get_library_path()
    except ImportError:
        path = None
        library = 'libespeak-ng.so.1'
    speech = C.CDLL(library)
    rate = speech.espeak_Initialize(2, 0, path, 0x8003)
    if rate < 1 or speech.espeak_SetVoiceByName(b'fr') != 0:
        raise ValueError('espeak_fr')
    speech.espeak_SetParameter(3, 49, 0)

    def synth(text,speed):
        speech.espeak_SetParameter(1, speed, 0)
        chunks, marks = [], []

        @C.CFUNCTYPE(C.c_int, C.c_void_p, C.c_int, C.POINTER(Phoneme))
        def collect(ptr, size, events):
            if ptr:
                chunks.append(C.string_at(ptr, size * 2))
            i = 0
            while events[i].kind:
                e = events[i]
                if e.kind == 7:
                    marks.append([e.ms / 1000, e.ipa.decode('utf-8', 'ignore') or ' '])
                i += 1
            return 0

        speech.espeak_SetSynthCallback(collect)
        data = text.encode('utf-8')
        if speech.espeak_Synth(data, len(data)+1, 0, 1, 0, 1, None, None):
            raise ValueError('espeak_synth')
        samples = np.frombuffer(b''.join(chunks), '<i2').astype('f') / 32768
        return np.interp(np.arange(0, len(samples), rate/RATE), np.arange(len(samples)), samples), marks
    return synth


def recording(section, demo, speed):
    if demo:
        audio, marks = demo(section['text'], speed)
    else:
        take = json.loads(Path(section['audio']).read_text())
        audio = decode('pipe:0', payload=base64.b64decode(take['audio_base64'], validate=True))
        align = take['alignment']
        marks = list(zip(align['character_start_times_seconds'], align['characters']))
        if align['character_end_times_seconds'][-1] > len(audio)/RATE + .05:
            raise ValueError('voice_alignment')
    voiced = np.where(np.abs(audio) > 0.006)[0]
    if len(voiced) < 120 or len(audio) > RATE*30:
        raise ValueError('voice_duration')
    # Remove encoder padding and silence so the timer waits for the last syllable.
    start, end = int(voiced[0]), int(voiced[-1]) + 1
    audio = audio[start:end]
    audio = .84 * np.tanh(audio * (.15 / max(.002, np.sqrt(np.mean(audio**2)))))
    return audio, [[round(min((end-start)/RATE,max(0,t-start/RATE)), 4), p] for t,p in marks]


def timestamp(ms):
    return f'{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02}.{ms%1000:03}'


def beats(shot):
    """Split long captions at word starts, following the take's alignment."""
    text = shot['text']
    if len(text) <= CAPTION_WIDTH:
        return [(shot['sample'], text)]
    result = []
    offset = 0
    marks = shot['marks']
    # Production marks contain the original characters. On the local phoneme
    # clock the closest spoken phoneme approximates each new group of words.
    literal = ''.join(token for _,token in marks) == text
    while offset < len(text):
        remaining = len(text)-offset
        width = round(remaining / ((remaining+47)//48))
        end = len(text) if remaining <= CAPTION_WIDTH else text.rfind(' ',offset+1,offset+width+1)
        if end!=-1 and text[end:].strip() in ['?','!','.',':']:
            end=len(text)
        if end == -1:
            end = text.find(' ',offset)
            if end == -1:
                end = len(text)
        time = shot['sample']
        if offset:
            index = offset if literal else int(offset/len(text)*len(marks))
            time += round(marks[index][0]*RATE)
        result.append((time,text[offset:end]))
        offset = end+1
    return result


def captions(shots, timeline, end, folder):
    cues = []
    for shot in shots:
        if shot['kind'] == 'countdown':
            continue
        chunks = beats(shot)
        for i,(start,text) in enumerate(chunks):
            stop = chunks[i+1][0] if i+1<len(chunks) else shot['endSample']
            if stop <= start:
                raise ValueError('voice_alignment')
            cues.append((round(start/48), round(stop/48), text))
    origin = timeline['segments'][-1]['start_frame'] * TICK
    for cue in timeline['captions']:
        if cue['id'] in timeline['segments'][-1]['caption_ids']:
            cues.append((round((end-origin)/48)+cue['start_ms'],
                         round((end-origin)/48)+cue['end_ms'], cue['text']))
    for fmt in ['srt','vtt']:
        blocks = []
        for i,(start,stop,text) in enumerate(cues,1):
            times = timestamp(start) + ' --> ' + timestamp(stop)
            if fmt == 'srt':
                times = str(i)+'\n'+times.replace('.',',')
            blocks.append(times+'\n'+text)
        intro = '' if fmt == 'srt' else 'WEBVTT\n\n'
        (folder/f'episode.{fmt}').write_text(intro+'\n\n'.join(blocks)+'\n', encoding='utf8')


def assemble(plan, kit, timeline, folder):
    demo = local_voice() if plan['offline'] else None
    shots, takes = [], []
    now = 0
    for index,part in enumerate(plan['parts']):
        audio, marks = recording(part, demo, plan.get('speed',163))
        if not marks:
            raise ValueError('voice_alignment')
        length = len(audio)
        first = now
        wait = part['kind'] == 'question' and plan['rubric'] == 'defi'
        if wait:
            # Align the final voice sample on a frame boundary (padding in front).
            now += (-length) % TICK
        start = now
        now += length
        end = now
        if not wait:
            now += (-now) % TICK + 4*TICK
        shots.append(dict(kind=part['kind'], text=part['text'], gesture=part.get('gesture'), marks=marks, index=index,
                          chapter=part.get('chapter'),
                          sample=start,endSample=end, first=first//TICK, last=now//TICK))
        takes.append((start,audio))
        if wait:
            duration = timeline['answer_time_ms']*48
            shots.append(dict(kind='countdown',text=part['text'], marks=[],hold=beats(shots[-1])[-1][1],
                              sample=now,endSample=now+duration,first=now//TICK,last=(now+duration)//TICK))
            now += duration
        if now > RATE*(175 if plan.get('lesson') else 85):
            raise ValueError('episode_duration')
    captions(shots, timeline, now, folder)
    assets = timeline['assets']
    score = decode(kit/assets['score'],2).reshape(-1,2)
    foley = decode(kit/assets['foley'],2).reshape(-1,2)
    track = np.zeros((now,2),np.float32)
    envelope = np.ones(now,np.float32)
    for start,a in takes:
        track[start:start+len(a)] += a[:,None]
        envelope[start:start+len(a)] = .35
    if plan['music']:
        # Fade between repeated bars, and duck the bed during every spoken line.
        fade = 4800
        score[:fade] *= np.linspace(0,1,fade)[:,None]
        score[-fade:] *= np.linspace(1,0,fade)[:,None]
        duck = np.convolve(envelope[::48], np.ones(120)/120, mode='same')
        for s in range(0,now,len(score)-fade):
            clip = score[:now-s]
            track[s:s+len(clip)] += .48 * clip * np.repeat(duck,48)[s:s+len(clip),None]
    for shot in shots:
        # Low mechanical sound for the two clutch demonstrations only.
        # The same normalized clock controls the rotating shafts and loss of power.
        lesson=plan.get('lesson')
        if lesson in (2,3) and shot['gesture'] in ('route','repere'):
            begin=shot['first']*TICK
            n=shot['last']*TICK-begin
            u=np.arange(n)/n
            stall=lesson==3 and shot['index']<4
            progress=np.clip(u*(2.7 if stall else 1),0,1)
            pitch=84-48*progress if stall else 84-10*progress+16*progress**2
            phase=np.cumsum(pitch)*(2*np.pi/RATE)
            gain=np.minimum(np.minimum(u,1-u)*30,1)
            if stall:
                gain*=np.clip((.38-u)*14,0,1)
            engine=(np.sin(phase)+.35*np.sin(phase*2)+.18*np.sin(phase*4))*.025*gain
            track[begin:begin+n]+=engine[:,None]
        ticks = shot['kind']=='countdown'
        for i in range(4 if ticks else 1):
            pos = shot['first']*TICK+i*RATE
            j = round((3.49 if ticks else 0)*RATE)
            length = min(now-pos, round(.35*RATE))
            clip = foley[j:j+length].copy()
            clip[-320:] *= np.linspace(1,0,320)[:,None]
            track[pos:pos+length] += clip*(.65 if ticks else .16)
    track[-3200:] *= np.linspace(1,0,3200)[:,None]
    outro = decode(kit/timeline['embedded_outro'],2).reshape(-1,2)[:138*TICK]
    if len(outro) != 138*TICK:
        raise ValueError('outro_duration')
    with wave.open(str(folder/'mix.wav'),'wb') as f:
        f.setparams((2,2,RATE,0,'NONE',''))
        f.writeframes((track.clip(-.985,.985)*32767).astype('<i2').tobytes())
        f.writeframes((outro*32768).astype('<i2').tobytes())
    return shots
