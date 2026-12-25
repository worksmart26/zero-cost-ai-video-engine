# Zero-Cost AI Video Engine

Replace **$100+/mo** editing and voiceover subscriptions with a **$0 local stack**.

This repo turns a raw talking-head clip, a voiceover, or a plain script into a finished **1080×1920 vertical short** with dead air removed, word-synced captions, motion cards, and UI sound effects — entirely on your machine.

| Job | Paid tools people rent | This stack |
| --- | --- | --- |
| Cut silence and dead air | Descript, CapCut Pro, Premiere | [auto-editor](https://github.com/WyattBlue/auto-editor) |
| Word-level captions | Captions.ai, paid transcription APIs | [faster-whisper](https://github.com/SYSTRAN/faster-whisper) |
| 9:16 motion graphics | After Effects templates, CapCut | [Remotion](https://www.remotion.dev/) + [GSAP](https://gsap.com/) |
| Voiceover | ElevenLabs and similar monthly plans | [Kokoro-82M](https://github.com/thewh1teagle/kokoro-onnx) (optional, local CPU) |

No API keys. No monthly render credits. The models run locally.

## What it does

1. **auto-editor** removes dead air from a talking-head video.
2. **faster-whisper** writes word timestamps on CPU (`int8`).
3. **Remotion + GSAP** renders a 1080×1920, 30 fps `ShortFormReel`: punchy 1–3 word captions, emphasis highlights, punch-ins, and animated browser cards.
4. **sfx.py** synthesizes click, whoosh, pop, and a subtle ambient bed with numpy — no sample packs.
5. **Optional Kokoro-82M hook** (`--tts-script`) speaks a script locally and feeds that narration into the same caption + render path.

## Quickstart

Requirements: Python 3.10+, Node.js 18+, `ffmpeg` and `ffprobe` on your PATH.

```bash
git clone https://github.com/worksmart26/zero-cost-ai-video-engine.git
cd zero-cost-ai-video-engine

python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

npm install
python sfx.py
```

### Talking-head short

```bash
python pipeline.py --input raw.mp4 --cards examples/demo-cards.json --emphasis "FACELESS,30+ VIDEOS/MO" --output my-short.mp4
```

### Faceless short with your own voiceover

```bash
python pipeline.py --faceless --audio voice.mp3 --cards examples/demo-cards.json --output faceless.mp4
```

### Faceless short with no voice

Timed captions, or a script spaced evenly across the duration, plus a synthesized bed:

```bash
python pipeline.py --faceless --duration 10 --captions examples/demo-captions.json --cards examples/demo-cards.json --brand "YOUR BRAND" --output demo-short.mp4
```

### Optional $0 voiceover with Kokoro-82M

Kokoro is optional. The rest of the pipeline works without it.

```bash
pip install kokoro-onnx
mkdir -p models/kokoro
# Download the int8 model and voice pack from the kokoro-onnx releases:
# https://github.com/thewh1teagle/kokoro-onnx/releases
#   models/kokoro/kokoro-v1.0.int8.onnx
#   models/kokoro/voices-v1.0.bin
# Or set KOKORO_MODEL and KOKORO_VOICES to those files.

python pipeline.py --faceless --tts-script narration.txt --tts-voice af_heart --cards examples/demo-cards.json --output narrated.mp4
```

`--tts-script` accepts a `.txt` path or inline text. Captions are then aligned with faster-whisper, same as any other voiceover.

Preview the composition:

```bash
npx remotion studio src/index.ts
```

Finished MP4s land in `renders/`.

## Input formats

`cards.json`:

```json
{"cards": [{"start": 0.5, "end": 7.3, "url": "example.com", "headline": "...", "subheadline": "...",
  "bullets": ["..."], "cta": "Start Building", "theme": "light",
  "cursor": [{"t": 0.5, "x": 900, "y": 800}, {"t": 2.3, "x": 470, "y": 700, "click": true}]}]}
```

`captions.json` (word-level seconds):

```json
{"words": [{"word": "faceless", "start": 0.8, "end": 1.45, "emphasis": true}]}
```

## License

MIT. See [LICENSE](LICENSE).

Remotion has its own license. It is free for individuals and small companies under its terms; larger companies may need a Remotion company license. Check [Remotion's license](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md) before commercial use at scale.

## Want the full plug-and-play system?

This repo is the engine. If you want the packaged system, templates, and setup instead of wiring it yourself:

- **AI Content Engine OS ($47 Core Kit):** [https://whop.com/checkout/plan_VkCs3FMIKy74Y](https://whop.com/checkout/plan_VkCs3FMIKy74Y)
- **Done-For-You Automation Setup ($1,500):** [https://buy.stripe.com/3cIbJ283b5cV2wv4gp4Ni00](https://buy.stripe.com/3cIbJ283b5cV2wv4gp4Ni00)
