import type { PortProcessEntry, ScanSummary } from '../core/models/connection.model.js';

export function truncateText(value: string, maxLength: number): string {
  if (maxLength <= 0) {
    return '';
  }
  if (value.length <= maxLength) {
    return value;
  }
  if (maxLength <= 3) {
    return value.slice(0, maxLength);
  }
  return `${value.slice(0, maxLength - 1)}…`;
}

export function padRight(value: string, width: number): string {
  if (value.length >= width) {
    return truncateText(value, width);
  }
  return value + ' '.repeat(width - value.length);
}

export function padLeft(value: string, width: number): string {
  if (value.length >= width) {
    return truncateText(value, width);
  }
  return ' '.repeat(width - value.length) + value;
}

export function formatTimestamp(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return isoTimestamp;
  }
  return date.toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatDateTime(isoTimestamp: string | null): string {
  if (!isoTimestamp) {
    return 'Unavailable';
  }
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return isoTimestamp;
  }
  return date.toLocaleString('en-US', {
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatBytes(bytes: number | null): string {
  if (bytes === null || bytes < 0 || !Number.isFinite(bytes)) {
    return 'Unavailable';
  }
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  const formatted = unitIndex === 0 ? String(Math.round(value)) : value.toFixed(1);
  return `${formatted} ${units[unitIndex] ?? 'B'}`;
}

export function formatAddress(address: string, maxLength = 24): string {
  return truncateText(address, maxLength);
}

export function formatPortsTableText(
  entries: readonly PortProcessEntry[],
  summary?: ScanSummary,
): string {
  const lines: string[] = [];

  if (summary) {
    lines.push(
      `TCP Listening: ${summary.listeningTcpCount} | UDP Endpoints: ${summary.udpEndpointCount} | Unique Processes: ${summary.uniqueProcessCount} | Total Shown: ${entries.length}`,
    );
    lines.push('');
  }

  if (entries.length === 0) {
    lines.push('No matching ports found.');
    return lines.join('\n');
  }

  const header = [
    padLeft('PORT', 6),
    padRight('PROTO', 5),
    padRight('LOCAL ADDRESS', 24),
    padLeft('PID', 8),
    padRight('PROCESS', 26),
    padRight('STATE', 12),
  ].join('  ');

  lines.push(header);
  lines.push('-'.repeat(header.length));

  for (const entry of entries) {
    const pidText = entry.endpoint.pid !== null ? String(entry.endpoint.pid) : '-';
    const row = [
      padLeft(String(entry.endpoint.localPort), 6),
      padRight(entry.endpoint.protocol, 5),
      padRight(entry.endpoint.localAddress, 24),
      padLeft(pidText, 8),
      padRight(entry.processName, 26),
      padRight(entry.endpoint.state, 12),
    ].join('  ');
    lines.push(row);
  }

  return lines.join('\n');
}

export function sanitizeProcessName(name: string): string {
  return name
    .trim()
    .replace(/\.exe$/i, '')
    .toLowerCase();
}
