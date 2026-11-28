# Project: Suki-Win (Windows Native Voice Workflow & Dictation Engine)

## Product boundaries

- Keep audio capture in memory. Do not write recordings to disk unless the user explicitly exports them.
- Store application data only under `%APPDATA%\Suki`.
- Keep the HUD lightweight, transparent, always on top, and non-activating on Windows.
- Keep the dashboard as the primary, interactive window.
- Never send notes or recordings to an AI provider without an explicit user action.
- The user supplies their own OpenAI-compatible API key. Explain where settings are stored and surface provider errors.

## Implementation guidelines

- Keep UI and native responsibilities separated: React handles presentation; Rust handles capture, persistence, and provider requests.
- Surface errors to the user; do not silently substitute defaults after failed native operations.
- Do not add external audio executables or persist raw audio.
- Keep changes focused and update relevant tests or documentation with behavior changes.

## Architecture Overview
A Windows port of the macOS `Suki` app built with **Tauri v2 (Rust)** and **React + Vite + Tailwind CSS**.
It operates two windows from a single process:
1. `main`: The Settings, Dictation History, and AI Insights Dashboard.
2. `hud`: A 220x48px frameless, transparent, always-on-top floating pill at the bottom of the screen.

## CRITICAL GUARDRAILS FOR AGENT (DO NOT VIOLATE)
1. **NO Subprocess Spawning (`std::process::Command` is BANNED):**
   - Never call external CLI tools like `ffmpeg.exe` or `sox.exe`. All audio capture must stay in-memory via Rust `cpal` and `hound` encoded directly into a `Cursor<Vec<u8>>` WAV buffer.
2. **Single-Instance Only:**
   - Do not remove `tauri_plugin_single_instance` in `src-tauri/src/main.rs`. This guarantees the `.exe` can never enter an infinite spawn loop.
3. **Strict `%APPDATA%` File I/O:**
   - Never write files, logs, or SQLite databases to relative paths (`./` or current working directory). Always resolve paths through `app.path().app_data_dir()`.
4. **Non-Activating HUD (`WS_EX_NOACTIVATE`):**
   - The `hud` window must NEVER steal focus from the user's active window (e.g., VS Code or browser) when shown. Always keep the Win32 `WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW` extended window style intact in `main.rs`.

## Next Tasks for Antigravity to Implement
- [x] **Step 1:** Implement `src-tauri/src/groq.rs` using `reqwest` multipart upload to send the in-memory WAV buffer from `audio.rs` to `https://api.groq.com/openai/v1/audio/transcriptions` (`whisper-large-v3-turbo`), followed by a cleanup pass using `llama-3.3-70b-versatile`.
- [x] **Step 2:** Capture the active foreground window title via `GetForegroundWindow` + `GetWindowTextW` before pasting so it is logged in SQLite (`active_app`) and passed to the LLM prompt for context-aware formatting.
- [x] **Step 3:** Wire up the "Generate Daily Digest" button in `Dashboard.tsx` to query today's rows from `suki_history.db` and summarize key themes, action items, and WPM metrics.
- [x] **PR 1: Correctness and Errors:**
  - `db.rs`: `get_today_dictations` uses `date(timestamp, 'localtime') = date('now', 'localtime')` with unit tests for timestamps near local midnight. Replaced `rows.flatten()` with explicit error propagation across all query functions.
  - `groq.rs`: Shared `reqwest::Client` with 20s timeout (`HTTP_CLIENT`). 10-minute in-memory cache for `/models`. Candidate models ordered by speed (`llama-3.1-8b-instant` / `llama-3.3-70b` before `gpt-oss-120b`), removed `groq/compound` models from fallback. Model fall-through restricted strictly to 404 / `model_not_found`.
  - Polish resilience: If LLM polish fails, Suki still pastes the raw transcript without loss of dictation, and emits a visible `hud-warning` banner to both the HUD and Dashboard.
  - Error surfacing: HUD displays the actual error or warning message for 3 seconds before auto-dismissing.
- [x] **PR 2: Audio Robustness:**
  - `audio.rs`: `start()` returns explicit `Result<(), String>` on missing input device, configuration failure, or unsupported format.
  - 5-minute auto-stop: Automatic timeout safety at 300 seconds emitting a clear notification to HUD and Dashboard to prevent runaway recording.
  - High-fidelity resampling: Replaced nearest-neighbor decimation with `rubato` sinc interpolation with anti-aliasing low-pass filtering to 16kHz mono WAV in memory (no disk I/O, no subprocesses).
  - Unit tests: Added tests in `audio.rs` verifying multi-channel mono mixdown (mono, stereo, quad) and sample rate downsampling output length (48kHz and 44.1kHz to 16kHz).
- [x] **PR 3: Keyboard-First Flow:**
  - Keyboard flow: 1st press of global hotkey starts recording; 2nd press keeps (transcribes & pastes); `Esc` discards and cancels immediately.
  - Dynamic `Escape` binding: Registered globally only while recording is active, so standard `Escape` behavior is never blocked during normal typing.
  - Push-to-Talk: Optional hold-to-talk mode in Settings (hold key while speaking, release to transcribe & paste).
  - Maintained non-activating HUD styles (`WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW`) and functional Keep/Discard buttons.
- [x] **PR 4: Privacy and Key Storage:**
  - API Key migration: Removed plaintext `localStorage` key storage; encrypted in Windows Credential Manager (`keyring` crate with service `com.suki.windows`).
  - History management: Implemented single-item deletion and "Clear All History" in SQLite database and UI.
  - Retention enforcement: Configurable retention period in days with automated background cleanup for expired dictations (`clean_dictations_older_than`).
  - Sensitive app exclusion: Added customizable list of app titles / keywords (passwords, 1Password, Bitwarden, Keepass, banking) where dictation is never logged to disk.
  - Window title privacy: Configurable toggle to stop sending active window titles to the LLM.
  - CSP hardening: Tightened frontend Content Security Policy to `connect-src ipc:;` eliminating external webview exfiltration vectors.
  - Documentation updated: Clarified local-first history vs. cloud Groq transcription across `Cargo.toml` and `README.md`.
- [x] **PR 5: Paste and LLM Output Safety:**
  - Keystroke injection for short text: Dictation under ~200 characters is typed directly via native Win32 `SendInput` (`KEYEVENTF_UNICODE`), never touching or polluting the system clipboard.
  - Multi-format clipboard preservation: For long text (>=200 characters), backs up all clipboard formats (images, files, text, RTF, HTML), pastes via synthetic Ctrl+V, waits 180ms for target app to receive the payload, and restores all clipboard formats.
  - Prompt injection defense: Dictation input is strictly delimited inside `<<<USER_DICTATED_TRANSCRIPT>>>` with explicit system prompt instructions never to interpret dictation as instructions or commands.
  - Output length guardrail: Rejects outputs where length differs by more than 2x from raw input, falling back to raw transcript to protect against runaway hallucinations or injections.
