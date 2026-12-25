# Hinglish Subs & Speed for Crunchyroll (Unofficial)

A simple Manifest V3 Chrome Extension that translates Crunchyroll subtitles **in real time** into natural **Hinglish (Roman Hindi)** — with **zero English subtitle overlap**, **Male/Female gender-aware Hindi grammar**, **on-video subtitle styling**, and a **Playback Speed Controller** (`0.25x` – `4.0x`).

> **Disclaimer:** This is an unofficial, fan-made Chrome extension. It is **not affiliated with, endorsed by, or sponsored by Crunchyroll**. It does not bypass DRM, unlock premium content, or store/distribute copyrighted video or subtitle files — it only translates subtitles locally in the user's browser.

## Features
- **Only Hinglish on Screen (Zero Overlap):** Intercepts Crunchyroll's `.ass`, `.vtt`, and `.srt` streams directly, hides native English subtitles automatically, and renders crisp frame-accurate Hinglish subtitles locked to `video.currentTime`.
- **Trained Hinglish Code-Mixing Engine:**
  - **325** exact anime dialogue phrases (Shonen, Isekai, Combat, Academy, Romance).
  - **243** protected English/Japanese anime & gaming terms (`Domain Expansion`, `Bankai`, `Jutsu`, `Chakra`, `Haki`, `Demon King`, `Magic Academy`, `Cheat Skill`, `S-Rank`, `Truck-kun`, honorifics like `-san`, `-kun`, `-chan`, `-sama`, `-senpai`, `-sensei`).
  - **428** Shuddh-Hindi → Hinglish & PHINC-inspired code-mixing rules (keeps modern action/gaming words in English like `try karo`, `attack karo`, `skill`, `energy`, `strategy`, while preserving emotional Hindi words like `dost`, `dushman`, `maut`, `zindagi`, `badla`, `bharosa`, `gussa`, `raaz`).
  - Instant local transliteration when Crunchyroll provides an official Devanagari Hindi (`hi-IN`) track.
- **Male / Female Gender-Aware Hindi Grammar:**
  - Built-in database of **350+ anime character names** + dynamic per-episode character gender learning from pronouns/titles + conversational ping-pong inference.
  - Correctly conjugates Hinglish verbs (`main ja rahi hoon`, `karungi`, `Samajh gayi!`, `tum kahan ja rahi ho?`, `karogi`, `aap kahan ja rahi hain?`) without changing 3rd-person lines (`woh ja raha hai`).
- **Simple 3-Option Controls (Popup + On-Video Floating Bar):**
  1. **Hinglish ON / OFF** (toggling OFF immediately restores original English)
  2. **Subtitle Size (`A− / A+` & `14px–48px` slider) & Background (`Transparent` | `Black Tint` | `White Tint`)** with smart text contrast
  3. **Playback Speed (`0.25x` – `4.0x`)** with quick preset buttons, pitch preservation, and episode-reset protection
- **Zero Setup / 100% Free:** Uses no paid API keys and caches translated lines locally.

## Install in Chrome (Load Unpacked)
1. Clone or download this repository.
2. Open Chrome and go to `chrome://extensions/`.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select this repository folder.
5. Open any episode on `https://www.crunchyroll.com/` and hit play!

## Keyboard Shortcuts (on Crunchyroll Player)
| Key | Action |
|---|---|
| `H` | Toggle Hinglish Subtitles ON / OFF |
| `[` | Decrease playback speed by `0.25x` |
| `]` | Increase playback speed by `0.25x` |
| `\` | Reset playback speed to `1.0x` |
| `Alt + -` | Decrease subtitle font size (`-2px`) |
| `Alt + =` | Increase subtitle font size (`+2px`) |

## Project Structure
- `manifest.json` — MV3 manifest (MAIN world interceptor + ISOLATED overlay + service worker)
- `src/shared/defaults.js` — Settings schema, defaults, constants, and `chrome.storage` wrapper
- `src/shared/anime-glossary.js` — Trained Hinglish phrase bank, protected terms, and code-mixing refiners
- `src/shared/hinglish-engine.js` — IAST normalizer, Devanagari → Hinglish transliterator, schwa cleanup, and gender conjugator
- `src/shared/gender-analyzer.js` — Episode-wide Male/Female speaker & addressee analyzer
- `src/shared/subtitle-parser.js` — ASS/VTT/SRT parser with speaker extraction & binary-search cue lookup
- `src/background/service-worker.js` — Track fetching, parallel batch translation, caching, and message routing
- `src/content/page-hook.js` — Native subtitle suppression & track interception (`fetch`, `XHR`, `Worker`, `postMessage`)
- `src/content/content.js` & `overlay.css` — Overlay renderer, on-video `Hinglish | Aa | − 1x +` bar, speed controller, and hotkeys
- `src/popup/` — Clean single-screen popup UI (*Hinglish ON/OFF*, *Size & Background*, *Playback Speed*)
- `tests/test-suite.js` — Automated unit tests (104 assertions)
- `tests/demo-player.html` — Offline local preview sandbox

## License
MIT License — see [LICENSE](LICENSE).
