# Platform Support Matrix

| Platform | Status | Port Discovery | Process Identification | Process Termination |
| --- | --- | --- | --- | --- |
| **Windows** (`win32`) | Supported (v1.0.0) | `Get-NetTCPConnection` + `Get-NetUDPEndpoint` (fallback: `netstat.exe -ano`) | `Get-CimInstance Win32_Process` (fallback: `Get-Process`) | `taskkill.exe` with strict argument array and safety guards |
| **Linux** (`linux`) | Not implemented | Throws `PlatformNotSupportedError` (planned: `ss -tulpnH` / `/proc/net`) | Throws `PlatformNotSupportedError` (planned: `/proc/<pid>`) | Throws `PlatformNotSupportedError` (planned: `process.kill` SIGTERM/SIGKILL) |
| **macOS** (`darwin`) | Not implemented | Throws `PlatformNotSupportedError` (planned: `lsof -nP -i`) | Throws `PlatformNotSupportedError` (planned: `ps` / `libproc`) | Throws `PlatformNotSupportedError` (planned: `process.kill` SIGTERM/SIGKILL) |

## Windows Notes

- Both IPv4 and IPv6 endpoints are supported (including IPv4-mapped IPv6 addresses such as `::ffff:127.0.0.1`).
- Windows PowerShell 5.1 returns a single JSON object instead of a 1-element array from `ConvertTo-Json` in certain contexts; PORTWATCH normalizes both shapes.
- Numeric TCP state values from older/localized APIs are mapped to canonical states (`LISTEN`, `ESTABLISHED`, `TIME_WAIT`, etc.).
- Process ownership (`GetOwner`) is queried only during individual process inspection to keep batch scans fast.
- Critical Windows system processes and PIDs `0` and `4` are unconditionally protected from termination.
