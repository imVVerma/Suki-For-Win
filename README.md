# Suki — Voice Intelligence for Windows & Android

**Fast, private voice dictation and text cleanup for every Windows app and Android device.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%2010%20%7C%2011-0078D6.svg?logo=windows)](https://github.com/imVVerma/Suki-For-Win)
[![Android](https://img.shields.io/badge/Platform-Android%208.0%2B%20(API%2026%2B)-3DDC84.svg?logo=android)](android/README.md)
[![Rust](https://img.shields.io/badge/Rust-2021-orange.svg?logo=rust)](https://www.rust-lang.org/)
[![Kotlin](https://img.shields.io/badge/Kotlin-2.0%2B-7F52FF.svg?logo=kotlin)](https://kotlinlang.org/)
[![Tauri](https://img.shields.io/badge/Tauri-v2-24C8DB.svg?logo=tauri)](https://tauri.app/)

<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/hero-dark.svg">
    <img src="docs/images/hero-light.svg" width="100%" alt="Suki banner">
  </picture>
</div>

<br>

<div align="center">
  <p><i>Speak anywhere — in VS Code, WhatsApp, Slack, Gmail, or your browser — and let Suki transcribe, polish, and insert your thoughts instantly.</i></p>
</div>

---

## Download & Install

### Windows 10 & 11 (64-bit)

| Installer Format | Target | Download |
| :--- | :--- | :--- |
| **NSIS Setup (.exe)** | Recommended for most users (creates Start Menu & desktop shortcuts) | [Download Latest Setup](https://github.com/imVVerma/Suki-For-Win/releases/latest) |
| **Portable (.exe)** | Zero installation required — run directly from any folder or USB | [Download Portable](https://github.com/imVVerma/Suki-For-Win/releases/latest) |
| **Windows Installer (.msi)** | Standard MSI package for enterprise or managed IT deployment | [Download Latest .msi](https://github.com/imVVerma/Suki-For-Win/releases/latest) |

> [!NOTE]
> **Windows SmartScreen Notice**: Because Suki is an independent open-source project and binaries are self-signed, Windows Defender SmartScreen may display a *"Windows protected your PC"* banner on first launch. Click **More info** &rarr; **Run anyway** to proceed.

### Android 8.0+ (Phones & Tablets)

| Package | Description | Download |
| :--- | :--- | :--- |
| **Suki Voice APK (.apk)** | Native Android Voice Keyboard (IME) with hardware Keystore security | [Download Latest APK](https://github.com/imVVerma/Suki-For-Win/releases/latest) |

#### Quick Android Setup:
1. Download and install `app-debug.apk` onto your Android device.
2. Open **Suki Voice** and follow the two-step checklist:
   - Enable **Suki Voice Keyboard** in *System Settings > Languages & Input / On-screen keyboard*.
   - Grant **Microphone** permission.
3. Open **Settings & Security**, tap **Unlock with Phone Passcode / Biometrics**, and enter your free [Groq API key](https://console.groq.com/keys).
4. Tap any text field in WhatsApp, Notes, Slack, or Gmail, switch to Suki Voice Keyboard, and dictate!

---

## How It Works

### On Windows
1. **Trigger Global Hotkey**: Press <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Space</kbd> inside any application (VS Code, Slack, Chrome, Word, Obsidian, Terminal).
2. **Speak Naturally**: The floating non-activating pill appears at the bottom of your screen with live speaking duration and animated audio waveform.
3. **Instant Polish**: Press the hotkey again (or click Keep ✓) to finish recording. Suki transcribes your speech via Whisper Large v3 Turbo on Groq and formats it using Llama 3.3. Press <kbd>Esc</kbd> (or click ✕) to discard at any time.
4. **Auto-Paste**: Polished text is typed directly into your cursor position without stealing window focus.

### On Android
1. **Native IME Keyboard**: Switch to Suki Voice Keyboard from your navigation bar or spacebar in any app.
2. **One-Tap Dictation**: Tap the central microphone button. Speak your mind with real-time waveform and duration feedback.
3. **Automatic Text Insertion**: Tap Stop (◼). Suki transcribes, applies your tone persona, and directly types the text into the active field using Android's `commitText` API.

---

## Core Features

- **Cross-Platform Voice Typing**: Seamless dictation across Windows desktop and Android mobile.
- **Free Forever (BYOK)**: Zero subscriptions, paywalls, or word caps. Bring your own free [Groq API key](https://console.groq.com/keys) and dictate without limits.
- **Zero-Disk In-Memory Audio Capture**: Audio is captured strictly into volatile memory buffers (16 kHz Mono PCM). **Zero audio is written to disk.**
- **Window Focus Isolation (Windows)**: Custom Win32 `WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW` overlay ensures HUD clicks and hotkeys never steal focus from your active code editor or browser.
- **Hardware-Protected Credentials**:
  - **Windows**: Stored in **Windows Credential Manager** via DPAPI (`keyring`).
  - **Android**: Stored in **Android Keystore (AES-256 GCM)** and locked behind a **Device PIN / Biometric Vault**.
- **Multi-Screen Android App**:
  - 🏠 **Dashboard**: Quick setup checklist, live test field, and weekly speaking progress.
  - 📜 **Transcription History**: Chronological timeline with date, time, audio length, word count, and quick copy.
  - 📖 **Dictionary**: Custom vocabulary terms, acronyms, and technical jargon.
  - 🎭 **Styles & Personas**: Personal/Casual, Work/Professional, Email, and Technical Markdown.
  - 📊 **Insights & Analytics**: Speaking speed (Words Per Minute WPM), total words spoken, and weekly goals.
  - ⚙️ **Settings & Security**: Phone PIN/Biometric lock, language selector (Auto, English, Hindi), retention policies (Keep, 24 Hours, Never), and theme toggle (Dark / Light).
- **Bespoke Braun/Obsidian Aesthetic**: Custom brand iconography, dark obsidian and warm light palettes, responsive audio waveforms, and tactile feedback.

---

## Privacy Architecture

Suki is built with uncompromising local-first privacy principles:

- **Audio Capture**: Recorded strictly in-memory into a 16 kHz mono buffer using `cpal`/`rubato` (Windows) and `AudioRecord` (Android). Audio never touches physical storage.
- **Encrypted Transmission**: In-memory WAV buffers are transmitted over direct TLS to Groq's cloud endpoint using your personal API key (`whisper-large-v3-turbo`).
- **Prompt Isolation & Delimiter Guardrails**: Transcripts are passed to LLM polishers wrapped in strict delimiters (`<<<RAW_TRANSCRIPT_START>>>`), preventing speech content from being executed as system instructions.
- **Sensitive App Shielding (Windows)**: History logging is automatically silenced when working inside password managers, banking portals, or user-configured sensitive windows.
- **Configurable Mobile Retention**: Choose whether Android history is saved indefinitely, auto-deleted after 24 hours, or kept in volatile RAM only (`Never Store`).

---

## Project Structure

```
Suki-For-Win/
├── android/               # Native Android Voice Keyboard (IME) module
│   ├── app/src/main/
│   │   ├── AndroidManifest.xml
│   │   └── kotlin/com/suki/voice/
│   │       ├── MainActivity.kt        # Multi-tab companion app & biometric vault
│   │       ├── SukiImeService.kt      # Native IME InputMethodService keyboard
│   │       ├── api/GroqClient.kt      # Mobile Whisper + Llama pipeline
│   │       ├── audio/AudioRecorder.kt # In-memory 16kHz audio capture
│   │       ├── data/                  # SQLite history & Keystore preferences
│   │       └── ui/                    # Jetpack Compose views & Braun design tokens
│   └── README.md
├── src/                   # Windows frontend (React, TypeScript, Tailwind)
│   ├── components/        # Dashboard, FloatingHud, tabs
│   └── types/
├── src-tauri/             # Windows native core (Rust, Tauri v2)
│   ├── src/
│   │   ├── main.rs        # Window management, hotkeys, tray, Win32 injector
│   │   ├── audio.rs       # In-memory CPAL recording & sinc resampling
│   │   ├── groq.rs        # Whisper API & Llama text polishing
│   │   ├── injector.rs    # Win32 SendInput cursor text injection
│   │   └── db.rs          # Local SQLite history database
│   └── tauri.conf.json
├── assets/icons/          # Suki brand icon masters (SVG)
└── docs/                  # Architecture, development, and security documentation
```

---

## Documentation & Developer Guides

- **[Android Module Guide](android/README.md)** — Android IME architecture, build steps, and setup.
- **[Architecture Overview](docs/architecture.md)** — Detailed module breakdown, audio engine pipeline, and system architecture.
- **[Development & Build Guide](docs/development.md)** — Step-by-step instructions for running locally, testing, and compiling installers.
- **[Contributing Guidelines](CONTRIBUTING.md)** — How to report bugs, suggest features, and submit pull requests.
- **[Security Policy](SECURITY.md)** — Security disclosure protocol and sensitive data handling.
- **[Changelog](CHANGELOG.md)** — Full release history and version notes.

---

## License & Credits

- Distributed under the **[MIT License](LICENSE)**.
- Original macOS concept and inspiration by **[Ansuman Shukla](https://github.com/ansuman-shukla/Suki)**.
- Built for Windows & Android by **[Vaibhav Verma (@imVVerma)](https://github.com/imVVerma)**.
