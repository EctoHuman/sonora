# Sonora

[![CI](https://github.com/EctoHuman/sonora/actions/workflows/ci.yml/badge.svg)](https://github.com/EctoHuman/sonora/actions/workflows/ci.yml)
[![Live Preview](https://img.shields.io/badge/Live_Preview-ectohuman.github.io%2Fsonora-fa2d48?style=flat-square&logo=githubpages&logoColor=white)](https://ectohuman.github.io/sonora/)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24c8db?style=flat-square&logo=tauri&logoColor=white)](https://v2.tauri.app/)
[![React](https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-34d399?style=flat-square)](LICENSE)

An **Apple Music–inspired offline music player** built from scratch with **Tauri v2, React 19, and TypeScript**. Designed for local music libraries with **same-folder moving video album art**, broad audio format support, automatic quality badges, and a **unified synced lyrics engine** supporting `TTML`, `Enhanced LRC`, `LRC`, `VTT`, and `SRT`.

**Interactive Web Preview:** https://ectohuman.github.io/sonora/

---

## Key Features

- **Apple Music–inspired dark glass UI** — frosted sidebar, dynamic mesh-gradient backdrop keyed to the active album palette, full-bleed Now Playing layout, mini-player scrubber, and library search
- **Same-folder moving album art** — automatically detects looping video covers (`cover.mp4`, `motion.mp4`, `folder.mp4`, `artwork.mp4`, `cover.webm`, `cover.mov`, or `<album-name>.mp4`) and animated images (`cover.webp`, `cover.gif`), with smooth crossfade over the static poster fallback, play/pause sync, and `prefers-reduced-motion` support
- **Unified synced lyrics engine (embedded + sidecar):**
  - **Embedded directly inside music files** via `music-metadata`: `ID3v2` (`USLT`, `SYLT`, `TXXX:LYRICS/TTML/SYNCEDLYRICS`), `FLAC`/`OGG`/`Opus` Vorbis comments (`LYRICS`, `SYNCEDLYRICS`, `UNSYNCEDLYRICS`, `TTML`), `M4A`/`MP4`/`ALAC` (`©lyr` and freeform `com.apple.iTunes:*` atoms), and `APEv2`
  - **External sidecar files:** `.ttml`, `.elrc`, `.lys` (Lyricify Syllable), `.lrc`, `.vtt`, `.srt`, `.txt`
  - Automatically compares **embedded vs sidecar** and picks the highest-fidelity sync format (`TTML` > `ELRC`/`LYS` > `LRC`/`SYLT` > `VTT` > `SRT` > plain), showing an `EMBEDDED` / `SIDECAR` badge
  - Karaoke-style progressive **syllable wipe gradient**, distance-based depth-of-field blur, duet `ttm:agent` alignment, background vocals (`x-bg`), phonetics (`x-roman`), and dual-language LRC merging
- **Broad local format support & real metadata badges** — reads real embedded title, artist, album, duration, sample rate, bit depth, and cover art fallback across `MP3`, `FLAC`, `ALAC`, `WAV`, `AIFF`, `M4A/AAC`, `OGG`, `Opus`, `EC3/EAC3` with `Lossless`, `Hi-Res Lossless`, and `Dolby Atmos` badges
  - *Note on Dolby Atmos:* true spatial object decoding requires OS-level spatial pass-through (e.g., Dolby Access / Windows Sonic / Spatializer); the player surfaces spatial badges cleanly and plays stereo downmixes elsewhere
- **Phase 1 (Desktop / Web Preview):** Tauri v2 + React + TypeScript + Vitest + GitHub Pages
- **Phase 2 (Planned Mobile):** Native Kotlin + Jetpack Compose + Media3 (ExoPlayer) sharing the exact same design tokens and lyric/artwork conventions

---

## Folder Conventions for Local Albums

Drop any album folder using **Open Album Folder** in the sidebar:

```text
My Album/
├── 01 - Opening Track.flac
├── 01 - Opening Track.ttml    # or .lrc / .elrc / .vtt / .srt
├── 02 - Second Track.mp3
├── cover.mp4                  # optional moving video album art (muted loop)
└── cover.jpg                  # static poster fallback
```

---

## Windows Desktop Build Prerequisites

1. **Node.js (LTS 20+)**
2. **Rust toolchain** (`rustup` — MSVC stable target)
3. **Visual Studio C++ Build Tools** ("Desktop development with C++")
4. **WebView2 Runtime** (pre-installed on Windows 11)
5. **Git**

---

## Local Development & Verification

```bash
git clone https://github.com/EctoHuman/sonora.git
cd sonora
npm install

# Browser / Vite dev preview
npm run dev

# Strict typecheck, Vitest unit tests & production build
npm run typecheck
npm test
npm run build
```

To run as a native desktop app with Tauri v2 (once Rust & MSVC Build Tools are installed):

```bash
npm install -D @tauri-apps/cli
npx tauri dev
npx tauri build
```

---

## Architecture

```text
sonora/
├── src-tauri/                  # Tauri v2 Rust host (asset protocol for cover.mp4 streaming)
├── src/
│   ├── engine/
│   │   ├── lyrics/             # Unified TTML, LRC, ELRC, SRT & VTT parsers
│   │   ├── artwork/            # Same-folder motion video & poster discovery
│   │   ├── audio/              # Format detection & Lossless / Atmos badges
│   │   ├── demoLibrary.ts      # Built-in TTML duet & LRC demo tracks
│   │   └── folderImport.ts     # Album folder scanner & sidecar pairing
│   ├── components/
│   │   ├── MotionArtwork.tsx   # Looping video / poster crossfade player
│   │   └── LyricsView.tsx      # Word-by-word & line-synced scrolling view
│   ├── App.tsx
│   └── style.css
├── tests/                      # Vitest suite for lyrics, artwork & audio formats
└── .github/workflows/          # CI verification + GitHub Pages deploy
```

---

## Credits & Inspiration

- Karaoke lyrics format coverage, dual-language merging, accompaniment/background vocals, and visual rendering concepts inspired by [6xingyv/accompanist-lyrics-core](https://github.com/6xingyv/accompanist-lyrics-core) and [6xingyv/accompanist-lyrics-ui](https://github.com/6xingyv/accompanist-lyrics-ui) (Apache-2.0) — also prime candidates for Sonora's Phase 2 Kotlin/Jetpack Compose Android port.

---

## License

Released under the [MIT License](LICENSE).
