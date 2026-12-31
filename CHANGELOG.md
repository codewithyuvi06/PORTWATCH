# Changelog

All notable changes to PORTWATCH will be documented in this file.

## [1.0.0] - 2026-12-31

### Added
- Modular layered architecture separating CLI, TUI, core services, and platform providers.
- Windows port discovery via `Get-NetTCPConnection` and `Get-NetUDPEndpoint` with `netstat.exe -ano` fallback for restricted/non-CIM environments.
- Windows batch process identification via `Get-CimInstance Win32_Process` with `Get-Process` fallback and optional owner/command-line inspection.
- Safe Windows process termination via `taskkill.exe` with strict PID validation, critical system process guards, self-termination protection, and explicit confirmation (plus separate confirmation for process trees).
- Interactive React + Ink TUI with Dashboard, Ports Explorer, Process Inspection, Help screen, and Confirmation Dialog.
- Live monitoring service with configurable interval, pause/resume, overlap prevention, and added/removed/changed diff detection.
- Commander CLI supporting `portwatch`, `scan`, `inspect`, `kill`, and `monitor` commands with JSON output and meaningful exit codes.
- Explicit `PlatformNotSupportedError` boundaries for Linux and macOS future implementations.
- Unit tests, safe read-only Windows integration tests, ESLint/Prettier config, and complete documentation.
