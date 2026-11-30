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
POEM_OUT = ROOT / "assets/v4.7.1/audio"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()


def encode(samples, rate, filename, bitrate="64k", folder=OUT):
    subprocess.run([FFMPEG, "-hide_banner", "-loglevel", "error", "-y", "-f", "f32le",
                    "-ar", str(rate), "-ac", "1", "-i", "pipe:0", "-c:a", "libmp3lame",
                    "-b:a", bitrate, str(folder / (filename + ".mp3"))],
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


def make_tts(model, lexicon, weights='model.int8.onnx'):
    voice = so.OfflineTtsKokoroModelConfig(model=str(model/weights), voices=str(model/'voices.bin'),
        tokens=str(model/'tokens.txt'), lexicon=str(lexicon), data_dir=str(model/'espeak-ng-data'), dict_dir=str(model/'dict'), lang='zh')
    return so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=voice,num_threads=4),
                                            max_num_sentences=1,silence_scale=.7))


def poetry_voice(book, model, tmp):
    text = ''.join(''.join(poem['lines']) for poem in book.values())
    entries = (model / 'lexicon-zh.txt').read_text('utf8').splitlines()
    lexicon = {}
    for entry in entries:
        tokens = entry.split()
        if tokens and tokens[0] in text:
            lexicon[tokens[0]] = tokens[1:]
    # These are Kokoro's Mandarin phoneme tokens. Phrase entries take precedence over individual characters.
    chosen = {'曲': 'ㄑ ㄩ 1', '觉': 'ㄐ 月 2', '处': 'ㄔ ㄨ 4', '少': 'ㄕ ㄠ 3', '荷': 'ㄏ ㄜ 2',
              '露': 'ㄌ ㄨ 4', '角': 'ㄐ 要 3', '头': 'ㄊ ㄡ 2', '间': 'ㄐ 言 1'}
    lexicon.update({word: phones.split() for word, phones in chosen.items()})
    for pair in ['曲项', '不觉', '处处', '多少', '小荷', '才露', '尖角', '上头', '叶间', '田田', '尖尖']:
        lexicon[pair] = lexicon[pair[0]] + lexicon[pair[1]]
    for pair in ['早有', '可采']:
        lexicon[pair] = lexicon[pair[0]][:-1] + ['2'] + lexicon[pair[1]]
    lexfile = tmp / 'poetry.txt'
    lexfile.write_text(''.join(f"{word} {' '.join(phones)}\n" for word, phones in lexicon.items()), encoding='utf8')
    return make_tts(model, lexfile, 'model.onnx')


def characters(text):
    return re.sub(r'[^\u4e00-\u9fff]', '', text)


def transcription(rec, samples, rate):
    stream = rec.create_stream()
    stream.accept_waveform(rate, np.asarray(samples, dtype='float32'))
    rec.decode_stream(stream)
    return stream.result


