import type { AppServices } from '../../platform/platform.factory.js';
import { formatBytes, formatDateTime, padLeft, padRight } from '../../utils/formatters.js';
import { parseInspectCliOptions } from '../options/cli.options.js';

export async function runInspectCommand(
  services: AppServices,
  rawOptions: Record<string, unknown>,
): Promise<number> {
  const options = parseInspectCliOptions(rawOptions);
  const inspection = await services.scanService.inspectProcess(options.pid);

  if (options.json) {
    process.stdout.write(`${JSON.stringify(inspection, null, 2)}\n`);
    return 0;
  }

  const { process: proc, endpoints, parentProcess, isProtected, protectionReason } = inspection;
  const parentLabel =
    proc.parentPid !== null
      ? `${proc.parentPid}${parentProcess?.name ? ` (${parentProcess.name})` : ''}`
      : 'Unavailable';

  const lines = [
    `Process Details: ${proc.name} (PID ${proc.pid})`,
    '='.repeat(56),
    `${padRight('PID:', 18)} ${proc.pid}`,
    `${padRight('Name:', 18)} ${proc.name}`,
    `${padRight('Executable Path:', 18)} ${proc.executablePath ?? 'Unavailable'}`,
    `${padRight('Parent Process:', 18)} ${parentLabel}`,
    `${padRight('Start Time:', 18)} ${formatDateTime(proc.startTime)}`,
    `${padRight('Owner:', 18)} ${proc.owner ?? 'Unavailable'}`,
    `${padRight('Memory (RSS):', 18)} ${formatBytes(proc.memoryBytes)}`,
    `${padRight('Access Status:', 18)} ${proc.accessStatus}`,
    `${padRight('Protected:', 18)} ${isProtected ? `Yes (${protectionReason ?? 'System guard'})` : 'No'}`,
  ];

  if (proc.commandLine) {
    lines.push(`${padRight('Command Line:', 18)} ${proc.commandLine}`);
  }
  if (proc.warning) {
    lines.push(`${padRight('Note:', 18)} ${proc.warning}`);
  }

  lines.push('');
  lines.push(`Associated Endpoints (${endpoints.length}):`);
  if (endpoints.length === 0) {
    lines.push('  No active network endpoints associated with this PID.');
  } else {
    lines.push(
      `  ${padLeft('PORT', 6)}  ${padRight('PROTO', 5)}  ${padRight('LOCAL ADDRESS', 24)}  ${padRight('FAMILY', 6)}  ${padRight('STATE', 12)}`,
    );
    for (const ep of endpoints) {
      lines.push(
        `  ${padLeft(String(ep.localPort), 6)}  ${padRight(ep.protocol, 5)}  ${padRight(ep.localAddress, 24)}  ${padRight(ep.addressFamily, 6)}  ${padRight(ep.state, 12)}`,
      );
    }
  }

  process.stdout.write(`${lines.join('\n')}\n`);
  return 0;
}
