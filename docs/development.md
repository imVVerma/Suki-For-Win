# Development Guide

This document covers local setup, running tests, and compiling production builds.

## Prerequisites

- **[Rust Toolchain](https://rustup.rs/)** (edition 2021, stable channel)
- **[Node.js](https://nodejs.org/)** (v18 or newer)
- **Microsoft C++ Build Tools** (Visual Studio Installer with *Desktop development with C++*)
- **[Free Groq API Key](https://console.groq.com/keys)** for Whisper & Llama services

## Setup & Running Locally

1. **Clone the repository**:
   ```powershell
   git clone https://github.com/imVVerma/Suki-For-Win.git
   cd Suki-For-Win
   ```

2. **Install frontend dependencies**:
   ```powershell
   npm install
   ```

3. **Start local dev server with hot reload**:
   ```powershell
   npm run tauri dev
   ```

## Running Tests

Verify all frontend and backend checks pass:

```powershell
# Type check and build frontend
npm run build

# Run Rust unit tests (audio, database, prompt guardrails)
cd src-tauri
cargo test
```

## Creating Release Builds

Compile standalone binaries, NSIS setup wizards, and MSI installers:

```powershell
npm run tauri build
```

Generated outputs are placed in:
- `src-tauri/target/release/suki-win.exe` (Standalone executable)
- `src-tauri/target/release/bundle/nsis/Suki_0.1.0_x64-setup.exe` (NSIS installer)
- `src-tauri/target/release/bundle/msi/Suki_0.1.0_x64_en-US.msi` (MSI installer)
