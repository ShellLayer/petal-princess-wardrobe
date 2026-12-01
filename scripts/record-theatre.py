"""Record the storybook and the second poetry shelf with Qwen3-TTS Vivian on the workstation."""
import argparse
import importlib.util
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import torch
from pypinyin import Style, lazy_pinyin
from qwen_tts import Qwen3TTSModel

spec = importlib.util.spec_from_file_location("studio", Path(__file__).with_name("record-studio.py"))
studio = importlib.util.module_from_spec(spec)
sys.dont_write_bytecode = True
spec.loader.exec_module(studio)
ROOT = studio.ROOT
OUT = ROOT / 'assets/v4.8/audio'
DIRECTION = '你是一位给三四岁孩子讲绘本的老师，声音亲切、温暖，像对身边一个小朋友讲话。自然地慢慢讲，让孩子听清每个词。遇到问题轻轻问，读到句末自然收住。'


def syllables(text):
    return lazy_pinyin(studio.characters(text), style=Style.TONE3, neutral_tone_with_five=True)


def check(rec, data, rate, text):
    result = studio.transcription(rec, data, rate)
    expected = studio.characters(text)
    return result, result.text == expected or syllables(result.text) == syllables(expected)


def decode(file):
    raw = subprocess.check_output([studio.FFMPEG,'-v','error','-i',str(file),'-ar','16000','-ac','1','-f','f32le','-'])
    return np.frombuffer(raw,dtype='<f4')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('model', type=Path)
    parser.add_argument('recognizer', type=Path)
    parser.add_argument('--items', nargs='*', help='Only record these poem or story-page IDs')
    parser.add_argument('--verify-only',action='store_true',help='Check the shipped MP3s and verse cuts without generating new speech')
    args = parser.parse_args()
    source = ("global.window={};require('./playbook-data');require('./tales-data');"
              "console.log(JSON.stringify([window.PrincessPlaybook.poems,window.PrincessTales.tales]));")
    poems, tales = json.loads(subprocess.check_output(['node','-e',source], cwd=ROOT))
    queue = [(slug, poem['lines'], True) for slug, poem in poems.items() if poem.get('mode')]
    queue += [(f'{slug.lower()}-{i}', [page['text']], False)
              for slug, tale in tales.items() for i, page in enumerate(tale['pages'], 1)]
    torch.set_num_threads(8)
    torch.set_num_interop_threads(1)
    rec = studio.so.OfflineRecognizer.from_sense_voice(model=str(args.recognizer/'model.int8.onnx'),
              tokens=str(args.recognizer/'tokens.txt'), num_threads=3, language='zh', use_itn=False)
    if args.verify_only:
        for slug,lines,is_poem in queue:
            main_file=OUT/((slug+'-all' if is_poem else slug)+'.mp3')
            master=decode(main_file)
            if not check(rec,master,16000,''.join(lines))[1]:raise ValueError('Review '+str(main_file))
            if is_poem:
                for i,line in enumerate(lines,1):
                    clip=decode(OUT/f'{slug}-{i}.mp3')
                    if not check(rec,clip,16000,line)[1] or studio.excerpt_similarity(master,clip)<.90:
                        raise ValueError(f'Review verse {slug}-{i}')
            print(slug,round(len(master)/16000,2),'s',flush=True)
        return
    voice = Qwen3TTSModel.from_pretrained(str(args.model.resolve()), device_map='cpu',
                                         dtype=torch.bfloat16, attn_implementation='sdpa')
    OUT.mkdir(parents=True, exist_ok=True)
    cues_file = ROOT/'poem-cues.js'
    cues = json.loads(cues_file.read_text('utf-8').split('=',1)[1].strip().rstrip(';'))
    failures = []
    for slug, lines, is_poem in queue:
        if args.items and slug not in args.items:
            continue
        for seed in (314,481,173,702):
            torch.manual_seed(seed)
            waves, rate = voice.generate_custom_voice(text='\n'.join(lines), language='Chinese',
                speaker='Vivian', instruct=studio.GUIDE if is_poem else DIRECTION,
                non_streaming_mode=True, temperature=.8, max_new_tokens=620)
            wave = studio.master_poem(waves[0], rate)
            result, ok = check(rec, wave, rate, ''.join(lines))
            print(slug, seed, round(len(wave)/rate,2), result.text, 'OK' if ok else 'retry', flush=True)
            if not ok or (is_poem and len(result.timestamps) != len(studio.characters(''.join(lines)))):
                continue
            with tempfile.TemporaryDirectory() as temp:
                folder = Path(temp)
                clips = [(slug + '-all' if is_poem else slug, wave, ''.join(lines))]
                if is_poem:
                    cuts, timings = studio.verse_boundaries(wave, rate, result.timestamps, lines)
                    for i, (left, right) in enumerate(zip(cuts,cuts[1:])):
                        samples, _ = studio.edges(wave[left:right], rate, .14, .34)
                        clips.append((f'{slug}-{i+1}', samples, lines[i]))
                accepted = True
                for name, samples, text in clips:
                    studio.encode(samples, rate, name, '96k' if is_poem else '64k', folder)
                    heard, matches = check(rec, decode(folder/(name+'.mp3')),16000,text)
                    if not matches:
                        print('check clip', name, heard.text, flush=True)
                        accepted = False
                if not accepted:
                    continue
                for file in folder.glob('*.mp3'):
                    (OUT/file.name).write_bytes(file.read_bytes())
                if is_poem:
                    cues[slug] = timings
                    cues_file.write_text('window.PrincessPoemCues = '+json.dumps(cues,separators=(',',':'))+';\n',encoding='utf-8')
                break
        else:
            failures.append(slug)
    if failures:
        raise SystemExit('Record these again: '+' '.join(failures))


if __name__=='__main__':
    main()
