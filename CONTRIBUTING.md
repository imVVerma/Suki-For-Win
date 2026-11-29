# Contributing to Suki for Windows

Thank you for your interest in improving Suki! We welcome bug reports, feature suggestions, documentation enhancements, and code contributions.

## Development Setup

1. **Prerequisites**:
   - [Rust](https://rustup.rs/) (2021 edition)
   - [Node.js](https://nodejs.org/) (v18+)
   - Microsoft C++ Build Tools (Desktop development with C++)

2. **Clone & Install**:
   ```powershell
   git clone https://github.com/imVVerma/Suki-For-Win.git
   cd Suki-For-Win
   npm install
   ```

3. **Running Locally**:
   ```powershell
   npm run tauri dev
   ```

4. **Running Tests & Quality Checks**:
   ```powershell
   npm run build
   cd src-tauri
   cargo test
   ```

## Guidelines

- Keep PRs scoped to a single improvement or bug fix.
- Ensure all 10 Rust unit tests pass and the frontend compiles cleanly before submitting.
- Avoid introducing external CLI dependencies or sub-processes (such as ffmpeg) to keep the core lightweight and portable.
- Adhere to the local-first privacy model: audio buffers and history must remain on-device.
