# Security Policy

## Supported Versions

Only the latest released version receives security updates.

| Version | Supported          |
| ------- | ------------------ |
| 0.1.x   | :white_check_mark: |
| < 0.1   | :x:                |

## Security Model & Sensitive Data

- **API Keys**: Groq API keys are stored via the Windows Data Protection API (DPAPI) and Windows Credential Manager using the `keyring` crate. They are never kept in plaintext on disk or in browser `localStorage`.
- **Audio Capture**: Microphones are sampled in-memory only. Audio WAV buffers are never written to disk or temp directories.
- **IPC Boundaries**: Content Security Policy restricts connections strictly to `ipc:`.

## Reporting a Vulnerability

If you discover a security issue or vulnerability, please do not open a public issue. Instead, report it privately via GitHub Security Advisories:

1. Navigate to the **Security** tab of this repository.
2. Click **Report a vulnerability**.
3. Provide a detailed summary, steps to reproduce, and potential impact.

We aim to acknowledge reports within 48 hours and release patches promptly.
