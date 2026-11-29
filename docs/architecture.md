# Architecture Overview

Suki for Windows combines a native Rust engine built on Tauri v2 with a responsive React frontend.

## High-Level Diagram

```text
┌────────────────────────────────────────────────────────┐
│                      Windows OS                        │
│                                                        │
│  Global Hotkey (Ctrl+Shift+Space) ──┐                  │
│                                     │                  │
│  Foreground Window Detection ───────┼───────────────┐  │
│  (GetForegroundWindow / Win32)      │               │  │
│                                     ▼               ▼  │
│  ┌──────────────────────────────────────────────────┐  │
│  │               Tauri v2 Native Host               │  │
│  │                                                  │  │
│  │  audio.rs      ── In-memory 16kHz audio capture   │  │
│  │  groq.rs       ── Whisper + Llama model polish   │  │
│  │  injector.rs   ── SendInput / Clipboard inject  │  │
│  │  db.rs         ── SQLite local history storage   │  │
│  └──────────────────────┬───────────────────────────┘  │
│                         │ IPC Events                   │
│                         ▼                              │
│  ┌──────────────────────────────────────────────────┐  │
│  │           React 18 + Tailwind Frontend           │  │
│  │                                                  │  │
│  │  Floating HUD    ── Non-activating recording pill│  │
│  │  Dashboard       ── History, Analytics, Settings │  │
│  └──────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────┘
```

## Source Tree Structure

```text
suki-win/
├── .github/                     # Workflows, templates, and dependabot
├── assets/                      # Vector brand assets and icon pipeline
│   └── icons/                   # master, simplified, tray SVGs
├── docs/                        # Architecture, development, and images
│   └── images/                  # Readme badges and hero illustrations
├── scripts/                     # Packaging and versioning scripts
├── src/                         # React 18 + TypeScript + Tailwind CSS Frontend
│   ├── main.tsx                 # Multi-window entry router (Dashboard vs HUD)
│   ├── App.tsx                  # Core app layout & event orchestrator
│   └── components/
│       ├── FloatingHud.tsx      # Non-activating floating pill with live audio visualizer
│       ├── SukiLogo.tsx         # Braun-inspired geometric S vector mark
│       └── tabs/
│           ├── HistoryTab.tsx   # Searchable dictation archive with day grouping
│           ├── AnalyticsTab.tsx # WPM statistics and speaking analytics
│           ├── DigestTab.tsx    # 1-click LLM daily synthesis & action items
│           ├── TonesTab.tsx     # Application-specific tone and style profiles
│           └── SettingsTab.tsx  # API key, shortcuts, and privacy toggles
└── src-tauri/                   # Rust Native Backend
    ├── Cargo.toml               # Tauri v2, cpal, hound, rubato, keyring, rusqlite, enigo
    └── src/
        ├── main.rs              # Single-instance lock, system tray, Win32 HUD styles
        ├── audio.rs             # In-memory audio capture, 5-min auto-stop, rubato resampler
        ├── groq.rs              # Shared Reqwest client, model cache, Whisper + Llama polish
        ├── injector.rs          # Unicode SendInput typing (<200 chars) & clipboard fallback
        └── db.rs                # Local SQLite history with retention cleanup & day grouping
```

## Module Responsibilities

### 1. Audio Engine (`audio.rs`)
- Captures microphone input asynchronously via `cpal`.
- Resamples input stream to 16 kHz mono using the `rubato` high-fidelity sinc resampler.
- Stores samples strictly in-memory (no temporary disk writes).
- Enforces a 5-minute auto-cutoff safety limit to avoid excessive memory consumption.

### 2. Groq Intelligence Client (`groq.rs`)
- Reuses a shared `reqwest::Client` with 20-second connection and request timeouts.
- Transcribes WAV data using `whisper-large-v3-turbo`.
- Caches model catalog availability for 10 minutes.
- Polishes transcripts using prioritized LLM models (e.g. `llama-3.1-8b-instant`, `llama-3.3-70b-versatile`).
- Employs strict delimiters to guarantee transcript content is treated strictly as text-to-clean rather than executable prompt instructions.

### 3. Keystroke & Text Injection (`injector.rs`)
- Automatically inspects output length: for text under ~200 characters, injects characters directly via Win32 Unicode `SendInput`.
- For longer text, swaps clipboard contents, issues a synthetic `Ctrl+V`, waits for target app processing, and restores previous clipboard state.

### 4. Local Database Storage (`db.rs`)
- SQLite database stored at `%APPDATA%\Suki\suki_history.db`.
- Automatic retention policy cleanup (configurable in Settings).
- Local date comparison ensures accurate day grouping relative to local midnight.
