"""Render the wardrobe's three instrumental pieces from pinned CC0 recordings.

    python scripts/prepare-background-music.py --cache .local/v412/music/samples

Requires numpy, scipy and imageio-ffmpeg on the production computer. Players receive MP3s.
"""
import argparse
import filecmp
from functools import lru_cache
from pathlib import Path
import re
import subprocess
import tempfile
import urllib.parse
import urllib.request
import warnings

import imageio_ffmpeg
import numpy as np
from scipy import signal
from scipy.io import wavfile


ROOT = Path(__file__).resolve().parents[1]
SAMPLE_REV = 'c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e'
SAMPLE_URL = 'https://raw.githubusercontent.com/sgossner/VCSL/' + SAMPLE_REV + '/'
GUZHENG_URL = ('https://raw.githubusercontent.com/sparklecatta-lang/XSXB-Band-Samples/'
               '4ce222ecff5f6f1e38470b1e8b22eb31b1a3a040/samples/')
RATE = 32000
FOLDERS = {
    'guzheng': 'guzheng',
    'harp': 'Chordophones/Composite Chordophones/Concert Harp',
    'recorder': 'Aerophones/Edge-blown Aerophones/Baroque Tenor Recorder/Sustain',
}

# Scientific pitch notation. The recorder producer names middle C "C3"; the
# harp producer names it "C4". The guzheng collection gives MIDI note numbers.
SOURCES = {
    'guzheng': [(note, f'guzheng-{note}-v1-rr{2 if note == 65 else 1}.flac')
                for note in [55,57,60,62,65,67,72,74]],
    'harp': [(38,'KSHarp_D2_mf1.wav'),(45,'KSHarp_A2_mf1.wav'),(52,'KSHarp_E3_mf1.wav'),
             (55,'KSHarp_G3_mf1.wav'),(59,'KSHarp_B3_mf1.wav'),(62,'KSHarp_D4_mf1.wav'),
             (65,'KSHarp_F4_mf1.wav'),(69,'KSHarp_A4_mf1.wav'),(72,'KSHarp_C5_mf1.wav'),
             (76,'KSHarp_E5_mf1.wav')],
    'recorder': [(60,'TenRecorder_Sus_C3_rr1_Main.wav'),(62,'TenRecorder_Sus_D3_rr1_Main.wav'),
                 (64,'TenRecorder_Sus_E3_rr1_Main.wav'),(66,'TenRecorder_Sus_F#3_rr1_Main.wav'),
                 (68,'TenRecorder_Sus_G#3_rr1_Main.wav'),(70,'TenRecorder_Sus_A#3_rr1_Main.wav'),
                 (72,'TenRecorder_Sus_C4_rr1_Main.wav'),(74,'TenRecorder_Sus_D4_rr1_Main.wav')],
}


