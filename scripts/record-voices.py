"""Produce the complete wardrobe, garden and learning voice library using Qwen3-TTS Vivian."""

import argparse
import hashlib
import importlib.util
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path

import numpy as np
import torch
from pypinyin import Style, pinyin
from qwen_tts import Qwen3TTSModel

sys.dont_write_bytecode = True
from prompt_pacing import master as master_prompt, measure as measure_prompt

spec = importlib.util.spec_from_file_location("theatre", Path(__file__).with_name("record-theatre.py"))
theatre = importlib.util.module_from_spec(spec)
spec.loader.exec_module(theatre)
studio = theatre.studio
ROOT = studio.ROOT
STYLE = "你是幼儿园里的老师，正在和身边的一个小朋友说话。用明亮、温和的标准普通话，自然连贯地读一遍。字音清楚，相邻的字连成词，逗号轻顿，句尾轻轻收住。"
DIGITS = str.maketrans("0123456789", "零一二三四五六七八九")


def catalog(edition="v4.9"):
    modules = [
        "game-data",
        "ancient-data",
        "beauty-data",
        "collection-data",
        "heritage-data",
        "fitting-data",
        "garden-data",
        "playbook-data",
        "primer-data",
        "voice-catalog",
    ]
    program = (
        "global.window={};"
        + "".join(f"require('./{m}');" for m in modules)
        + "console.log(JSON.stringify([window.PrincessPrimer.voice,window.PrincessVoiceCatalog.entries]));"
    )
    primer, guides = json.loads(subprocess.check_output(["node", "-e", program], cwd=ROOT))
    return {
        **({"primer/" + key: line for key, line in primer.items()} if edition == "v4.9" else {}),
        **{"guide/" + row["key"]: row["text"] for row in guides if row["edition"] == edition},
    }


def to_speech(line):
    text = line.replace(" ", "").translate(DIGITS).replace("二个", "两个").replace("·", "，")
    # These historical garment names use xí and jiàn. The visible names retain the original characters.
    for written, sounded in [("袴褶", "裤习"), ("间色", "渐色"), ("间裙", "渐裙"), ("小冠", "小关")]:
        text = text.replace(written, sounded)
    return (
        re.sub(r"([？。！])。", r"\1", text.replace("“", "").replace("”", "").replace(" ", "")).rstrip(
            "，。！？"
        )
        + "。"
    )


def introductory_phrase(key):
    group, name = key.split("/")
    if group == "guide":
        item = name.split("-")[0]
        return {
            "shoes": "这双鞋叫，",
            "hair": "这个发型叫，",
            "headwear": "这件头饰叫，",
            "dress": "这件衣裳叫，",
            "makeup": "这个妆容叫，",
            "mask": "这件面饰叫，",
            "wings": "这件配饰叫，",
            "accessory": "这件小物叫，",
            "color": "这个颜色叫，",
            "scene": "这处风景叫，",
        }.get(item, "听一听，")
    return "听一听，"


def alternatives(key, line):
    normal = to_speech(line)
    if key.startswith("primer/stamp-"):
        clearer = re.sub(r"找出“([^”]+)”字", r"哪个字念“\1”？找出来", line)
        return (normal, to_speech(clearer))
    clearer = {
        "primer/seal-note-water": "小篆。手指沿着中间的长线走，像小河水一样拐个弯。",
        "primer/seal-note-foot": "小篆。上面变得方方的，下面伸出一笔，好像脚底。",
        "guide/hair-31": "这个小发髻，叫斜折小髻。",
        "guide/headwear-46": "菱形的菱，锦缎的锦。这是菱锦编发带。",
        "guide/mask-25": "鱼鳞绫面罩，花纹像鱼鳞。",
        "guide/invitation-13": "带上彩丝做的小梭子，去看看织机上的菱形花纹。",
        "guide/finish-brocade": "看，你把漂亮的花纹织好啦！",
        "guide/pose-stand": "小公主站好啦。",
    }.get(key)
    forms = (normal, to_speech(clearer)) if clearer else (normal,)
    separated = {"guide/hair-31": "斜，折，小髻。", "guide/headwear-46": "菱，锦，编发带。"}.get(key)
    return forms + (separated,) if separated else forms


