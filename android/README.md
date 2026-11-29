# Suki Voice Keyboard for Android

A native Android voice keyboard (Input Method Editor / IME) replicating the Wispr Flow mobile dictation experience. Dictate naturally into any app—WhatsApp, Slack, Gmail, Notion, Notes, or browsers—with near-instant transcription, intelligent AI cleanup, and zero disk writes.

---

## Key Capabilities

1. **Native IME Keyboard Service (`SukiImeService`)**
   - Implements Android `InputMethodService` rendering an Obsidian dark theme keyboard pane with Jetpack Compose.
   - Text is injected directly into active input fields using `currentInputConnection.commitText(text, 1)`.
   - Features haptic feedback, a live animated waveform visualizer, quick backspace, and a one-tap keyboard switcher button (`switchToPreviousInputMethod()`).

2. **Zero-Disk In-Memory Audio Capture (`AudioRecorder`)**
   - High-fidelity 16 kHz Mono, 16-bit PCM recording using Android `AudioRecord`.
   - Audio is buffered entirely in memory with no temporary disk files.
   - Emits real-time normalized amplitudes (0.0 to 1.0) for the UI audio waveform.
   - Automatically formats in-memory RIFF/WAV byte arrays on completion.

3. **Ultra-Fast Cloud Pipeline (`GroqClient`)**
   - Whisper transcription via `whisper-large-v3-turbo` on Groq.
   - Intelligent text cleanup and formatting via `llama-3.3-70b-versatile`.
   - Strict delimiter guardrails (`<<<RAW_TRANSCRIPT_START>>>` & `<<<POLISHED_TRANSCRIPT_START>>>`) preventing LLM hallucinations.
   - Tone & style presets: Casual (default for mobile chats), Professional, or Markdown.

4. **Hardware-Backed Credential Security (`PreferencesManager`)**
   - Groq API keys are stored in `EncryptedSharedPreferences` backed by the Android Keystore (AES-256 GCM).
   - Keys never leave the local device except as a bearer token in direct HTTPS requests to Groq.

5. **Companion Setup & Settings (`MainActivity`)**
   - Step-by-step onboarding checklist to enable the keyboard in Android Settings and grant microphone permissions.
   - Live "Test Key" button to verify Groq API connectivity instantly.
   - Style preset selection and custom vocabulary editor.
   - Built-in live test field to try dictation immediately without leaving the app.

---

## Project Structure

```
android/
├── app/
│   ├── build.gradle.kts
│   └── src/
│       ├── main/
│       │   ├── AndroidManifest.xml
│       │   ├── res/
│       │   │   └── xml/method.xml       # IME definition
│       │   └── kotlin/com/suki/voice/
│       │       ├── MainActivity.kt      # Companion onboarding & settings
│       │       ├── SukiImeService.kt    # InputMethodService keyboard
│       │       ├── api/
│       │       │   └── GroqClient.kt    # Whisper + Llama pipeline
│       │       ├── audio/
│       │       │   └── AudioRecorder.kt # In-memory 16kHz PCM/WAV capture
│       │       ├── data/
│       │       │   └── PreferencesManager.kt # EncryptedSharedPreferences
│       │       └── ui/
│       │           ├── SukiKeyboardView.kt  # Compose keyboard & waveform
│       │           └── theme/               # Braun / Obsidian palette
│       └── test/
│           └── kotlin/com/suki/voice/
│               └── GroqGuardrailTest.kt     # Guardrail and WAV tests
├── build.gradle.kts
└── gradle/
```

---

## Building & Installing

### Prerequisites
- JDK 17 or JDK 21 (e.g. bundled Android Studio JBR).
- Android SDK with platform `android-36` and build-tools `36.1.0`.

### Build Debug APK
```bash
cd android
./gradlew assembleDebug
```
Output APK: `android/app/build/outputs/apk/debug/app-debug.apk`

### Install onto Device / Emulator via ADB
```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

---

## Testing & Usage Instructions

1. Open **Suki Voice** on your Android device.
2. Complete the setup checklist:
   - Tap **Enable** to turn on **Suki Voice Keyboard** in *System Settings > Languages & Input / On-screen keyboard*.
   - Tap **Allow** to grant **Microphone** permission.
   - Enter your **Groq API Key** and tap **Test Key** to verify connectivity.
3. Open any text field (in WhatsApp, Notes, Slack, or the in-app test field).
4. Switch to Suki Voice Keyboard:
   - Tap the keyboard switcher icon in your navigation bar or long-press the spacebar.
5. Tap the **Microphone** button to start dictation.
6. Speak your thoughts. When finished, tap **Stop**.
7. Your formatted, polished text will be automatically typed directly into the active field!
