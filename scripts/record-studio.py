"""Build continuous Mandarin readings, new word prompts and real percussion samples.

Run with extracted Kokoro zh v1.1 and SenseVoice model directories, respectively.
Development dependencies: numpy, sherpa-onnx, imageio-ffmpeg and Node.js.
"""
import argparse
import json
import re
import subprocess
import tempfile
from pathlib import Path

import imageio_ffmpeg
import numpy as np
import sherpa_onnx as so

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets/v4.7/audio"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()


def encode(samples, rate, filename, bitrate="64k"):
    subprocess.run([FFMPEG, "-hide_banner", "-loglevel", "error", "-y", "-f", "f32le",
                    "-ar", str(rate), "-ac", "1", "-i", "pipe:0", "-c:a", "libmp3lame",
                    "-b:a", bitrate, str(OUT / (filename + ".mp3"))],
                   input=np.asarray(samples, dtype="<f4").tobytes(), check=True)


def edges(samples, rate, head=.20, tail=.55):
    peak = np.max(np.abs(samples))
    if peak < .005:
        raise ValueError("Silent recording")
    active = np.flatnonzero(np.abs(samples) > peak * .012)
    left = max(0, active[0] - round(.045 * rate))
    right = min(len(samples), active[-1] + round(.095 * rate))
    s = samples[left:right].copy()
    ramp = min(round(.012 * rate), len(s)//2)
    s[:ramp] *= np.linspace(0, 1, ramp)
    s[-ramp:] *= np.linspace(1, 0, ramp)
    padding = round(head * rate)
    return np.pad(s, (padding, round(tail * rate))), (padding - left) / rate


def percussion():
    for name, limit, release, peak in [('drum', 1.2, .18, .78), ('bell', 2.3, .65, .55), ('sticks', .75, .12, .71)]:
        raw = subprocess.check_output([FFMPEG, "-v", "error", "-i", str(OUT.parent / "instruments" / (name+".wav")),
                                       "-ac", "1", "-ar", "44100", "-f", "f32le", "-"])
        rate = 44100
        s = np.frombuffer(raw, dtype="<f4")
        onset = np.flatnonzero(np.abs(s) > np.max(np.abs(s)) * .012)[0]
        start = max(0, onset - round(.003 * rate))
        s = s[start:start+round(limit*rate)].copy()
        s *= peak / np.max(np.abs(s))
        n = min(len(s), round(release*rate))
        s[-n:] *= np.linspace(1, 0, n) ** 2
        encode(s, rate, name, "96k")


def make_tts(model, lexicon):
    voice = so.OfflineTtsKokoroModelConfig(model=str(model/'model.int8.onnx'), voices=str(model/'voices.bin'),
        tokens=str(model/'tokens.txt'), lexicon=str(lexicon), data_dir=str(model/'espeak-ng-data'), dict_dir=str(model/'dict'), lang='zh')
    return so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=voice,num_threads=4),
                                            max_num_sentences=1,silence_scale=.7))


