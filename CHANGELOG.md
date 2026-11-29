# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-11-29

### Added
- Native Windows voice dictation engine powered by Tauri v2 and Rust.
- Floating non-activating pill HUD (`WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW`) with real-time audio visualization.
- Keyboard-first flow: hotkey toggle (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Space</kbd>) and optional Push-to-Talk mode.
- Groq cloud transcription (`whisper-large-v3-turbo`) with dynamic Llama 3 model fallback.
- In-memory 16 kHz audio capture using `cpal` and `rubato` sinc resampling (zero disk writes).
- Local SQLite database in `%APPDATA%\Suki` with retention cleanup and day-based grouping.
- Secure API key storage via Windows Credential Manager (`keyring` crate).
- Unicode `SendInput` fast injection for short transcripts with clipboard swap fallback.
- Custom SukiLogo bar-S brand icon and live recording state tray indicator.
- 1-click AI Daily Digest with action item and topic extraction.
