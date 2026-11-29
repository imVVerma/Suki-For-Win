# Suki for Windows

**Fast, private voice dictation and text cleanup for every Windows app.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011-0078D6.svg?logo=windows)](https://github.com/imVVerma/Suki-For-Win)
[![Rust](https://img.shields.io/badge/Rust-2021-orange.svg?logo=rust)](https://www.rust-lang.org/)
[![Tauri](https://img.shields.io/badge/Tauri-v2-24C8DB.svg?logo=tauri)](https://tauri.app/)

<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/hero-dark.svg">
    <img src="docs/assets/readme/hero-light.svg" width="100%" alt="Suki for Windows banner">
  </picture>
</div>

<br>

<!-- App Demo / Preview -->
<div align="center">
  <img src="docs/assets/readme/hero-dark.svg" width="90%" alt="Suki in action" />
  <p><i>Press <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Space</kbd>, speak anywhere, and let Suki polish and paste your words instantly.</i></p>
</div>

---

## Download & Install

Download the latest standalone installer for Windows 10 and 11 (64-bit):

| Installer Format | Target | Download |
| :--- | :--- | :--- |
| **NSIS Setup (.exe)** | Recommended for all users (automatic start menu & desktop shortcuts) | [Download Latest .exe](https://github.com/imVVerma/Suki-For-Win/releases/latest) |
| **Windows Installer (.msi)** | Enterprise / Managed deployments | [Download Latest .msi](https://github.com/imVVerma/Suki-For-Win/releases/latest) |

> [!NOTE]
> **Windows SmartScreen Notice**: Because Suki is an independent open-source project and binaries are self-signed, Windows Defender SmartScreen may display a *"Windows protected your PC"* banner on first launch. Click **More info** &rarr; **Run anyway** to proceed.

---

## How It Works

1. **Trigger Global Hotkey**: Press <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Space</kbd> inside any application (VS Code, Slack, Chrome, Word, Obsidian, Terminal).
2. **Speak Naturally**: The floating non-activating pill appears at the bottom of your screen, displaying a live audio waveform and recording timer.
3. **Instant Polish**: Press the hotkey again (or click Keep ✓) to finish recording. Suki transcribes your speech via Whisper Large v3 Turbo on Groq and formats it using Llama 3.3. Press <kbd>Esc</kbd> (or click ✕) to discard at any time.
4. **Auto-Paste**: Polished text is typed directly into your cursor position without stealing window focus.

---

## Core Features

- **Tiny Native Rust Core**: Built with Tauri v2 and Rust. Compact footprint on disk and starts in milliseconds—over 50x lighter than typical Electron-based voice tools.
- **Free Forever (BYOK)**: Zero subscriptions, paywalls, or token markups. Bring your own free [Groq API key](https://console.groq.com/keys) (generous free tier) and dictate without limits.
- **Never Steals Window Focus**: Custom Win32 `WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW` overlay ensures clicking Keep, Discard, or using hotkeys never steals focus or deselects text in your active editor.
- **Hands-Free & Push-to-Talk Modes**: Use default toggle mode (press to start, press to paste) or switch to push-to-talk walkie-talkie mode (hold hotkey while speaking, release to paste) in Settings.
- **Context-Aware Tone Profiles**: Automatically adapts formatting and vocabulary to match your active application (e.g., lowercase concise for Slack, structured Markdown for VS Code, professional email for Outlook).
- **Local History & AI Daily Digest**: Every dictation and WPM metric is saved to a local SQLite database on your machine. Generate daily summaries and action items with one click.

---

## Privacy Architecture

Suki is designed with local-first principles:

- **Audio Capture**: Audio is recorded strictly in-memory into a 16 kHz mono buffer using `cpal` and `rubato` high-fidelity sinc resampling. **Audio is never written to disk.**
- **Transcription**: The in-memory WAV buffer is transmitted securely over TLS to Groq's cloud endpoint using your personal API key (`whisper-large-v3-turbo`).
- **Text Polishing**: The raw transcript and active window title are sent to Groq's Llama models with strict delimiters and safety guardrails to ensure output remains text-to-clean rather than executable prompt instructions. A toggle is available in Settings to disable sending window titles.
- **Credentials & History**: Your Groq API key is stored securely in the **Windows Credential Manager** via the Windows DPAPI / `keyring` crate—never in plaintext, environment variables, or browser `localStorage`. All dictation history remains 100% on your machine in `%APPDATA%\Suki\suki_history.db`.
- **Sensitive App Filter**: Dictations can be automatically silenced or excluded from history when working inside password managers, banking applications, or user-configured sensitive windows.

---

## Troubleshooting

- **Hotkey Doesn't Trigger**: Ensure another application (like PowerToys or a screenshot utility) isn't intercepting `Ctrl+Shift+Space`. You can customize the shortcut in Suki Settings.
- **Microphone Not Recording**: Verify microphone permissions in Windows Settings (*Settings > Privacy & security > Microphone*). Ensure *Let desktop apps access your microphone* is toggled ON.
- **Antivirus False Positives**: Because Suki uses the native Win32 `SendInput` API to type characters at the cursor and registers a global system hotkey, aggressive third-party antivirus heuristics may occasionally flag it. Add an exception for `suki-win.exe` if blocked.
- **Test Your API Key**: Use the **Test Key** button in Suki Settings to verify that your Groq API key is active and has available quota.

---

## Building from Source

### Prerequisites
1. **[Rust Toolchain](https://rustup.rs/)** (stable 2021 edition)
2. **[Node.js](https://nodejs.org/)** (v18 or newer)
3. **Microsoft C++ Build Tools** (Visual Studio installer with *Desktop development with C++*)

### Build Steps

```powershell
# 1. Clone repository
git clone https://github.com/imVVerma/Suki-For-Win.git
cd Suki-For-Win

# 2. Install frontend dependencies
npm install

# 3. Run in development mode (with hot-reloading)
npm run tauri dev

# 4. Compile optimized release bundle (.exe and .msi)
npm run tauri build
```

Compiled binaries will be generated at:
- `src-tauri/target/release/suki-win.exe` (Standalone executable)
- `src-tauri/target/release/bundle/nsis/Suki_0.1.0_x64-setup.exe` (NSIS installer)
- `src-tauri/target/release/bundle/msi/Suki_0.1.0_x64_en-US.msi` (MSI installer)

<details>
<summary><b>Under the Hood: Architecture Tree (Click to expand)</b></summary>

```text
suki-win/
├── src/                         # React 18 + TypeScript + Tailwind CSS Frontend
│   ├── main.tsx                 # Multi-window entry router (Dashboard vs Floating HUD)
│   ├── App.tsx                  # Core app layout & event orchestrator
│   └── components/
│       ├── FloatingHud.tsx      # Non-activating floating pill with live audio visualizer
│       ├── SukiLogo.tsx         # Braun-inspired geometric S vector mark
│       └── tabs/
│           ├── HistoryTab.tsx   # Searchable dictation archive with day grouping & export
│           ├── AnalyticsTab.tsx # WPM statistics, speaking speed, and time saved metrics
│           ├── DigestTab.tsx    # 1-click LLM daily synthesis and action item extractor
│           ├── TonesTab.tsx     # Application-specific tone and style profiles
│           └── SettingsTab.tsx  # Secure API key management, shortcuts, and privacy toggles
└── src-tauri/                   # Rust Native Backend
    ├── Cargo.toml               # Tauri v2, cpal, hound, rubato, keyring, rusqlite, enigo
    └── src/
        ├── main.rs              # Single-instance lock, system tray, Win32 HUD styles & commands
        ├── audio.rs             # In-memory audio capture, 5-min auto-stop, rubato resampler
        ├── groq.rs              # Shared Reqwest client, model cache, Whisper + Llama polish
        ├── injector.rs          # Unicode SendInput typing (<200 chars) & clipboard swap fallback
        └── db.rs                # Local SQLite history with retention cleanup & day grouping
```

</details>

---

## Known Limits & Roadmap

- **Operating System**: Windows 10 and 11 (x64 and ARM64 via emulation). macOS users can use the original [Suki by Ansuman Shukla](https://github.com/ansuman-shukla/Suki).
- **Backend Provider**: Currently optimized specifically for Groq's high-speed Whisper Large v3 Turbo and Llama 3 models. Local offline transcription (e.g. whisper.cpp) is planned on the roadmap.
- **Maximum Dictation Length**: Built-in 5-minute safety timeout to prevent accidental unbounded audio buffering in memory.

---

## Contributing

Contributions, bug reports, and pull requests are warmly welcomed! Please check [CONTRIBUTING.md](CONTRIBUTING.md) and review existing issues before submitting PRs.

---

## License & Credits

- Distributed under the **MIT License**. See `LICENSE` for details.
- Original macOS concept and inspiration by **[Ansuman Shukla](https://github.com/ansuman-shukla/Suki)**.
- Built for Windows by **[Vaibhav Verma (@imVVerma)](https://github.com/imVVerma)**.
