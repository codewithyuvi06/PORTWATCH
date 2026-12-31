# Architecture

PORTWATCH is structured around clean dependency boundaries so operating-system integration can evolve independently from business logic, CLI parsing, and terminal rendering.

## Layered Structure

```text
CLI / TUI Presentation Layer (src/cli, src/tui)
        │
        ▼
Core Services Layer (src/core/services)
  - PortService      (discovery delegation, filtering, sorting)
  - ProcessService   (batch lookup, safety assessment, guarded termination)
  - ScanService      (orchestration, PID→process mapping, inspection, diffing)
  - MonitorService   (interval scheduling, pause/resume, overlap prevention)
        │
        ▼
Interfaces & Models (src/core/interfaces, src/core/models, src/core/errors)
  - IPortProvider
  - IProcessProvider
  - IProcessManager
        │
        ▼
Platform Implementations (src/platform/*)
  - windows/  (implemented in v1.0.0)
  - linux/    (explicit PlatformNotSupportedError)
  - macos/    (explicit PlatformNotSupportedError)
        │
        ▼
System Execution Utilities (src/utils/command-executor.ts)
  - Safe execFile wrapper (shell: false, timeout, maxBuffer)
```

## Key Design Principles

1. **No OS calls in core services**: `ScanService`, `PortService`, `ProcessService`, and `MonitorService` operate purely on injected interfaces.
2. **Batch OS lookups**: Process identification queries all unique discovered PIDs in a single PowerShell call rather than spawning one subprocess per port.
3. **Structured data first**: On Windows, `Get-NetTCPConnection`, `Get-NetUDPEndpoint`, and `Get-CimInstance Win32_Process` emit structured JSON validated via Zod. Fallbacks (`netstat.exe -ano`, `Get-Process`) trigger only if CIM/WMI is unavailable.
4. **Safe subprocess execution**: `SafeCommandExecutor` invokes binaries with `execFile` and `shell: false`, strict argument arrays, timeouts, and buffer caps. All numeric identifiers (ports, PIDs, intervals) are validated with Zod before use.
5. **Typed errors**: Failures surface as `ValidationError`, `PlatformNotSupportedError`, `CommandTimeoutError`, `PermissionDeniedError`, `ProcessNotFoundError`, `ProtectedProcessError`, or `SystemError`.
6. **Non-overlapping monitoring**: `MonitorService` uses `setTimeout` chained after each scan finishes plus an `isScanning` guard, preventing overlapping PowerShell invocations even on slow machines.
7. **Input-mode isolation in TUI**: Active search input and the termination confirmation dialog take exclusive keyboard focus so global shortcuts (e.g., `Q`, `K`) cannot fire accidentally.
8. **Log path redaction**: Diagnostic logging masks OS usernames inside home/user directory paths (`C:\Users\<user>\...`, `/home/<user>/...`).

## Adding a New Platform Provider

To implement Linux or macOS support:

1. Implement `IPortProvider`, `IProcessProvider`, and `IProcessManager` inside `src/platform/<os>/`.
2. Normalize all raw OS output into `PortEndpoint` and `ProcessInfo` models.
3. Update `detectPlatform()` in `src/utils/platform-detector.ts` to mark `isSupported: true` for that OS.
4. Add unit tests with real sanitized fixtures in `tests/unit/` and safe read-only integration tests in `tests/integration/`.

No changes are required in `src/core/`, `src/cli/`, or `src/tui/`.
