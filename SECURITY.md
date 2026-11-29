# Security Policy

## Supported Versions

The latest `main` branch of **PotholeAI** is actively maintained for the FAST-NUCES Lahore AI Course Project (2026).

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |

## Security Practices

- **Server-side detection.** Previews stay in the browser. When a scan runs, the selected image, captured camera still, or video is sent to the configured FastAPI server. The live camera stream stays in the browser. The server removes staged video files when a job finishes or is cancelled. It keeps up to four temporary annotated exports for up to 15 minutes, accessible through private download links. Summary cards use local statistics. Hosting and proxy access logs can retain request metadata.
- **Upload safeguards.** Image and video routes validate size and media format. Each API worker limits scan requests per IP and across all clients before multipart parsing. Image and video scans share one slot across API processes using the same local temporary directory. CORS grants browser access to configured origins. The endpoints accept anonymous requests, so use network-level access restrictions for a team-only demo.
- **Secrets and model weights.** Keep local credentials in ignored environment files and server credentials in the host environment. Values prefixed with `VITE_` are public. Mount the trusted checkpoint read-only and keep it outside Git and container images.
- **Dependencies.** Frontend versions are locked by `Website/package-lock.json`. Direct backend versions are pinned in `Website/backend/requirements.txt`.

## Reporting a Vulnerability

If you discover a security issue in this repository, please report it privately to the project maintainers rather than opening a public issue.
