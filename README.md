# PORTWATCH

**Know what's listening. Know what's running. Take control.**

PORTWATCH is a production-quality, operating-system-level port and process inspector CLI/TUI built with Node.js, TypeScript, React, and Ink.

## Problem Statement

During local development, debugging, and incident triage, engineers constantly run into questions like:

- *What process is holding port 3000 or 5432?*
- *Is this port bound to IPv4 loopback, all interfaces (`0.0.0.0`), or IPv6 (`::`)?*
- *Which parent process spawned that orphaned dev server?*
- *Did my background service actually close its port when I stopped it?*

On Windows, answering those questions usually means chaining `netstat -ano`, `tasklist`, and `taskkill` manually while parsing fragile text tables.

PORTWATCH replaces that workflow with structured OS discovery, instant search/filtering, rich process inspection, live monitoring, and guarded termination in one terminal tool.

## Features

- **Real OS Port Discovery**: Discovers active TCP listening ports and UDP endpoints, with optional established TCP connections, using structured PowerShell networking cmdlets (`Get-NetTCPConnection`, `Get-NetUDPEndpoint`). Includes a defensive `netstat.exe -ano` fallback.
- **Batch Process Identification**: Maps discovered PIDs through `Get-CimInstance Win32_Process`, with a `Get-Process` fallback, retrieving executable paths, parent PIDs, creation times, memory usage, and access status.
- **Process Inspection**: Inspect detailed metadata for any PID, including executable path, parent process, creation time, owner (when permitted), command line, memory usage, and associated endpoints.
- **Interactive Terminal UI**: Built with React and Ink, featuring a dashboard, Ports Explorer, process inspection, help screen, responsive tables, live diff counters, and keyboard navigation.
- **Search, Filter, and Sort**: Filter by port, PID, process name, protocol, connection state, local address, or free-text search. Sort discovered entries interactively.
- **Safe Process Termination**: Explicit confirmation dialog showing the target name, PID, and associated ports. Protects critical Windows system processes and PORTWATCH itself. Process-tree termination requires a separate confirmation.
- **Live Monitoring**: Configurable refresh interval (default 2000ms), pause/resume controls, overlap-free scan scheduling, and added/removed/changed endpoint detection.
- **Scriptable CLI**: Non-interactive `scan`, `inspect`, `kill`, and `monitor` commands with JSON output where supported and meaningful exit codes.

## Architecture

PORTWATCH uses a modular layered architecture:

- `src/cli/` — Commander CLI parsing, option validation, and command handlers.
- `src/core/` — Platform-agnostic models, provider interfaces, typed errors, and core services (`PortService`, `ProcessService`, `ScanService`, `MonitorService`). Core services do not execute OS commands directly.
- `src/platform/` — OS-specific implementations behind shared interfaces (`windows/` implemented; `linux/` and `macos/` explicitly throw `PlatformNotSupportedError` until implemented).
- `src/tui/` — React + Ink interactive UI components, screens, navigation controller, and theme.
- `src/utils/` — Safe `execFile` subprocess executor, platform detector, Zod validators, logger with path redaction, and formatters.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for detailed design decisions and data flow.

## Technology Stack

