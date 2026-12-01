"""Prepare the game's Mandarin poetry, word prompts and percussion samples.

Poetry uses Qwen3-TTS CustomVoice. Kokoro supplies the independent word prompts.
The static game plays the exported MP3 files.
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
POEM_OUT = ROOT / "assets/v4.7.2/audio/vivian"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()

NARRATOR = 'Vivian'
GUIDE = '你在安静的午后带一个小朋友念古诗。温和亲切，从容慢读。每句念成一个完整的意思，字音清楚，读到逗号稍停，读到句号多停一会儿。'
POEM_TAKES = {
    'goose': (314, '用清亮自然的普通话，给小朋友示范读一首诗。读到白鹅时语气里带着一点笑意。按句意连贯朗读，语速稍慢，逗号只作短短的停顿。'),
    'dawn': (314, GUIDE),
    'pond': (481, '用温暖、平常的普通话给一个孩子念诗，字音清楚，语速舒缓，词与词自然连起来。像在分享眼前的小发现，读出每句话的意思。'),
    'river': (314, GUIDE),
}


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


def generate_poetry(book, model):
    # Only the recording workstation loads the speech generator.
    import torch
    from qwen_tts import Qwen3TTSModel

    torch.set_num_threads(8)
    torch.set_num_interop_threads(1)
    narrator = Qwen3TTSModel.from_pretrained(
        str(model), device_map='cpu', dtype=torch.bfloat16, attn_implementation='sdpa')
    for slug, poem in book.items():
        seed, direction = POEM_TAKES[slug]
        torch.manual_seed(seed)
        lines = poem['lines']
        text = '\n'.join(lines)
        if slug == 'goose':
            # Read each pair in one breath, retaining the three commas of the opening line.
            text = ''.join(lines[:2]) + '\n' + ''.join(lines[2:])
        recordings, rate = narrator.generate_custom_voice(
            text=text, language='Chinese', speaker=NARRATOR, instruct=direction,
            non_streaming_mode=True, temperature=.8, max_new_tokens=460)
        yield slug, recordings[0], rate


def load_poetry(book, folder):
    for slug in book:
        path = folder / f'{slug}.wav'
        raw = subprocess.check_output([FFMPEG, '-v', 'error', '-i', str(path), '-ac', '1',
                                       '-ar', '24000', '-f', 'f32le', '-'])
        yield slug, np.frombuffer(raw, dtype='<f4'), 24000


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


def master_poem(samples, rate):
    # A single gain adjustment preserves the narrator's phrasing and dynamics within the poem.
    wave, _ = edges(np.asarray(samples, dtype='float32'), rate, .20, .48)
    block = rate // 50
    frames = wave[:len(wave) // block * block].reshape(-1, block)
    rms = np.sqrt(np.mean(frames ** 2, axis=1))
    audible = rms[rms > np.max(rms) * .055]
    wave *= min(.91 / np.max(np.abs(wave)), .13 / np.sqrt(np.mean(audible ** 2)))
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


def poems(book, model, asr_dir, tmp, takes=None):
    source = load_poetry(book, takes) if takes else generate_poetry(book, model)
    asr = so.OfflineRecognizer.from_sense_voice(model=str(asr_dir / 'model.int8.onnx'),
                                                tokens=str(asr_dir / 'tokens.txt'),
                                                num_threads=3, language='zh', use_itn=False)
    catalog = {}
    for slug, samples, rate in source:
        lines = book[slug]['lines']
        master = master_poem(samples, rate)
        final = transcription(asr, master, rate)
        if ''.join(final.tokens) != characters(''.join(lines)):
            raise ValueError(f'Check the recording of {slug}: {final.text}')
        cuts, catalog[slug] = verse_boundaries(master, rate, final.timestamps, lines)
        encode(master, rate, slug + '-all', '96k', tmp)
        for index, (start, end) in enumerate(zip(cuts, cuts[1:]), 1):
            clip, _ = edges(master[start:end], rate, .14, .34)
            encode(clip, rate, f'{slug}-{index}', '96k', tmp)
        print(slug, final.text, round(len(master) / rate, 2), 's', flush=True)
    # Keep the last complete edition if any take or encoded clip fails its check.
    verify(book, asr_dir, tmp)
    POEM_OUT.mkdir(parents=True, exist_ok=True)
    for file in tmp.glob('*.mp3'):
        (POEM_OUT / file.name).write_bytes(file.read_bytes())
    timing_file = ROOT / 'poem-cues.js'
    existing = json.loads(timing_file.read_text('utf-8').split('=',1)[1].strip().rstrip(';')) if timing_file.exists() else {}
    timing_file.write_text('window.PrincessPoemCues = '+json.dumps({**existing,**catalog},separators=(',',':'))+';\n',encoding='utf8')


def prompts(voice, model, missing):
    baseline={Path(f).stem for f in json.loads((ROOT/'assets/v4.6/media.json').read_text('utf8'))['primerAudio']}
    studio_keys={Path(f).stem for f in json.loads((ROOT/'assets/v4.7/media.json').read_text('utf8'))['primerAudio']}
    tts = make_tts(model,model/'lexicon-zh.txt')
    for key,line in voice.items():
        folder=OUT if key in studio_keys else ROOT/'assets/v4.8/audio'
        if key in baseline or (missing and (folder/(key+'.mp3')).exists()):
            continue
        folder.mkdir(parents=True,exist_ok=True)
        result = tts.generate(line.replace('“','').replace('”',''),sid=3,speed=.89)
        s,rate = np.asarray(result.samples), result.sample_rate
        s *= min(.79/np.max(np.abs(s)),.14/max(.001,np.sqrt(np.mean(s**2))))
        s,_ = edges(s,rate,.12,.22)
        encode(s,rate,key,folder=folder)
    print("Word recordings ready",flush=True)


def excerpt_similarity(master, clip):
    # Compare the voiced span so different amounts of leading/trailing silence are harmless.
    active = np.flatnonzero(np.abs(clip) > .024 * np.max(np.abs(clip)))
    if not active.size:
        return 0.
    phrase = clip[active[0]:active[-1]+1]
    if len(phrase) > len(master):
        return 0.
    # All possible alignments in one convolution, normalised for the local signal level.
    length = 1 << (len(master) + len(phrase) - 2).bit_length()
    spectrum = np.fft.rfft(master, length) * np.fft.rfft(phrase[::-1], length)
    matches = np.fft.irfft(spectrum, length)[len(phrase)-1:len(master)]
    energy = np.concatenate(([0.], np.cumsum(master**2, dtype=np.float64)))
    windows = energy[len(phrase):] - energy[:-len(phrase)]
    norms = np.sqrt(np.maximum(windows, 0) * np.dot(phrase, phrase))
    return float(np.max(matches / np.maximum(norms, 1e-9)))


def verify(book, asr_dir, folder=POEM_OUT):
    rec = so.OfflineRecognizer.from_sense_voice(model=str(asr_dir / 'model.int8.onnx'),
                                                tokens=str(asr_dir / 'tokens.txt'),
                                                num_threads=3, language='zh', use_itn=False)
    mismatches = []
    for key, poem in book.items():
        lines = poem['lines']
        master = None
        for take, text in [('all', ''.join(lines)), *enumerate(lines, 1)]:
            filename = f'{key}-{take}.mp3'
            raw = subprocess.check_output([FFMPEG, '-v', 'error', '-i', str(folder / filename),
                                           '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'])
            samples = np.frombuffer(raw, dtype='<f4')
            read = transcription(rec, samples, 16000)
            expected = characters(text)
            if read.text != expected:
                mismatches.append((filename, expected, read.text))
            if take == 'all':
                master = samples
            elif excerpt_similarity(master, samples) < .90:
                mismatches.append((filename, 'line from its whole recording', 'different waveform'))
    if mismatches:
        raise ValueError(f'Check the encoded readings: {mismatches}')
    print('Verified the text and matching verse excerpts for', len(book), 'whole recordings.')


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('model',type=Path,help='Qwen3-TTS CustomVoice for poetry, Kokoro for word prompts')
    parser.add_argument('asr',type=Path)
    parser.add_argument('--only',choices=['poems','prompts','instruments','verify'])
    parser.add_argument('--poetry-model', type=Path, help='Separate Qwen3-TTS directory when also recording word prompts')
    parser.add_argument('--takes', type=Path, help='Master four recorded WAV files named goose, dawn, pond and river')
    parser.add_argument('--missing',action='store_true',help='Only record new word cues that have no MP3 yet')
    args=parser.parse_args()
    OUT.mkdir(parents=True,exist_ok=True)
    source="global.window={};require('./playbook-data');require('./primer-data');console.log(JSON.stringify([window.PrincessPlaybook.poems,window.PrincessPrimer.voice]));"
    book,voice=json.loads(subprocess.check_output(['node','-e',source],cwd=ROOT))
    book={key:value for key,value in book.items() if key in POEM_TAKES}
    if args.only in (None,'instruments'):
        percussion()
    if args.only in (None,'poems'):
        with tempfile.TemporaryDirectory() as tmp:
            poems(book, (args.poetry_model or args.model).resolve(), args.asr.resolve(), Path(tmp), args.takes)
    if args.only in (None,'prompts'):
        prompts(voice,args.model.resolve(),args.missing)
    if args.only=='verify':
        verify(book,args.asr.resolve())