def poems(book, model, asr_dir, tmp):
    text = ''.join(''.join(p['lines']) for p in book.values())
    lex = {s.split()[0]:s.split()[1:] for s in (model/'lexicon-zh.txt').read_text('utf8').splitlines() if s and s.split()[0] in text}
    lex.update({'处处':lex['处']*2, '上头':lex['上']+lex['头'], '早有':lex['早'][:-1]+['2']+lex['有'],
                '可采':lex['可'][:-1]+['2']+lex['采']})
    lexfile = tmp/'poetry.txt'
    lexfile.write_text(''.join(k+' '+' '.join(v)+'\n' for k,v in lex.items()),encoding='utf8')
    tts = make_tts(model, lexfile)
    asr = so.OfflineRecognizer.from_sense_voice(model=str(asr_dir/'model.int8.onnx'),tokens=str(asr_dir/'tokens.txt'),
                                                num_threads=3,language='zh',use_itn=False)
    catalog = {}
    for slug,poem in book.items():
        lines = poem['lines']
        spoken = ''.join(lines)
        if slug == 'goose':
            spoken = spoken.replace('鹅，曲', '鹅。曲')
        # The slightly quicker cadence keeps the repeated five-character lines of 江南 clearly articulated.
        result = tts.generate(spoken,sid=3,speed=.88 if slug=='river' else .85)
        wave,rate = np.asarray(result.samples),result.sample_rate
        wave *= min(.82/np.max(np.abs(wave)), .14/max(.001,np.sqrt(np.mean(wave**2))))
        stream=asr.create_stream()
        stream.accept_waveform(rate,wave)
        asr.decode_stream(stream)
        expected = re.sub(r'[^\u4e00-\u9fff]', '', spoken)
        read = stream.result
        if ''.join(read.tokens) != expected:
            raise ValueError(f"Check {slug}: {read.text} / {expected}")
        segment = [0]
        cues = [0.]
        pos = 0
        for line in lines[:-1]:
            pos += len(re.sub(r'[^\u4e00-\u9fff]', '', line))
            # ASR timestamps are token centres. Cut in the quietest 32 ms before the next onset.
            lo = round((read.timestamps[pos-1]+.12)*rate)
            hi = round((read.timestamps[pos]-.035)*rate)
            span = round(.016*rate)
            candidates = range(lo, max(lo+1,hi),max(1,round(.005*rate)))
            middle = (lo+hi)/2
            cut = min(candidates,key=lambda k: np.mean(wave[k-span:k+span]**2)+1e-8*abs(k-middle)/(hi-lo+1))
            segment.append(cut)
            cues.append(max(cut/rate, read.timestamps[pos]-.14))
        segment.append(len(wave))
        master, shift = edges(wave,rate)
        encode(master,rate,slug+'-all')
        catalog[slug]=[0]+[round(t+shift,3) for t in cues[1:]]
        for i,(a,b) in enumerate(zip(segment,segment[1:]),1):
            clip,_=edges(wave[a:b],rate,.14,.35)
            encode(clip,rate,slug+'-'+str(i))
        print(slug, read.text, catalog[slug],round(len(master)/rate,2),'s',flush=True)
    (ROOT/'poem-cues.js').write_text('window.PrincessPoemCues = '+json.dumps(catalog, separators=(',',':'))+';\n',encoding='utf8')


def prompts(voice, model, missing):
    baseline={Path(f).stem for f in json.loads((ROOT/'assets/v4.6/media.json').read_text('utf8'))['primerAudio']}
    tts = make_tts(model,model/'lexicon-zh.txt')
    for key,line in voice.items():
        if key in baseline or (missing and (OUT/(key+'.mp3')).exists()):
            continue
        result = tts.generate(line.replace('“','').replace('”',''),sid=3,speed=.89)
        s,rate = np.asarray(result.samples), result.sample_rate
        s *= min(.79/np.max(np.abs(s)),.14/max(.001,np.sqrt(np.mean(s**2))))
        s,_ = edges(s,rate,.12,.22)
        encode(s,rate,key)
    print("Word recordings ready",flush=True)


def verify(book, asr_dir):
    rec=so.OfflineRecognizer.from_sense_voice(model=str(asr_dir/'model.int8.onnx'),tokens=str(asr_dir/'tokens.txt'),
                                              num_threads=3,language='zh',use_itn=False)
    mismatches=[]
    for key,p in book.items():
        for take,text in [('all',''.join(p['lines'])),*enumerate(p['lines'],1)]:
            filename=f'{key}-{take}.mp3'
            raw=subprocess.check_output([FFMPEG,'-v','error','-i',str(OUT/filename),'-ac','1','-ar','16000','-f','f32le','-'])
            stream=rec.create_stream();stream.accept_waveform(16000,np.frombuffer(raw,dtype='<f4'));rec.decode_stream(stream)
            expected=re.sub(r'[^\u4e00-\u9fff]','',text)
            if stream.result.text!=expected:mismatches.append((filename,expected,stream.result.text))
    if mismatches:raise ValueError(f"Check the encoded readings: {mismatches}")
    print("All four continuous recordings and their 19 line clips transcribed as written.")


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('model',type=Path)
    parser.add_argument('asr',type=Path)
    parser.add_argument('--only',choices=['poems','prompts','instruments','verify'])
    parser.add_argument('--missing',action='store_true',help='Only record new word cues that have no MP3 yet')
    args=parser.parse_args()
    OUT.mkdir(parents=True,exist_ok=True)
    source="global.window={};require('./playbook-data');require('./primer-data');console.log(JSON.stringify([window.PrincessPlaybook.poems,window.PrincessPrimer.voice]));"
    book,voice=json.loads(subprocess.check_output(['node','-e',source],cwd=ROOT))
    if args.only in (None,'instruments'):
        percussion()
    if args.only in (None,'poems'):
        with tempfile.TemporaryDirectory() as tmp:
            poems(book,args.model.resolve(),args.asr.resolve(),Path(tmp))
    if args.only in (None,'prompts'):
        prompts(voice,args.model.resolve(),args.missing)
    if args.only=='verify':
        verify(book,args.asr.resolve())