def quiet_point(wave, rate, previous, following):
    # Token timestamps fall inside the syllables. Make edits at the intervening energy minimum.
    start = round((previous + .09) * rate)
    end = round((following - .055) * rate)
    if end <= start:
        raise ValueError('Cannot separate the two syllables cleanly')
    width = round(.012 * rate)
    places = np.arange(start, end + 1, max(1, rate // 250))
    energy = np.array([np.mean(wave[k-width:k+width] ** 2) for k in places])
    silence_tiebreak = 1e-8 * abs(places - (start + end) / 2) / (end - start)
    return int(places[np.argmin(energy + silence_tiebreak)])


def master_poem(samples, rate, slug, times):
    wave = np.array(samples, dtype='float32', copy=True)
    if slug == 'goose':
        # An unbroken run of three é vowels can give the middle one a consonant-like onset.
        # Echo the clean opening call once, then use the final call's own inflection.
        cuts = [0] + [quiet_point(wave, rate, times[i-1], times[i]) for i in (1, 2, 3)]
        first, _ = edges(wave[:cuts[1]], rate, .02, .035)
        last, _ = edges(wave[cuts[2]:cuts[3]], rate, .02, .035)
        short_gap = np.zeros(round(rate * .26), dtype='float32')
        breath = np.zeros(round(rate * .40), dtype='float32')
        wave = np.concatenate([first, short_gap, first, short_gap, last, breath, wave[cuts[3]:]])
    # WSOLA slows the spoken syllables while preserving pitch. The light presence lift helps consonants.
    filters = 'highpass=f=58,equalizer=f=2700:t=q:w=0.8:g=1.3,atempo=0.78'
    raw = subprocess.check_output([FFMPEG, '-v', 'error', '-f', 'f32le', '-ar', str(rate), '-ac', '1',
                                   '-i', 'pipe:0', '-af', filters, '-f', 'f32le', 'pipe:1'],
                                  input=wave.astype('<f4').tobytes())
    wave, _ = edges(np.frombuffer(raw, dtype='<f4'), rate, .25, .55)
    block = rate // 50
    frames = wave[:len(wave) // block * block].reshape(-1, block)
    rms = np.sqrt(np.mean(frames ** 2, axis=1))
    audible = rms[rms > np.max(rms) * .055]
    wave *= min(.85 / np.max(np.abs(wave)), .13 / np.sqrt(np.mean(audible ** 2)))
    return wave


def verse_boundaries(wave, rate, times, lines):
    cuts, cues, position = [0], [0.], 0
    hop = rate // 100
    threshold = (.014 * np.max(np.abs(wave))) ** 2
    for line in lines[:-1]:
        position += len(characters(line))
        cut = quiet_point(wave, rate, times[position-1], times[position])
        cuts.append(cut)
        end = round(times[position] * rate)
        start = cut + (end - cut) % hop
        frames = wave[start:end].reshape(-1, hop)
        attack = np.flatnonzero(np.mean(frames ** 2, axis=1) > threshold)
        onset = (start + attack[0] * hop) / rate if attack.size else times[position] - .14
        cues.append(round(float(max(cut / rate, onset - .035)), 3))
    return cuts + [len(wave)], cues


def poems(book, model, asr_dir, tmp):
    tts = poetry_voice(book, model, tmp)
    asr = so.OfflineRecognizer.from_sense_voice(model=str(asr_dir / 'model.int8.onnx'),
                                                tokens=str(asr_dir / 'tokens.txt'),
                                                num_threads=3, language='zh', use_itn=False)
    catalog = {}
    for slug, poem in book.items():
        lines = poem['lines']
        spoken = ''.join(lines).replace('鹅，曲', '鹅。曲')
        result = tts.generate(spoken, sid=3, speed=.84)
        rate = result.sample_rate
        original = np.asarray(result.samples)
        first = transcription(asr, original, rate)
        expected = characters(spoken)
        if ''.join(first.tokens) != expected:
            raise ValueError(f'Check the take for {slug}: {first.text}')
        master = master_poem(original, rate, slug, first.timestamps)
        final = transcription(asr, master, rate)
        if ''.join(final.tokens) != expected:
            raise ValueError(f'Check the slow reading of {slug}: {final.text}')
        cuts, catalog[slug] = verse_boundaries(master, rate, final.timestamps, lines)
        encode(master, rate, slug + '-all', '96k', tmp)
        for index, (start, end) in enumerate(zip(cuts, cuts[1:]), 1):
            clip, _ = edges(master[start:end], rate, .17, .36)
            encode(clip, rate, f'{slug}-{index}', '96k', tmp)
        print(slug, final.text, round(len(master) / rate, 2), 's', flush=True)
    # Keep the last complete edition if any take or encoded clip fails its check.
    verify(book, asr_dir, tmp)
    POEM_OUT.mkdir(parents=True, exist_ok=True)
    for file in tmp.glob('*.mp3'):
        (POEM_OUT / file.name).write_bytes(file.read_bytes())
    cues = json.dumps(catalog, separators=(',', ':'))
    (ROOT / 'poem-cues.js').write_text(f'window.PrincessPoemCues = {cues};\n', encoding='utf8')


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


def verify(book, asr_dir, folder=POEM_OUT):
    rec = so.OfflineRecognizer.from_sense_voice(model=str(asr_dir / 'model.int8.onnx'),
                                                tokens=str(asr_dir / 'tokens.txt'),
                                                num_threads=3, language='zh', use_itn=False)
    mismatches = []
    for key, poem in book.items():
        lines = poem['lines']
        for take, text in [('all', ''.join(lines)), *enumerate(lines, 1)]:
            filename = f'{key}-{take}.mp3'
            raw = subprocess.check_output([FFMPEG, '-v', 'error', '-i', str(folder / filename),
                                           '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'])
            read = transcription(rec, np.frombuffer(raw, dtype='<f4'), 16000)
            expected = characters(text)
            if read.text != expected:
                mismatches.append((filename, expected, read.text))
    if mismatches:
        raise ValueError(f'Check the encoded readings: {mismatches}')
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