def midi(note):
    name, accidental, octave = re.fullmatch(r'([A-G])([#b]?)(\d)', note).groups()
    return 12 * (int(octave)+1) + {'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}[name] + {'#':1,'b':-1,'':0}[accidental]


# Each pair is one measure. The first column is the accompaniment (root, fifth,
# upper note); the second holds the melody and rests, with durations in beats.
FLOWER = [
    ('D3 A3 F#4','r:2 A4:.5 B4:.5 D5:1'),
    ('G3 D4 B4','B4:1 A4:1 r:2'),
    ('D3 A3 F#4','F#4:1 A4:.5 B4:.5 A4:1 F#4:1'),
    ('A2 E3 A3','E4:1.5 F#4:.5 D4:1 r:1'),
    ('B2 F#3 A3','D4:.5 E4:.5 F#4:1 A4:1 B4:1'),
    ('G3 D4 B4','A4:2 F#4:1 r:1'),
    ('D3 A3 D4','F#4:1 A4:.5 B4:.5 D5:1 B4:1'),
    ('B2 F#3 D4','A4:1.5 F#4:.5 E4:1 r:1'),
    ('G3 D4 B4','D4:1 E4:1 B3:.5 D4:.5 E4:1'),
    ('A2 E3 A3','F#4:2 E4:1 r:1'),
    ('B2 F#3 D4','B4:1 D5:1 E5:.5 D5:.5 B4:1'),
    ('G3 D4 B4','A4:1 B4:1 F#4:1 r:1'),
    ('D3 A3 F#4','A4:.5 B4:.5 D5:2 A4:1'),
    ('A2 E3 A3','E4:1.5 F#4:.5 E4:1 r:1'),
    ('G3 D4 B4','F#4:1 A4:.5 B4:.5 A4:1 F#4:1'),
    ('B2 F#3 D4','D4:.5 E4:.5 F#4:2 r:1'),
    ('A2 E3 A3','A4:1 F#4:1 E4:1 B3:1'),
    ('D3 A3 F#4','D4:2 r:2'),
]
WILLOW = [
    ('D3 A3 F4','r:3'), ('F3 C4 A4','r:2 A4:1'),
    ('D3 A3 F4','D4:1 F4:1 G4:1'), ('C3 G3 E4','A4:2 G4:.5 F4:.5'),
    ('Bb2 F3 D4','F4:1 D4:1 r:1'), ('D3 A3 F4','A4:2 r:1'),
    ('F3 C4 A4','A4:1 C5:1 A4:1'), ('C3 G3 E4','G4:1.5 F4:.5 D4:1'),
    ('G3 D4 Bb4','F4:.5 G4:.5 A4:1 G4:1'), ('D3 A3 F4','D4:2 r:1'),
    ('Bb2 F3 D4','F4:1 A4:1 C5:1'), ('F3 C4 A4','D5:1.5 C5:.5 A4:1'),
    ('G3 D4 Bb4','G4:2 F4:1'), ('A2 E3 A3','E4:1 D4:1 r:1'),
    ('D3 A3 F4','D4:1 F4:1 G4:1'), ('C3 G3 E4','A4:1 G4:.5 F4:.5 D4:1'),
    ('Bb2 F3 D4','F4:1 G4:1 A4:1'), ('F3 C4 A4','C5:2 r:1'),
    ('G3 D4 Bb4','G4:1 F4:1 D4:1'), ('A2 E3 A3','E4:2 r:1'),
    ('D3 A3 F4','D4:2.5 r:.5'), ('D3 A3 D4','r:3'),
]
STAR = [
    ('C3 G3 E4','r:2 E4:1 G4:1'), ('F3 C4 A4','A4:1 G4:1 r:2'),
    ('C3 G3 E4','C4:1 C4:1 G4:1 G4:1'), ('F3 C4 A4','A4:1 A4:1 G4:2'),
    ('F3 C4 A4','F4:1 F4:1 E4:1 E4:1'), ('G2 D3 G3','D4:1 D4:1 C4:2'),
    ('C3 G3 E4','G4:1 G4:1 F4:1 F4:1'), ('G2 D3 B3','E4:1 E4:1 D4:2'),
    ('C3 G3 E4','G4:1 G4:1 F4:1 F4:1'), ('G2 D3 B3','E4:1 E4:1 D4:2'),
    ('C3 G3 E4','C4:1 C4:1 G4:1 G4:1'), ('F3 C4 A4','A4:1 A4:1 G4:2'),
    ('F3 C4 A4','F4:1 F4:1 E4:1 E4:1'), ('G2 D3 G3','D4:1 D4:1 C4:2'),
    ('F3 C4 A4','G4:.5 E4:.5 F4:1 E4:1 D4:1'), ('C3 G3 E4','C4:2 r:2'),
]


def instrument_bank(cache):
    @lru_cache(maxsize=None)
    def sample(instrument, root, name):
        path = cache/FOLDERS[instrument]/name
        if not path.exists():
            host = GUZHENG_URL if instrument == 'guzheng' else SAMPLE_URL
            url = host + urllib.parse.quote(FOLDERS[instrument]+'/'+name)
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_bytes(urllib.request.urlopen(url,timeout=60).read())
        if instrument == 'guzheng':
            decoder = [imageio_ffmpeg.get_ffmpeg_exe(), '-loglevel', 'error', '-i', str(path),
                       '-ar', str(RATE), '-ac', '1', '-f', 'f32le', 'pipe:1']
            rate, data = RATE, np.frombuffer(subprocess.check_output(decoder), dtype='<f4')
        else:
            with warnings.catch_warnings():
                warnings.simplefilter('ignore', wavfile.WavFileWarning)
                rate,data = wavfile.read(path)
        if data.ndim == 2:
            data = data.astype('float64').mean(axis=1)
        data = data.astype('float64')
        data /= np.abs(data).max()
        # Retain the acoustic attack while removing different amounts of mic lead-in.
        attack = np.flatnonzero(np.abs(data)>.012)[0]
        data = data[max(0,attack-round(rate*.008)):]
        data = signal.resample_poly(data,RATE,np.int64(rate))
        reference = 440*2**((root-69)/12)
        tone = data[int(.19*RATE):int(.58*RATE)].copy()
        tone *= np.hanning(len(tone))
        spectrum = np.abs(np.fft.rfft(tone,65536))
        lower = int(reference*.969*65536/RATE)
        upper = round(reference*1.032*65536/RATE)+1
        peak = lower+np.argmax(spectrum[lower:upper])
        actual = 69+12*np.log2((peak*RATE/65536)/440)
        rms = np.sqrt(np.mean(data[int(.065*RATE):int(.42*RATE)]**2))
        data *= .18/max(rms,.028)
        return data, actual

    @lru_cache(maxsize=None)
    def pitched(instrument, pitch):
        root,name = min(SOURCES[instrument], key=lambda s:abs(pitch-s[0]))
        source, actual = sample(instrument,root,name)
        step = 2**((pitch-actual)/12)
        return np.interp(np.arange(0,len(source)-1,step),np.arange(len(source)),source)
    return pitched


def render(cache, title, score, bpm, beats, lead):
    beat = 60/bpm
    bar_seconds = [beats*beat*(1+(.022 if i%4==3 else -.005)) for i in range(len(score))]
    bar_start = np.cumsum([0]+bar_seconds[:-1])+.09
    duration = sum(bar_seconds)+.12
    mix = np.zeros((round((duration+2)*RATE),2),dtype=np.float64)
    rng = np.random.default_rng(412)
    bank = instrument_bank(cache)

    def play(instrument, note, start, hold, level, pan):
        samples = bank(instrument,midi(note))
        release = .12 if instrument=='recorder' else .66
        count = min(len(samples),int((hold+release)*RATE))
        sound = samples[:count].copy()
        fall = min(int(hold*RATE),count)
        sound[fall:] *= np.cos(np.linspace(0,np.pi/2,count-fall))**2
        attack = min(count,round((.028 if instrument=='recorder' else .004)*RATE))
        sound[:attack] *= np.sin(np.linspace(0,np.pi/2,attack))**2
        sound *= level*rng.uniform(.94,1.06)
        pos = max(0,round((start+rng.uniform(-.010,.010))*RATE))
        count = min(count,len(mix)-pos)
        mix[pos:pos+count,0] += sound[:count] * np.cos(pan*np.pi/2)
        mix[pos:pos+count,1] += sound[:count] * np.sin(pan*np.pi/2)

    for i,(voicing,melody) in enumerate(score):
        t = bar_start[i]
        pace = bar_seconds[i]/beats
        root,fifth,upper = voicing.split()
        pulse = .14 if title=='little-star' else .18
        play('harp',root,t,2.7*pace,pulse,.38)
        play('harp',fifth,t+pace*(1 if beats==3 else 1.5),1.35*pace,pulse*.76,.42)
        if i%4!=3:
            play('harp',upper,t+pace*(2 if beats==3 else 2.55),.8*pace,pulse*.59,.59)
        # Short answers between the woodwind phrases, as a plucked string player would play.
        if title=='willow-boat' and (i in (0,1,3,5,9,13,17,19,21)):
            play('guzheng',upper,t+.12*pace,1.2*pace,.19,.66)
            if i%2:
                play('guzheng',fifth,t+1.72*pace,1.2*pace,.13,.61)
        cursor = 0.
        phrase = [.96,1.03,.99,.88][i%4]
        for event in melody.split():
            note,value = event.split(':')
            value = float(value)
            if note!='r':
                hold = value*pace*(.83 if lead=='recorder' else .96)
                if value<1:hold *= .96
                play(lead,note,t+cursor*pace,hold,(.56 if lead=='recorder' else .66)*phrase,.51)
            cursor += value
        assert abs(cursor-beats)<1e-6,(title,i,melody)
    # Quiet, diffuse early room reflections. Keep the centre image stable on phone speakers.
    direct = mix.copy()
    for delay,gain in [(.031,.075),(.047,.062),(.077,.041),(.104,.031),(.146,.021),(.203,.014)]:
        n = round(delay*RATE)
        mix[n:] += gain*direct[:-n,::-1]
    mix = signal.sosfilt(signal.butter(2,[54,6200],fs=RATE,btype='bandpass',output='sos'),mix,axis=0)
    mix = mix[:round(duration*RATE)]
    tail = round(.65*RATE)
    mix[-tail:] *= np.cos(np.linspace(0,np.pi/2,tail))[:,None]**2
    return mix.astype('<f4')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, required=True)
    args = parser.parse_args()
    target = ROOT/'assets/v4.12/music'
    target.mkdir(parents=True, exist_ok=True)
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    scores = [
        ('flower-window', FLOWER, 78, 4, 'guzheng'),
        ('willow-boat', WILLOW, 72, 3, 'recorder'),
        ('little-star', STAR, 68, 4, 'harp'),
    ]
    staging_root = ROOT/'.local'
    staging_root.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=staging_root, prefix='wardrobe-music-') as staging:
        for slug, score, bpm, meter, lead in scores:
            mix = render(args.cache, slug, score, bpm, meter, lead)
            rendered = Path(staging)/(slug+'.mp3')
            # Set a quiet level inside the recording, including for hardware-only volume controls.
            options = [
                ffmpeg, '-y', '-hide_banner', '-loglevel', 'error',
                '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', 'pipe:0',
                '-af', 'loudnorm=I=-25:TP=-6:LRA=9', '-ar', str(RATE),
                '-codec:a', 'libmp3lame', '-b:a', '96k', str(rendered),
            ]
            subprocess.run(options, input=mix.tobytes(), check=True)
            print(slug, round(len(mix)/RATE, 2), 'seconds', flush=True)
        for rendered in Path(staging).glob('*.mp3'):
            final = target/rendered.name
            if not final.exists() or not filecmp.cmp(rendered, final, shallow=False):
                rendered.replace(final)


if __name__=='__main__':
    main()
