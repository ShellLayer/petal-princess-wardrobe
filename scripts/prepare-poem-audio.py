"""Record the public-domain poems locally. Requires sherpa-onnx, numpy and imageio-ffmpeg."""
import argparse
import json
import subprocess
import tempfile
from pathlib import Path

import imageio_ffmpeg
import numpy as np
import sherpa_onnx


ROOT = Path(__file__).resolve().parents[1]


def poems_from_game():
    script = "global.window={};require('./playbook-data.js');console.log(JSON.stringify(window.PrincessPlaybook.poems))"
    return json.loads(subprocess.check_output(["node", "-e", script], cwd=ROOT))


def encode(samples, rate, destination):
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-nostdin", "-hide_banner", "-loglevel", "error",
                    "-y", "-f", "f32le", "-ar", str(rate), "-ac", "1", "-i", "pipe:0",
                    "-map_metadata", "-1", "-ar", "24000", "-c:a", "libmp3lame", "-b:a", "48k",
                    str(destination)], input=np.asarray(samples, dtype="<f4").tobytes(), check=True)


def record_instruments(out):
    rate = 24000
    def hit(hz, end, duration, volume):
        t = np.arange(round(duration*rate))/rate
        phase = 2*np.pi*np.cumsum(np.geomspace(hz,end,len(t)))/rate
        envelope = np.minimum(1,t/.005)*np.exp(-6*t/duration)
        return volume*np.sin(phase)*envelope
    drum = hit(170,66,.33,.66)
    bell = hit(780,775,.70,.45) + hit(1830,1815,.70,.20)
    sticks = np.concatenate([hit(1120,540,.065,.65),np.zeros(rate//25),hit(980,490,.075,.56)])
    for name,samples in [("drum",drum),("bell",bell),("sticks",sticks)]:
        encode(samples,rate,out/(name+".mp3"))


def record(model):
    poems = poems_from_game()
    out = ROOT / "assets/v4.5/audio"
    out.mkdir(parents=True, exist_ok=True)
    record_instruments(out)
    characters = set("".join(line for poem in poems.values() for line in poem["lines"]))
    cues = {}
    with tempfile.TemporaryDirectory() as tmp:
        # The general lexicon also contains a wrong multi-character reading for 处处.
        # Keep the verified single-character readings, with third-tone sandhi in 早有 and 可采.
        lexicon = []
        for entry in (model / "lexicon.txt").read_text(encoding="utf-8").splitlines():
            fields = entry.split()
            if fields and fields[0] in characters:
                if fields[0] in {"早", "可"}:
                    fields = [fields[0], *fields[1:3], "2", "2"]
                lexicon.append(" ".join(fields))
        lexfile = Path(tmp) / "poems.txt"
        lexfile.write_text("\n".join(lexicon) + "\n", encoding="utf-8")
        voice = sherpa_onnx.OfflineTtsVitsModelConfig(
            model=str(model / "model.onnx"), tokens=str(model / "tokens.txt"),
            lexicon=str(lexfile), noise_scale=.5, noise_scale_w=.6)
        tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(
            model=sherpa_onnx.OfflineTtsModelConfig(vits=voice, num_threads=3, provider="cpu")))
        for slug, poem in poems.items():
            sequence, starts, elapsed = [], [], 0
            for index, line in enumerate(poem["lines"]):
                repeated_goose = slug == "goose" and index == 0
                result = tts.generate("鹅" if repeated_goose else line, sid=0, speed=.78)
                samples, rate = np.asarray(result.samples), result.sample_rate
                if not len(samples) or np.max(np.abs(samples)) < .004:
                    raise ValueError(f"Silent line: {slug} {line}")
                active = np.flatnonzero(np.abs(samples) > .028 * np.max(np.abs(samples)))
                samples = samples[max(0,active[0]-rate//18):active[-1]+rate//10]
                if repeated_goose:
                    gap = np.zeros(int(rate * .23), dtype="float32")
                    samples = np.concatenate([samples, gap, samples, gap, samples])
                samples = np.pad(samples * (.78 / np.max(np.abs(samples))), (rate//18, rate//9))
                encode(samples, rate, out / f"{slug}-{index+1}.mp3")
                starts.append(round(elapsed/rate, 3))
                pause = np.zeros(int(rate * .40), dtype="float32")
                sequence.extend([samples, pause])
                elapsed += len(samples) + len(pause)
            encode(np.concatenate(sequence[:-1]), rate, out / f"{slug}-all.mp3")
            cues[slug] = starts
    (out.parent / "poem-cues.js").write_text(
        "window.PrincessPoemCues = " + json.dumps(cues, separators=(",", ":")) + ";\n", encoding="utf-8")


def record_primer(model):
    script = ("global.window={};require('./playbook-data.js');require('./primer-data.js');"
              "console.log(JSON.stringify(window.PrincessPrimer.voice))")
    lines = json.loads(subprocess.check_output(["node", "-e", script], cwd=ROOT))
    out = ROOT / "assets/v4.6/audio"
    original=json.loads((out.parent/"media.json").read_text("utf8"))["primerAudio"]
    lines={Path(file).stem:lines[Path(file).stem] for file in original}
    out.mkdir(parents=True, exist_ok=True)
    text = "".join(lines.values())
    # Keep relevant entries and specify the verb shǔ, classifier zhī and the contextual tones of 一.
    overrides = {
        "数": "sh u 3 3", "只": "zh ir 1 1", "一片": "y i p ian 2 2 4 4",
        "一共": "y i g ong 2 2 4 4", "一样": "y i y ang 2 2 4 4",
        "一下": "y i x ia 2 2 4 4", "一个": "y i g e 2 2 4 4",
        "一座": "y i z uo 2 2 4 4", "一块": "y i k uai 2 2 4 4",
        "一轮": "y i l un 4 4 2 2", "一颗": "y i k e 4 4 1 1",
        "一张": "y i zh ang 4 4 1 1", "一朵": "y i d uo 4 4 3 3",
        "找找": "zh ao zh ao 3 3 5 5", "找一找": "zh ao y i zh ao 3 3 5 5 3 3",
        "看看": "k an k an 4 4 5 5", "小小": "x iao x iao 2 2 3 3"
    }
    entries = {}
    for entry in (model / "lexicon.txt").read_text(encoding="utf-8").splitlines():
        parts = entry.split(maxsplit=1)
        if len(parts) == 2 and parts[0] in text:
            entries[parts[0]] = parts[1]
    entries.update(overrides)
    with tempfile.TemporaryDirectory() as tmp:
        lex = Path(tmp) / "primer.txt"
        lex.write_text("".join(f"{word} {phones}\n" for word, phones in entries.items()), encoding="utf-8")
        voice = sherpa_onnx.OfflineTtsVitsModelConfig(model=str(model/"model.onnx"),
                tokens=str(model/"tokens.txt"), lexicon=str(lex), noise_scale=.5, noise_scale_w=.6)
        tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(
            model=sherpa_onnx.OfflineTtsModelConfig(vits=voice,num_threads=3,provider="cpu")))
        for key, line in lines.items():
            result = tts.generate(line.replace("“","").replace("”",""), sid=0, speed=.86)
            samples, rate = np.asarray(result.samples), result.sample_rate
            if not len(samples) or np.max(np.abs(samples)) < .004:
                raise ValueError(f"Silent recording: {key}")
            active = np.flatnonzero(np.abs(samples) > .02 * np.max(np.abs(samples)))
            samples = samples[max(0,active[0]-rate//15):active[-1]+rate//8]
            samples = np.pad(samples * (.78 / np.max(np.abs(samples))), (rate//25,rate//10))
            encode(samples,rate,out/(key+".mp3"))
    print(f"Recorded {len(lines)} short prompts and readings")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("model", type=Path, help="Extracted vits-melo-tts-zh_en directory")
    parser.add_argument("--primer", action="store_true", help="Record the math and word games")
    args = parser.parse_args()
    (record_primer if args.primer else record)(args.model.resolve())