- **Runtime**: Node.js >= 20
- **Language**: TypeScript (strict mode, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`)
- **TUI**: React 18 + Ink 5
- **CLI**: Commander 12
- **Validation**: Zod 4
- **Testing**: Vitest 5
- **Linting / Formatting**: ESLint 10 + `typescript-eslint` + Prettier 3

## Prerequisites

- **Operating System**: Windows 10/11 (current v1.0.0 implementation)
- **Node.js**: v20.0.0 or later
- **PowerShell**: Windows PowerShell 5.1+ or PowerShell 7+

## Installation

### From Source

```powershell
git clone https://github.com/codewithyuvi06/PORTWATCH.git
cd PortWatch
npm ci
npm run build
npm link
```

After `npm link`, `portwatch` is available globally in your terminal.

To unlink later:

```powershell
npm unlink -g portwatch
```

## Development Setup

```powershell
npm ci
npm run typecheck
npm run lint
npm test
npm run build
```

Run directly during development without building:

```powershell
npm run dev
npm run dev -- scan --protocol tcp
```

## Usage Examples

```powershell
# Launch the interactive TUI
portwatch

# List listening TCP ports and UDP endpoints
portwatch scan

# Filter by port, PID, process, or protocol
portwatch scan --port 4000
portwatch scan --pid 1234
portwatch scan --process node
portwatch scan --protocol tcp

# Filter by state or local address
portwatch scan --state LISTEN
portwatch scan --address 127.0.0.1

# Search and include established TCP connections
portwatch scan --search node
portwatch scan --established

# Disable UDP discovery
portwatch scan --no-udp

# JSON output
portwatch scan --process node --json

# Inspect a process
portwatch inspect --pid 1234
portwatch inspect --pid 1234 --json

# Safely terminate a process (prompts for confirmation)
portwatch kill --pid 1234

# Force termination
portwatch kill --pid 1234 --force

# Terminate a process tree (requires separate confirmation)
portwatch kill --pid 1234 --tree

# Non-interactive termination with explicit confirmations
portwatch kill --pid 1234 --yes
portwatch kill --pid 1234 --tree --yes --confirm-tree

# Live monitoring
portwatch monitor --interval 3000
portwatch monitor --interval 2000 --plain

# Version and help
portwatch --version
portwatch --help
```

### CLI Commands

 `portwatch` - Launch interactive TUI
 `portwatch scan` - Discover and filter ports and endpoints
 `portwatch inspect` - Inspect a process by PID
 `portwatch kill` - Safely terminate a process
 `portwatch monitor` - Monitor endpoint changes

### Scan Options

 `-p, --port <port>` - Filter by port
 `--pid <pid>` - Filter by process ID
 `--process <name>` - Filter by process name
 `--protocol <protocol>` - Filter by TCP or UDP
 `--state <state>` - Filter by connection state
 `--address <address>` - Filter by local address
 `-s, --search <query>` - Free-text search
 `-e, --established` - Include established TCP connections
 `--no-udp` - Exclude UDP endpoints
 `--json` - Output structured JSON

### Inspect Options

 `--pid <pid>` - Required process ID
 `--json` - Output structured JSON

### Kill Options

 `--pid <pid>` - Required process ID
 `-f, --force` - Force termination
 `-t, --tree` - Include child processes
 `-y, --yes` - Confirm termination non-interactively
 `--confirm-tree` - Explicitly confirm process-tree termination

**Safety note:** Non-interactive process-tree termination requires both `--yes` and `--confirm-tree`. PORTWATCH does not silently terminate a process tree.

### Monitor Options

 `-i, --interval <ms>` - Refresh interval (default 2000ms)
 `-p, --port <port>` - Filter by port
 `--protocol <protocol>` - Filter by protocol
 `-s, --search <query>` - Filter by search query
 `-e, --established` - Include established TCP connections
 `--plain` - Use plain-text monitoring instead of the interactive TUI

When running without an interactive terminal, monitoring automatically uses plain-text output.

### Exit Codes

 `0` - Success or user-cancelled confirmation
 `1` - Runtime error, validation failure, permission error, or termination failure
 `2` - Invalid CLI usage or missing required non-interactive confirmation
 `3` - Unsupported operating system

## Keyboard Shortcuts (TUI)

### Dashboard and Ports Explorer

 `↑` / `↓` - Move row selection
 `PgUp` / `PgDn` - Move selection by page
 `Enter` - Inspect selected process
 `R` - Manual refresh
 `F` or `/` - Activate search
 `P` - Cycle protocol filter (`ALL` / `TCP` / `UDP`)
 `E` - Toggle established TCP connections
 `S` - Cycle sort field
 `O` - Toggle sort direction
 `M` - Pause / resume live monitoring
 `Tab` - Switch between Dashboard and Ports Explorer
 `K` - Open termination confirmation
 `?` - Open / close help
 `Esc` / `Backspace` - Navigate back or clear search
 `Q` or `Ctrl+C` - Quit cleanly

### Process Inspection and Help

 `K` - Open termination confirmation (process screen)
 `R` - Refresh
 `Esc` - Return to previous screen
 `?` - Open / close help
 `Q` or `Ctrl+C` - Quit

### Termination Confirmation Dialog

 `Y` - Confirm termination
 `F` - Toggle graceful / force mode
 `T` - Enable process-tree termination; press again to separately confirm
 `N` or `Esc` - Cancel termination

The confirmation dialog captures keyboard input exclusively while active. Search mode similarly captures printable keys so they cannot accidentally trigger global shortcuts.

## Windows Permissions and Limitations

- **Standard user privileges**: You can discover most listening TCP/UDP endpoints and inspect processes running under your user account.
- **Administrator privileges**: Executable paths, command lines, process owners, and termination of elevated or service processes may require an elevated terminal.
- **Protected processes**: PORTWATCH blocks termination of critical Windows processes and its own PID regardless of elevation.
- **Restricted environments**: When networking or process inspection cmdlets are unavailable, PORTWATCH uses fallback mechanisms where supported and reports reduced metadata through warnings.

## Platform Support Status

 Windows | Supported (v1.0.0) - `Get-NetTCPConnection`, `Get-NetUDPEndpoint`, `Get-CimInstance Win32_Process`, `taskkill.exe`
 Linux | Not implemented | Planned: `ss -tulpnH`, `/proc/net`, `/proc/<pid>`
 macOS | Not implemented | Planned: `lsof -nP -i`, `ps`, `libproc`

See [docs/PLATFORM-SUPPORT.md](docs/PLATFORM-SUPPORT.md) for details.

## Testing

```powershell
# Run all unit and safe read-only integration tests
npm test

# Run only unit tests
npm run test:unit

# Run only integration tests
npm run test:integration
```

Automated tests are designed to avoid terminating real user or system processes. Unit tests use mocked provider interfaces and parser fixtures; integration tests perform read-only inspection and safety checks.

## Roadmap

- Linux provider implementation (`ss` + `/proc`).
- macOS provider implementation (`lsof` + `ps`).
- Persistent user configuration file (`~/.portwatchrc.json`).
- Named port bookmarks and watch alerts.
- Terminal screenshots.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development setup, testing guidelines, and contribution standards.

## License

MIT — see [LICENSE](LICENSE).
