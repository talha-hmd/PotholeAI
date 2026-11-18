# Security Policy

## Supported Versions

The latest `main` branch of **PotholeAI** is actively maintained for the FAST-NUCES Lahore AI Course Project (2026).

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |

## Security Practices

- **Client-Side Media Processing:** Uploaded road images, videos, and live webcam streams (`navigator.mediaDevices.getUserMedia`) are processed locally in the browser session using object URLs (`URL.createObjectURL`) and revoked when removed.
- **No Hardcoded Secrets:** No API keys, credentials, or private tokens are stored in the repository. Environment-specific variables must be stored in local `.env.local` files (which are excluded via `.gitignore`).
- **Strict Dependency Hygiene:** All third-party dependencies are locked via `package-lock.json`.

## Reporting a Vulnerability

If you discover a security issue in this repository, please report it privately to the project maintainers rather than opening a public issue.