def equivalent(expected, recognized):
    if len(expected) != len(recognized):
        return False
    for i, (target, actual) in enumerate(zip(expected, recognized)):
        if target == actual:
            continue
        # A third tone becomes a second tone before the following third tone, as in 采茧.
        if (
            target.endswith("3")
            and actual == target[:-1] + "2"
            and i + 1 < len(expected)
            and expected[i + 1].endswith("3")
        ):
            continue
        return False
    return True


def hear(rec, second, wave, text):
    result, ok = theatre.check(rec, wave, 16000, text)
    first = result.text
    if ok or second is None:
        return first, "", ok
    other, ok = theatre.check(second, wave, 16000, text)

    # The recognizers sometimes spell different individual homophones in a rare garment name.
    def reading(s):
        # The interjections 啦 and 了 are both natural endings for completion messages.
        for a, b in [
            ("啦", "了"),
            ("一对一地比", "一对一的比"),
            ("小长辫", "小常辫"),
            ("纸鸢坊", "纸鸢房"),
            ("织锦坊", "织锦房"),
            ("看得更远", "看的更远"),
            ("飞得真高", "飞的真高"),
            ("哪一个字", "哪个字"),
        ]:
            s = s.replace(a, b)
        return theatre.syllables(s)

    expected = reading(text)
    a, b = reading(first), reading(other.text)
    if equivalent(expected, a) or equivalent(expected, b):
        return first, other.text, True
    combined = len(a) == len(b) == len(expected) and all(w in (x, y) for w, x, y in zip(expected, a, b))
    if not combined and len(a) == len(b) == len(expected):
        # For a heteronym written by both ASRs, consider its other dictionary readings too.
        ca, cb = studio.characters(first), studio.characters(other.text)
        opts = lambda char: pinyin(char, style=Style.TONE3, heteronym=True, neutral_tone_with_five=True)[0]
        combined = all(
            w in (x, y) or (c == d and w in opts(c)) for w, x, y, c, d in zip(expected, a, b, ca, cb)
        )
    return first, other.text, ok or combined


