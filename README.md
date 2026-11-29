# Suki for Windows

**Fast, private voice dictation and text cleanup for every Windows app.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011-0078D6.svg?logo=windows)](https://github.com/imVVerma/Suki-For-Win)
[![Rust](https://img.shields.io/badge/Rust-2021-orange.svg?logo=rust)](https://www.rust-lang.org/)
[![Tauri](https://img.shields.io/badge/Tauri-v2-24C8DB.svg?logo=tauri)](https://tauri.app/)

<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/hero-dark.svg">
    <img src="docs/images/hero-light.svg" width="100%" alt="Suki for Windows banner">
  </picture>
</div>

<br>

<div align="center">
  <img src="docs/images/hero-dark.svg" width="90%" alt="Suki in action" />
  <p><i>Press <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Space</kbd>, speak anywhere, and let Suki polish and paste your words instantly.</i></p>
</div>

---

## Download & Install

Download the latest release for Windows 10 and 11 (64-bit):

| Installer Format | Target | Download |
| :--- | :--- | :--- |
| **NSIS Setup (.exe)** | Recommended for most users (creates Start Menu & desktop shortcuts) | [Download Latest Setup](https://github.com/imVVerma/Suki-For-Win/releases/latest) |
| **Portable (.exe)** | Zero installation required — run directly from any folder or USB | [Download Portable](https://github.com/imVVerma/Suki-For-Win/releases/latest) |
| **Windows Installer (.msi)** | Standard MSI package for enterprise or managed IT deployment | [Download Latest .msi](https://github.com/imVVerma/Suki-For-Win/releases/latest) |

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

- **Tiny Native Rust Core**: Built with Tauri v2 and Rust. Compact ~7.3 MB installer footprint and starts in milliseconds.
- **Free Forever (BYOK)**: Zero subscriptions, paywalls, or word caps. Bring your own free [Groq API key](https://console.groq.com/keys) (generous tier) and dictate without limits.
- **Never Steals Window Focus**: Custom Win32 `WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW` overlay ensures clicking Keep, Discard, or using hotkeys never steals focus from your active editor.
- **Hands-Free & Push-to-Talk Modes**: Use default toggle mode (press to start, press to paste) or switch to push-to-talk walkie-talkie mode (hold hotkey while speaking, release to paste) in Settings.
- **Context-Aware Tone Profiles**: Automatically adapts formatting and vocabulary to match your active application (Markdown for VS Code, concise for Slack, professional for email).
- **Local History & AI Daily Digest**: Dictation history and WPM metrics are saved to a local SQLite database. Generate daily summaries and action items with one click.

---

## Privacy Architecture

Suki is designed with local-first principles:

- **Audio Capture**: Audio is recorded strictly in-memory into a 16 kHz mono buffer using `cpal` and `rubato` high-fidelity sinc resampling. **Audio is never written to disk.**
- **Transcription**: The in-memory WAV buffer is transmitted securely over TLS to Groq's cloud endpoint using your personal API key (`whisper-large-v3-turbo`).
- **Text Polishing**: The raw transcript and active window title are sent to Groq's Llama models with strict delimiters to ensure output remains text-to-clean rather than executable prompt instructions. A toggle is available in Settings to disable sending window titles.
- **Credentials & History**: Your Groq API key is stored securely in the **Windows Credential Manager** via DPAPI / `keyring`—never in plaintext or browser `localStorage`. Dictation history remains 100% on your machine in `%APPDATA%\Suki\suki_history.db`.
- **Sensitive App Filter**: Dictations can be automatically silenced or excluded from history when working inside password managers, banking applications, or user-configured sensitive windows.

---

## Documentation & Developer Guides

- **[Architecture Overview](docs/architecture.md)** — Detailed module breakdown, audio engine pipeline, and system architecture.
- **[Development & Build Guide](docs/development.md)** — Step-by-step instructions for running locally, testing, and compiling installers.
- **[Contributing Guidelines](CONTRIBUTING.md)** — How to report bugs, suggest features, and submit pull requests.
- **[Security Policy](SECURITY.md)** — Security disclosure protocol and sensitive data handling.
- **[Changelog](CHANGELOG.md)** — Full release history and version notes.

---

## Troubleshooting

- **Hotkey Doesn't Trigger**: Ensure another application (like PowerToys or a screenshot utility) isn't intercepting `Ctrl+Shift+Space`. You can customize the shortcut in Suki Settings.
- **Microphone Not Recording**: Verify microphone permissions in Windows Settings (*Settings > Privacy & security > Microphone*). Ensure *Let desktop apps access your microphone* is toggled ON.
- **Antivirus False Positives**: Because Suki uses the native Win32 `SendInput` API to type characters at the cursor and registers a global system hotkey, aggressive third-party antivirus heuristics may occasionally flag it. Add an exception for `suki-win.exe` if blocked.
- **Test Your API Key**: Use the **Test Key** button in Suki Settings to verify that your Groq API key is active and has available quota.

---

## Known Limits & Roadmap

- **Operating System**: Windows 10 and 11 (x64 and ARM64 via emulation). macOS users can use the original [Suki by Ansuman Shukla](https://github.com/ansuman-shukla/Suki).
- **Backend Provider**: Currently optimized specifically for Groq's high-speed Whisper Large v3 Turbo and Llama 3 models. Local offline transcription (e.g. whisper.cpp) is planned on the roadmap.
- **Maximum Dictation Length**: Built-in 5-minute safety timeout to prevent accidental unbounded audio buffering in memory.

---

## License & Credits

- Distributed under the **[MIT License](LICENSE)**.
- Original macOS concept and inspiration by **[Ansuman Shukla](https://github.com/ansuman-shukla/Suki)**.
- Built for Windows by **[Vaibhav Verma (@imVVerma)](https://github.com/imVVerma)**.
