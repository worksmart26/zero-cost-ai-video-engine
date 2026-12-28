# Zero-Cost AI Video Engine — Pro Kit
## Start here (about 5 minutes)

You bought the production layer that sits on top of the free local engine:
https://github.com/worksmart26/zero-cost-ai-video-engine

This bundle does not replace that repo. It gives you the hooks, scripts, thumbnail layouts, buyer outreach, and Remotion presets so you can ship shorts and sell the $20 / $50 services without starting from a blank page.

No income is promised. These are working templates. Results depend on what you publish and who you contact.

## What is in the zip

| File | Use it for |
| --- | --- |
| `README-START-HERE.md` | This guide |
| `01-50-Viral-Faceless-Hooks-and-Scripts.md` | 50 short-form hook formulas and 10 full ~45-second faceless scripts |
| `02-10-High-CTR-Thumbnail-Blueprints.md` | 10 thumbnail layouts, image prompts, contrast pairs, and the 3-word text rule |
| `03-24h-Client-Sprint-Outreach-Playbook.md` | X search queries, pitch templates for $20 / $50 / $450–$1,500, and a delivery checklist |
| `04-Remotion-Scene-Presets.json` | Dark-mode themes, caption styles, and pacing you can merge into the engine's props JSON |

## 5-minute quick start

1. Unzip this folder. Open `01-50-Viral-Faceless-Hooks-and-Scripts.md`.
2. Pick one hook from the list and one full script in the same niche. Paste the narration into `narration.txt`.
3. If the engine is not installed yet:

```bash
git clone https://github.com/worksmart26/zero-cost-ai-video-engine.git
cd zero-cost-ai-video-engine
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
npm install
python sfx.py
```

4. Render a faceless short. Use your own voiceover, or Kokoro if you installed it (see the repo README):

```bash
python pipeline.py --faceless --tts-script narration.txt --cards examples/demo-cards.json --brand "YOUR BRAND" --props-only --output pro-kit-short.mp4
```

`--props-only` writes `work/<job>/props.json` and skips the render so you can apply a preset first.

5. Open `04-Remotion-Scene-Presets.json`. Copy one preset's `captionStyle`, `accent`, `cards`, and `punchIns` into that props file. Keep the `captions` array the pipeline already generated.
6. Render the edited props:

```bash
npx remotion render src/index.ts ShortFormReel renders/pro-kit-short.mp4 --props=work/<job>/props.json --codec=h264 --audio-codec=aac --pixel-format=yuv420p
```

If you do not want to edit props, skip steps 4–6 and render normally. Then use the thumbnail file for the cover and the outreach file when you pitch.

## Suggested first day

- Morning: write 3 hooks, render 1 short, make 1 thumbnail from blueprint 01 or 04.
- Afternoon: run the X searches in the outreach playbook. Send at most 5 personal replies. Do not paste the same pitch everywhere.
- Evening: if someone replies, use the delivery checklist before you ask for payment. Collect payment only through your own Stripe link.

## Rules that keep this usable

- Change the examples so they match a real video, product, or client. Generic copy gets ignored.
- Do not claim views, income, or "tested winner" results you cannot show.
- Do not automate mass replies or DMs. Reply by hand to people who asked for help.
- Keep the free kit link if you want: https://worksmart26.github.io/zero-cost-ai-video-engine/

## If a file will not open

Markdown opens in any text editor, VS Code, or a browser preview. The JSON file is plain UTF-8. If unzip fails, download the zip again from the confirmation page you landed on after checkout.