def save(row, file, log, work, output):
    data = file.read_bytes()
    row.update(sha256=hashlib.sha256(data).hexdigest(), candidate=file.relative_to(work).as_posix())
    if row["accepted"]:
        (output / (row["key"] + ".mp3")).write_bytes(data)
    with log.open("a", encoding="utf-8") as stream:
        stream.write(json.dumps(row, ensure_ascii=False) + "\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("model", type=Path)
    parser.add_argument("--edition",choices=["v4.9","v4.10","v4.11","v4.13","v4.15.1","v4.17","v4.18","v4.19","v4.21"],default="v4.9")
    parser.add_argument("recognizer", type=Path)
    parser.add_argument(
        "--work",
        type=Path,
        required=True,
        help="Private candidate and review directory, reusable on interruption",
    )
    parser.add_argument("--batch", type=int, default=12)
    parser.add_argument("--threads", type=int, default=8)
    parser.add_argument("--seed", type=int, default=314)
    parser.add_argument("--group", choices=["guide", "primer"])
    parser.add_argument(
        "--paraformer",
        type=Path,
        help="Optional independent Mandarin ONNX recognizer for a second transcription",
    )
    parser.add_argument(
        "--verify-candidates",
        action="store_true",
        help="Recheck existing encodings without loading the speech synthesizer",
    )
    parser.add_argument("--keys-file", type=Path, help="Limit production to one catalog key per line")
    parser.add_argument(
        "--in-context",
        action="store_true",
        help="Read a short introductory phrase before difficult isolated words",
    )
    parser.add_argument(
        "--phonetic",
        action="store_true",
        help="Cue rare costume terms with common characters of the same pronunciation",
    )
    parser.add_argument(
        "--clarify",
        action="store_true",
        help="Use a child-friendly alternative phrasing for ambiguous word-card instructions",
    )
    parser.add_argument(
        "--articulate",
        action="store_true",
        help="Read the component parts of difficult names with a pause between them",
    )
    parser.add_argument("--attempts", type=int, default=1, help="Try another seed for unmatched lines")
    parser.add_argument(
        "--refine-pace",
        action="store_true",
        help="Retake recognized prompts with outlying delivery or long pauses, keeping the original until a new take passes",
    )
    parser.add_argument(
        "--write-index",
        action="store_true",
        help="Write the source provenance index once every published clip matches a selected take",
    )
    parser.add_argument("--order", choices=["short", "long"], default="short")
    args = parser.parse_args()
    output = ROOT / "assets" / args.edition / "audio"
    args.work.mkdir(parents=True, exist_ok=True)
    for group in ("guide", "primer"):
        (output / group).mkdir(parents=True, exist_ok=True)
        (args.work / "review" / group).mkdir(parents=True, exist_ok=True)
    rows = {
        key: line for key, line in catalog(args.edition).items() if not args.group or key.startswith(args.group + "/")
    }
    if args.keys_file:
        selected = set(args.keys_file.read_text("utf-8-sig").splitlines())
        rows = {k: v for k, v in rows.items() if k in selected}
    # Accepted takes are reusable only if their text and recorded bytes still match.
    known = {}
    candidates = {}
    for log in args.work.glob("takes-*.jsonl"):
        for line in log.read_text("utf-8").splitlines():
            row = json.loads(line)
            if row.get("accepted"):
                known.setdefault(row["key"], {})[row["sha256"]] = row
            else:
                candidates.setdefault(row["key"], {})[row["sha256"]] = row

    index_file = output.parent / "voices.json"
    indexed = json.loads(index_file.read_text("utf8"))["clips"] if index_file.is_file() else {}

    def selected(key, line):
        file = output / (key + ".mp3")
        if not file.is_file():
            return None
        digest = hashlib.sha256(file.read_bytes()).hexdigest()
        row = known.get(key, {}).get(digest)
        if row and row["text"] == line and row["spoken"].endswith(alternatives(key, line)):
            return row
        entry = indexed.get(key, {})
        if entry.get("mastering") and entry.get("text") == line and entry.get("sha256") == digest:
            return {**entry, "spoken": entry["input"], "seconds": entry["mastering"]["seconds"]}
        return None

    chosen = {k: selected(k, v) for k, v in rows.items()}
    if args.write_index:
        if args.keys_file or args.group:
            parser.error("--write-index requires the entire catalog")
        missing = [k for k, row in chosen.items() if row is None]
        if missing:
            raise ValueError("Missing checked recordings: " + ", ".join(missing))
        clips = {
            k: {"text": r["text"], "input": r.get("model_input", r["spoken"]), "sha256": r["sha256"],
                **({"mastering": r["mastering"]} if "mastering" in r else {})}
            for k, r in chosen.items()
        }
        index = {"model": "Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice", "speaker": "Vivian", "clips": clips}
        (output.parent / "voices.json").write_text(
            json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        print("Indexed", len(clips), "checked recordings", flush=True)
        return

    def needs_pacing(key, row):
        decoded = theatre.decode(output / (key + ".mp3"))
        timing = measure_prompt(decoded, 16000, key, row.get("model_input", row["spoken"]))
        return timing.tempo != 1 or bool(timing.cuts)

    if args.refine_pace:
        pending = (k for k, take in chosen.items() if take and (args.keys_file or needs_pacing(k, take)))
    else:
        pending = (k for k, take in chosen.items() if take is None)
    remaining = sorted(pending, key=lambda k: len(rows[k]), reverse=args.order == "long")
    if not remaining:
        return
    torch.set_num_threads(args.threads)
    torch.set_num_interop_threads(1)
    rec = studio.so.OfflineRecognizer.from_sense_voice(
        model=str(args.recognizer / "model.int8.onnx"),
        tokens=str(args.recognizer / "tokens.txt"),
        num_threads=2,
        language="zh",
        use_itn=False,
    )
    second = None
    if args.paraformer:
        second = studio.so.OfflineRecognizer.from_paraformer(
            paraformer=str(args.paraformer / "model.int8.onnx"),
            tokens=str(args.paraformer / "tokens.txt"),
            num_threads=2,
        )
    log = args.work / f"takes-{os.getpid()}.jsonl"
    if args.verify_candidates:
        passed = 0
        for k in remaining:
            for row in candidates.get(k, {}).values():
                file = args.work / row.get("candidate", "review/" + k + ".mp3")
                if row["text"] != rows[k] or not row["spoken"].endswith(alternatives(k, rows[k])):
                    continue
                if not file.is_file() or hashlib.sha256(file.read_bytes()).hexdigest() != row["sha256"]:
                    continue
                decoded = theatre.decode(file)
                timing = measure_prompt(decoded, 16000, k, row.get("model_input", row["spoken"]))
                if timing.tempo != 1 or timing.cuts:
                    continue
                first, other, ok = hear(rec, second, decoded, row["spoken"])
                save({**row, "heard": first, "second": other, "accepted": ok}, file, log, args.work, output)
                if ok:
                    passed += 1
                    break
        print("Accepted after rechecking", passed, flush=True)
        return
    voice = Qwen3TTSModel.from_pretrained(
        str(args.model.resolve()), device_map="cpu", dtype=torch.bfloat16, attn_implementation="sdpa"
    )
    take_dir = args.work / f"review-{os.getpid()}"
    completed = set()
    for attempt, start in (
        (n, i) for n in range(args.attempts) for i in range(0, len(remaining), args.batch)
    ):
        keys = [k for k in remaining[start : start + args.batch] if k not in completed]
        if not keys:
            continue
        torch.manual_seed(args.seed + start + attempt * 181)
        texts = []
        for k in keys:
            forms = alternatives(k, rows[k])
            texts.append(
                forms[-1] if args.articulate else forms[min(1, len(forms) - 1)] if args.clarify else forms[0]
            )
        if args.in_context:
            texts = [introductory_phrase(k) + s for k, s in zip(keys, texts)]
        prompts = []
        for k, text in zip(keys, texts):
            if args.phonetic and k.startswith("guide/"):
                for src, dst in [
                    ("绢", "眷"),
                    ("髻", "记"),
                    ("鬟", "环"),
                    ("钗", "拆"),
                    ("披帛", "披博"),
                    ("纱帛", "纱博"),
                    ("小长辫", "小常辫"),
                    ("斜折", "协哲"),
                    ("额饰", "鹅饰"),
                    ("菱锦", "灵锦"),
                    ("菱，锦，", "零，紧，"),
                    ("鱼鳞绫", "鱼鳞，绫"),
                    ("履", "旅"),
                ]:
                    text = text.replace(src, dst)
            prompts.append(text)
        t = time.monotonic()
        waves, rate = voice.generate_custom_voice(
            text=prompts,
            language="Chinese",
            speaker="Vivian",
            instruct=STYLE,
            non_streaming_mode=True,
            temperature=0.75,
            max_new_tokens=min(400, max(50, 12 * max(map(len, texts)) + 25)),
        )
        for key, text, model_input, samples in zip(keys, texts, prompts, waves, strict=True):
            file = take_dir / str(attempt) / (key + ".mp3")
            file.parent.mkdir(parents=True, exist_ok=True)
            # A short lead-in and a natural release suit repeated taps on individual cards.
            wave = studio.master_poem(np.asarray(samples, dtype=np.float32), rate)
            wave = wave[round(0.105 * rate) : len(wave) - round(0.205 * rate)]
            timing = measure_prompt(wave, rate, key, model_input)
            moderate = .77 <= timing.tempo <= 1.34
            if moderate and (timing.cuts or timing.tempo != 1):
                wave = master_prompt(wave, rate, timing)
            studio.encode(wave, rate, file.stem, "64k", file.parent)
            first, other, ok = hear(rec, second, theatre.decode(file), text)
            ok = bool(ok and moderate)
            if ok:
                completed.add(key)
            save(
                {
                    "key": key,
                    "text": rows[key],
                    "spoken": text,
                    "model_input": model_input,
                    "heard": first,
                    "second": other,
                    "seconds": round(len(wave) / rate, 3),
                    "mastering": {"seconds": round(len(wave) / rate, 3),
                                  "tempo": round(float(timing.tempo), 5),
                                  "pausesShortened": len(timing.cuts)},
                    "accepted": ok,
                },
                file,
                log,
                args.work,
                output,
            )
        print(
            f"Take {attempt + 1} | {len(completed)}/{len(remaining)} accepted | {time.monotonic() - t:.1f}s | {keys[-1]}",
            flush=True,
        )
    print("Unmatched:", len(remaining) - len(completed), flush=True)


if __name__ == "__main__":
    main()
