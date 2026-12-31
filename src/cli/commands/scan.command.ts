import type { AppServices } from '../../platform/platform.factory.js';
import { formatPortsTableText } from '../../utils/formatters.js';
import { parseScanCliOptions } from '../options/cli.options.js';

export async function runScanCommand(
  services: AppServices,
  rawOptions: Record<string, unknown>,
): Promise<number> {
  const options = parseScanCliOptions(rawOptions);
  const result = await services.scanService.scan({
    includeEstablished: options.established,
    includeUdp: !options.noUdp,
    filter: {
      port: options.port,
      pid: options.pid,
      processName: options.process,
      protocol: options.protocol,
      state: options.state,
      localAddress: options.address,
      search: options.search,
    },
  });

  if (options.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    return 0;
  }

  process.stdout.write(`${formatPortsTableText(result.entries, result.summary)}\n`);
  if (result.warnings.length > 0) {
    process.stderr.write('\nWarnings:\n');
    for (const warning of result.warnings) {
      process.stderr.write(`  - ${warning}\n`);
    }
  }
  return 0;
}
