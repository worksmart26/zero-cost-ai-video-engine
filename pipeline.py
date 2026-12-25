#!/usr/bin/env python3
"""Zero-Cost AI Video Engine.

raw talking-head video -> auto-editor (dead-air removal) -> faster-whisper (word timestamps)
                      -> Remotion + GSAP ShortFormReel -> 1080x1920 30fps MP4 in renders/

Optional local voiceover: Kokoro-82M via kokoro-onnx ($0, runs on CPU, no API key).

Examples:
  # Talking-head mode
  python pipeline.py --input raw.mp4 --cards examples/demo-cards.json --emphasis "FACELESS,30+ VIDEOS"

  # Faceless mode with a voiceover
  python pipeline.py --faceless --audio voice.mp3 --cards examples/demo-cards.json

  # Faceless mode with local Kokoro-82M narration
  python pipeline.py --faceless --tts-script narration.txt --cards examples/demo-cards.json

  # Faceless mode with no voice (uses --captions file or timed --script text, plus a synth bed)
  python pipeline.py --faceless --duration 10 --captions examples/demo-captions.json --output demo-short.mp4
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import time
import uuid

ROOT = os.path.dirname(os.path.abspath(__file__))
PUBLIC = os.path.join(ROOT, "public")
RENDERS = os.path.join(ROOT, "renders")
WORK = os.path.join(ROOT, "work")
VENV_BIN = os.path.join(ROOT, ".venv", "bin")
KOKORO_VENV_BIN = os.path.join(ROOT, ".venv-kokoro", "bin")

sys.path.insert(0, ROOT)



def resolve_bin(name):
    """Prefer a local virtualenv binary, then fall back to PATH."""
    for folder in (VENV_BIN, KOKORO_VENV_BIN):
        candidate = os.path.join(folder, name)
        if os.path.isfile(candidate) and os.access(candidate, os.X_OK):
            return candidate
    found = shutil.which(name)
    if found:
        return found
    sys.exit(f"{name} not found. Install it and make sure it is on PATH (see README).")


def read_tts_script(value):
    """Accept either inline narration text or a path to a .txt file."""
    if os.path.isfile(value):
        with open(value, encoding="utf-8") as f:
            text = f.read().strip()
    else:
        text = value.strip()
    if not text:
        sys.exit("--tts-script is empty")
    return text


def synthesize_kokoro(text, out_wav, voice="af_heart", speed=1.0, lang="en-us"):
    """Render narration locally with Kokoro-82M (kokoro-onnx). No subscription, no API key.

    Model files are not bundled. Point KOKORO_MODEL and KOKORO_VOICES at them, or place:
      models/kokoro/kokoro-v1.0.int8.onnx
      models/kokoro/voices-v1.0.bin
    """
    try:
        from kokoro_onnx import Kokoro
    except ImportError:
        sys.exit(
            "Kokoro TTS is optional and is not installed. "
            "Install it with: pip install kokoro-onnx  (see README for the model download)."
        )
    model = os.environ.get(
        "KOKORO_MODEL",
        os.path.join(ROOT, "models", "kokoro", "kokoro-v1.0.int8.onnx"),
    )
    voices = os.environ.get(
        "KOKORO_VOICES",
        os.path.join(ROOT, "models", "kokoro", "voices-v1.0.bin"),
    )
    missing = [p for p in (model, voices) if not os.path.isfile(p)]
    if missing:
        sys.exit(
            "Kokoro model files not found: "
            + ", ".join(missing)
            + ". Download kokoro-v1.0.int8.onnx and voices-v1.0.bin (see README), "
            "or set KOKORO_MODEL and KOKORO_VOICES."
        )
    log(f"kokoro-82m voice={voice} speed={speed} synthesizing narration")
    kokoro = Kokoro(model, voices)
    samples, sample_rate = kokoro.create(text, voice=voice, speed=speed, lang=lang)
    import numpy as np
    import wave

    audio = np.asarray(samples, dtype=np.float32).reshape(-1)
    peak = float(np.max(np.abs(audio))) if audio.size else 0.0
    if peak > 1.0:
        audio = audio / peak
    pcm = (np.clip(audio, -1.0, 1.0) * 32767.0).astype(np.int16)
    os.makedirs(os.path.dirname(out_wav), exist_ok=True)
    with wave.open(out_wav, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(int(sample_rate))
        w.writeframes(pcm.tobytes())
    log(f"kokoro narration -> {out_wav} ({ffprobe_duration(out_wav):.2f}s)")
    return out_wav

def log(msg):
    print("[pipeline] " + msg, flush=True)


def run(cmd, **kw):
    log("$ " + " ".join(str(c) for c in cmd))
    return subprocess.run(cmd, check=True, **kw)


def ffprobe_duration(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
        check=True, capture_output=True, text=True,
    ).stdout.strip()
    return float(out)


def has_audio(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", path],
        capture_output=True, text=True,
    ).stdout.strip()
    return bool(out)


def norm(tok):
    return re.sub(r"[^\w+/$%.'-]", "", tok).lower().strip(".'")


def apply_emphasis(words, phrases):
    """Flag words that belong to any emphasis phrase (case/punctuation-insensitive)."""
    toks = [norm(w["word"]) for w in words]
    for phrase in phrases:
        pt = [norm(p) for p in phrase.split() if norm(p)]
        if not pt:
            continue
        for i in range(len(toks) - len(pt) + 1):
            if toks[i:i + len(pt)] == pt:
                for j in range(i, i + len(pt)):
                    words[j]["emphasis"] = True
    return words


def transcribe(audio_path, model_name, language=None):
    from faster_whisper import WhisperModel

    log(f"faster-whisper ({model_name}, cpu int8) transcribing {audio_path}")
    model = WhisperModel(model_name, device="cpu", compute_type="int8")
    # Decode with ffmpeg into a float32 numpy array so we don't depend on PyAV's
    # version-sensitive decoder (faster-whisper passes metadata_errors to av.open).
    import numpy as np
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", audio_path, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
        check=True, capture_output=True,
    ).stdout
    audio = np.frombuffer(raw, dtype=np.float32)
    segments, info = model.transcribe(
        audio, word_timestamps=True, language=language, vad_filter=True, beam_size=5
    )
    words = []
    for seg in segments:
        for w in seg.words or []:
            txt = w.word.strip()
            if txt:
                words.append({"word": txt, "start": round(w.start, 3), "end": round(w.end, 3)})
    log(f"transcribed {len(words)} words (language={info.language})")
    return words


def script_to_words(text, duration, emphasis_phrases):
    """Evenly time a plain script across the duration (fallback when there's no voice)."""
    toks = text.split()
    if not toks:
        return []
    weights = [max(2, len(t)) for t in toks]
    total = sum(weights)
    usable = max(0.5, duration - 0.6)
    words, t = [], 0.3
    for tok, wgt in zip(toks, weights):
        d = usable * wgt / total
        words.append({"word": tok, "start": round(t, 3), "end": round(t + d * 0.92, 3)})
        t += d
    return apply_emphasis(words, emphasis_phrases)


def load_captions(path):
    with open(path) as f:
        data = json.load(f)
    if isinstance(data, dict):
        data = data.get("words") or data.get("captions") or []
    words = []
    for w in data:
        words.append({
            "word": str(w.get("word", w.get("text", ""))).strip(),
            "start": float(w["start"]),
            "end": float(w["end"]),
            **({"emphasis": True} if w.get("emphasis") else {}),
        })
    return words


def load_cards(path):
    with open(path) as f:
        data = json.load(f)
    if isinstance(data, dict):
        data = data.get("cards", [data])
    return data


def stage_public(src, job, name=None):
    """Copy a media file into public/jobs/<job>/ and return its public-relative path."""
    dst_dir = os.path.join(PUBLIC, "jobs", job)
    os.makedirs(dst_dir, exist_ok=True)
    name = name or os.path.basename(src)
    dst = os.path.join(dst_dir, name)
    shutil.copyfile(src, dst)
    return f"jobs/{job}/{name}"


def main():
    ap = argparse.ArgumentParser(
        description="Short-form engine: auto-editor + faster-whisper + Remotion/GSAP -> 1080x1920 MP4",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    src = ap.add_mutually_exclusive_group(required=True)
    src.add_argument("--input", help="raw talking-head video (mp4/mov)")
    src.add_argument("--faceless", action="store_true", help="faceless mode (animated dark backdrop)")
    ap.add_argument("--audio", help="voiceover/music for faceless mode (mp3/wav)")
    ap.add_argument("--tts-script", help="narration text, or a path to a .txt file, spoken locally by Kokoro-82M")
    ap.add_argument("--tts-voice", default="af_heart", help="Kokoro voice id (default af_heart)")
    ap.add_argument("--tts-speed", type=float, default=1.0, help="Kokoro speaking speed")
    ap.add_argument("--tts-lang", default="en-us", help="Kokoro language code")
    ap.add_argument("--cards", help="cards.json with browser UI card overlays")
    ap.add_argument("--captions", help="use this captions.json instead of running Whisper")
    ap.add_argument("--script", help="plain text to time evenly as captions (faceless, no voice)")
    ap.add_argument("--emphasis", default="", help='comma-separated emphasis words/phrases, e.g. "FACELESS,30+ VIDEOS/MO"')
    ap.add_argument("--punch-ins", help="punch-ins JSON: [{\"at\": 2.0, \"scale\": 1.15}] or comma list of seconds")
    ap.add_argument("--duration", type=float, help="force output duration in seconds")
    ap.add_argument("--output", help="output file name or path (default renders/<job>.mp4)")
    ap.add_argument("--model", default="base", help="faster-whisper model (tiny, base, small, medium)")
    ap.add_argument("--language", default=None, help="force transcription language, e.g. en")
    ap.add_argument("--margin", default="0.2s", help="auto-editor margin kept around speech")
    ap.add_argument("--no-cut", action="store_true", help="skip auto-editor dead-air removal")
    ap.add_argument("--no-sfx", action="store_true", help="do not add UI click/whoosh sound effects")
    ap.add_argument("--bed", action="store_true", help="mix a subtle synthesized ambient bed under the audio")
    ap.add_argument("--brand", default=None, help="top badge text, e.g. 'WOLF · ZERO PROTOCOL'")
    ap.add_argument("--props-only", action="store_true", help="build props JSON but skip the Remotion render")
    ap.add_argument("--concurrency", type=int, default=4)
    a = ap.parse_args()

    job = time.strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:6]
    job_dir = os.path.join(WORK, job)
    os.makedirs(job_dir, exist_ok=True)
    os.makedirs(RENDERS, exist_ok=True)
    emphasis = [p.strip() for p in a.emphasis.split(",") if p.strip()]

    props = {"mode": "faceless" if a.faceless else "talking-head", "accent": "#e11d2e"}
    speech_for_whisper = None

    if a.input:
        if a.tts_script:
            sys.exit("--tts-script is for --faceless mode; talking-head uses the video's own audio")
        if not os.path.exists(a.input):
            sys.exit(f"input not found: {a.input}")
        video = os.path.abspath(a.input)
        if not a.no_cut:
            cut = os.path.join(job_dir, "cut.mp4")
            ae = resolve_bin("auto-editor")
            run([ae, video, "--margin", a.margin, "--no-open", "-o", cut])
            if os.path.exists(cut):
                log(f"auto-editor: {ffprobe_duration(video):.2f}s -> {ffprobe_duration(cut):.2f}s")
                video = cut
        ext = os.path.splitext(video)[1] or ".mp4"
        props["videoSrc"] = stage_public(video, job, "video" + ext)
        duration = ffprobe_duration(video)
        if has_audio(video):
            wav = os.path.join(job_dir, "speech.wav")
            run(["ffmpeg", "-y", "-v", "error", "-i", video, "-vn", "-ac", "1", "-ar", "16000", wav])
            speech_for_whisper = wav
    else:
        if a.tts_script and a.audio:
            sys.exit("use either --audio or --tts-script, not both")
        if a.tts_script:
            narration = read_tts_script(a.tts_script)
            voice_path = os.path.join(job_dir, "kokoro.wav")
            synthesize_kokoro(
                narration,
                voice_path,
                voice=a.tts_voice,
                speed=a.tts_speed,
                lang=a.tts_lang,
            )
            a.audio = voice_path
        if a.audio:
            if not os.path.exists(a.audio):
                sys.exit(f"audio not found: {a.audio}")
            ext = os.path.splitext(a.audio)[1] or ".mp3"
            props["audioSrc"] = stage_public(os.path.abspath(a.audio), job, "voice" + ext)
            duration = ffprobe_duration(a.audio)
            wav = os.path.join(job_dir, "speech.wav")
            run(["ffmpeg", "-y", "-v", "error", "-i", a.audio, "-vn", "-ac", "1", "-ar", "16000", wav])
            speech_for_whisper = wav
        else:
            duration = a.duration or 10.0

    if a.duration:
        duration = a.duration
    props["durationInSeconds"] = round(duration, 3)

    # ---- captions ----
    if a.captions:
        words = load_captions(a.captions)
        words = apply_emphasis(words, emphasis)
    elif speech_for_whisper:
        words = transcribe(speech_for_whisper, a.model, a.language)
        words = apply_emphasis(words, emphasis)
    elif a.script:
        words = script_to_words(a.script, duration, emphasis)
    else:
        words = []
    captions_path = os.path.join(job_dir, "captions.json")
    with open(captions_path, "w") as f:
        json.dump({"words": words}, f, indent=2)
    log(f"captions -> {captions_path} ({len(words)} words)")
    props["captions"] = words

    # ---- cards ----
    cards = load_cards(a.cards) if a.cards else []
    props["cards"] = cards

    # ---- punch-ins ----
    if a.punch_ins:
        if os.path.exists(a.punch_ins):
            with open(a.punch_ins) as f:
                pi = json.load(f)
            props["punchIns"] = pi.get("punchIns", pi) if isinstance(pi, dict) else pi
        else:
            props["punchIns"] = [{"at": float(x)} for x in a.punch_ins.split(",") if x.strip()]

    if a.brand:
        props["brand"] = {"text": a.brand}

    # ---- audio bed for silent faceless renders ----
    import sfx as sfxmod
    sfx_paths = sfxmod.ensure_sfx()
    if a.faceless and not a.audio:
        bed_path = os.path.join(job_dir, "bed.wav")
        sfxmod.write_wav(bed_path, sfxmod.bed(duration + 0.2))
        props["audioSrc"] = stage_public(bed_path, job, "bed.wav")
        props["audioVolume"] = 0.8
        a.bed = False
    elif a.bed:
        bed_path = os.path.join(job_dir, "bed.wav")
        sfxmod.write_wav(bed_path, sfxmod.bed(duration + 0.2))
        # mix bed with existing audio via ffmpeg into one track
        base_audio = None
        if a.input:
            base_audio = os.path.join(ROOT, "public", props["videoSrc"])
        elif a.audio:
            base_audio = os.path.abspath(a.audio)
        if base_audio and has_audio(base_audio):
            mixed = os.path.join(job_dir, "mix.wav")
            run(["ffmpeg", "-y", "-v", "error", "-i", base_audio, "-i", bed_path, "-filter_complex",
                 "[1:a]volume=0.35[b];[0:a][b]amix=inputs=2:duration=first:normalize=0[m]",
                 "-map", "[m]", "-ac", "2", "-ar", "48000", mixed])
            props["audioSrc"] = stage_public(mixed, job, "mix.wav")
            if a.input:
                props["videoVolume"] = 0  # audio comes from the mixed track

    # ---- sfx cues ----
    cues = []
    if not a.no_sfx:
        for c in cards:
            start = float(c.get("start", 0))
            end = float(c.get("end", start + 4))
            cues.append({"src": "sfx/whoosh.wav", "at": round(max(0, start - 0.05), 3), "volume": 0.7})
            cur = c.get("cursor") or []
            clicks = [float(k["t"]) for k in cur if k.get("click")]
            if not clicks:
                clicks = [min(end - start - 0.9, 2.3)]
            for ct in clicks:
                cues.append({"src": "sfx/click.wav", "at": round(start + ct, 3), "volume": 0.9})
        # soft pop on each emphasis caption start
        last = -10
        for w in words:
            if w.get("emphasis") and w["start"] - last > 0.5:
                cues.append({"src": "sfx/pop.wav", "at": round(w["start"], 3), "volume": 0.35})
                last = w["start"]
    props["sfx"] = cues

    props_path = os.path.join(job_dir, "props.json")
    with open(props_path, "w") as f:
        json.dump(props, f, indent=2)
    log(f"props -> {props_path}")

    if a.output:
        out = a.output if os.path.isabs(a.output) else (
            a.output if os.path.dirname(a.output) else os.path.join(RENDERS, a.output))
        out = os.path.abspath(os.path.join(ROOT, out)) if not os.path.isabs(out) else out
    else:
        out = os.path.join(RENDERS, f"{props['mode']}-{job}.mp4")
    if not out.endswith(".mp4"):
        out += ".mp4"
    os.makedirs(os.path.dirname(out), exist_ok=True)

    if a.props_only:
        log("props-only: skipping render")
        return

    cmd = ["npx", "remotion", "render", "src/index.ts", "ShortFormReel", out,
           f"--props={props_path}", "--codec=h264", "--audio-codec=aac", "--pixel-format=yuv420p",
           f"--concurrency={a.concurrency}", "--log=error"]
    run(cmd, cwd=ROOT)
    # tidy staged job media in public (props + captions stay in work/)
    log(f"DONE -> {out} ({os.path.getsize(out)} bytes, {ffprobe_duration(out):.2f}s)")
    print(out)


if __name__ == "__main__":
    main()
