import { z } from 'zod';
import { SystemError } from '../../core/errors/system.error.js';
import type {
  IPortProvider,
  PortDiscoveryOptions,
  PortDiscoveryResult,
} from '../../core/interfaces/port-provider.interface.js';
import type { AddressFamily, ConnectionState, PortEndpoint } from '../../core/models/port.model.js';
import { defaultCommandExecutor, type ICommandExecutor } from '../../utils/command-executor.js';
import { logger } from '../../utils/logger.js';

const rawTcpSchema = z.object({
  LocalAddress: z.string(),
  LocalPort: z.number().int().min(0).max(65535),
  RemoteAddress: z.string().nullable().optional(),
  RemotePort: z.number().int().min(0).max(65535).nullable().optional(),
  State: z.union([z.string(), z.number()]).nullable().optional(),
  OwningProcess: z.number().int().min(0).nullable().optional(),
});

const rawUdpSchema = z.object({
  LocalAddress: z.string(),
  LocalPort: z.number().int().min(0).max(65535),
  OwningProcess: z.number().int().min(0).nullable().optional(),
});

const rawDiscoveryPayloadSchema = z.object({
  tcp: z.union([z.array(rawTcpSchema), rawTcpSchema, z.null()]).optional(),
  udp: z.union([z.array(rawUdpSchema), rawUdpSchema, z.null()]).optional(),
  tcpError: z.string().nullable().optional(),
  udpError: z.string().nullable().optional(),
});

export type RawWindowsTcpRecord = z.infer<typeof rawTcpSchema>;
export type RawWindowsUdpRecord = z.infer<typeof rawUdpSchema>;

const WINDOWS_TCP_STATE_NUMBERS: Record<number, ConnectionState> = {
  1: 'CLOSED',
  2: 'LISTEN',
  3: 'SYN_SENT',
  4: 'SYN_RECEIVED',
  5: 'ESTABLISHED',
  6: 'FIN_WAIT_1',
  7: 'FIN_WAIT_2',
  8: 'CLOSE_WAIT',
  9: 'CLOSING',
  10: 'LAST_ACK',
  11: 'TIME_WAIT',
  12: 'DELETE_TCB',
  100: 'BOUND',
};

export function normalizeTcpState(rawState: string | number | null | undefined): ConnectionState {
  if (rawState === null || rawState === undefined) {
    return 'UNKNOWN';
  }

  if (typeof rawState === 'number') {
    return WINDOWS_TCP_STATE_NUMBERS[rawState] ?? 'UNKNOWN';
  }

  const normalized = rawState.trim().toUpperCase().replace(/\s+/g, '_');
  switch (normalized) {
    case 'LISTEN':
    case 'LISTENING':
      return 'LISTEN';
    case 'ESTABLISHED':
      return 'ESTABLISHED';
    case 'BOUND':
      return 'BOUND';
    case 'SYNSENT':
    case 'SYN_SENT':
      return 'SYN_SENT';
    case 'SYNRECEIVED':
    case 'SYN_RECEIVED':
      return 'SYN_RECEIVED';
    case 'FINWAIT1':
    case 'FIN_WAIT_1':
      return 'FIN_WAIT_1';
    case 'FINWAIT2':
    case 'FIN_WAIT_2':
      return 'FIN_WAIT_2';
    case 'CLOSEWAIT':
    case 'CLOSE_WAIT':
      return 'CLOSE_WAIT';
    case 'CLOSING':
      return 'CLOSING';
    case 'LASTACK':
    case 'LAST_ACK':
      return 'LAST_ACK';
    case 'TIMEWAIT':
    case 'TIME_WAIT':
      return 'TIME_WAIT';
    case 'CLOSED':
      return 'CLOSED';
    case 'DELETETCB':
    case 'DELETE_TCB':
      return 'DELETE_TCB';
    default:
      return 'UNKNOWN';
  }
}

export function detectAddressFamily(address: string): AddressFamily {
  const trimmed = address.trim();
  if (!trimmed) {
    return 'unknown';
  }
  if (trimmed.includes(':')) {
    return 'IPv6';
  }
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(trimmed)) {
    return 'IPv4';
  }
  return 'unknown';
}

export function buildEndpointId(
  protocol: 'TCP' | 'UDP',
  localAddress: string,
  localPort: number,
  state: ConnectionState,
  remoteAddress?: string | null,
  remotePort?: number | null,
): string {
  const remotePart =
    remoteAddress && remotePort !== null && remotePort !== undefined && remotePort > 0
      ? `->${remoteAddress}:${remotePort}`
      : '';
  return `${protocol}|${localAddress}|${localPort}|${state}${remotePart}`;
}

export function parseWindowsTcpConnections(
  raw: RawWindowsTcpRecord | RawWindowsTcpRecord[] | null | undefined,
  includeEstablished = false,
): PortEndpoint[] {
  if (!raw) {
    return [];
  }
  const items = Array.isArray(raw) ? raw : [raw];
  const endpoints: PortEndpoint[] = [];

  for (const item of items) {
    const state = normalizeTcpState(item.State);
    const isListening = state === 'LISTEN';
    if (!includeEstablished && !isListening) {
      continue;
    }

    const remoteAddress = item.RemoteAddress ?? null;
    const remotePort = item.RemotePort ?? null;
    const pid =
      item.OwningProcess !== null && item.OwningProcess !== undefined ? item.OwningProcess : null;

    endpoints.push({
      id: buildEndpointId(
        'TCP',
        item.LocalAddress,
        item.LocalPort,
        state,
        remoteAddress,
        remotePort,
      ),
      protocol: 'TCP',
      localAddress: item.LocalAddress,
      localPort: item.LocalPort,
      remoteAddress: isListening ? null : remoteAddress,
      remotePort: isListening ? null : remotePort,
      addressFamily: detectAddressFamily(item.LocalAddress),
      state,
      pid,
      isListening,
    });
  }

  return endpoints;
}

export function parseWindowsUdpEndpoints(
  raw: RawWindowsUdpRecord | RawWindowsUdpRecord[] | null | undefined,
): PortEndpoint[] {
  if (!raw) {
    return [];
  }
  const items = Array.isArray(raw) ? raw : [raw];

  return items.map((item) => {
    const pid =
      item.OwningProcess !== null && item.OwningProcess !== undefined ? item.OwningProcess : null;
    const state: ConnectionState = 'BOUND';

    return {
      id: buildEndpointId('UDP', item.LocalAddress, item.LocalPort, state),
      protocol: 'UDP',
      localAddress: item.LocalAddress,
      localPort: item.LocalPort,
      remoteAddress: null,
      remotePort: null,
      addressFamily: detectAddressFamily(item.LocalAddress),
      state,
      pid,
      isListening: true,
    };
  });
}

export function parseNetstatOutput(output: string, options?: PortDiscoveryOptions): PortEndpoint[] {
  const includeEstablished = options?.includeEstablished ?? false;
  const includeUdp = options?.includeUdp ?? true;
  const endpoints: PortEndpoint[] = [];

  for (const rawLine of output.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) {
      continue;
    }
    const parts = line.split(/\s+/);
    const protoToken = parts[0]?.toUpperCase();

    if (protoToken === 'TCP' && parts.length >= 5) {
      const localParsed = splitHostPort(parts[1] ?? '');
      const remoteParsed = splitHostPort(parts[2] ?? '');
      const state = normalizeTcpState(parts[3]);
      const pidNum = Number.parseInt(parts[4] ?? '', 10);
      if (!localParsed) {
        continue;
      }
      const isListening = state === 'LISTEN';
      if (!includeEstablished && !isListening) {
        continue;
      }
      endpoints.push({
        id: buildEndpointId(
          'TCP',
          localParsed.address,
          localParsed.port,
          state,
          remoteParsed?.address ?? null,
          remoteParsed?.port ?? null,
        ),
        protocol: 'TCP',
        localAddress: localParsed.address,
        localPort: localParsed.port,
        remoteAddress: isListening ? null : (remoteParsed?.address ?? null),
        remotePort: isListening ? null : (remoteParsed?.port ?? null),
        addressFamily: detectAddressFamily(localParsed.address),
        state,
        pid: Number.isNaN(pidNum) ? null : pidNum,
        isListening,
      });
    } else if (protoToken === 'UDP' && includeUdp && parts.length >= 4) {
      const localParsed = splitHostPort(parts[1] ?? '');
      const pidNum = Number.parseInt(parts[3] ?? '', 10);
      if (!localParsed) {
        continue;
      }
      const state: ConnectionState = 'BOUND';
      endpoints.push({
        id: buildEndpointId('UDP', localParsed.address, localParsed.port, state),
        protocol: 'UDP',
        localAddress: localParsed.address,
        localPort: localParsed.port,
        remoteAddress: null,
        remotePort: null,
        addressFamily: detectAddressFamily(localParsed.address),
        state,
        pid: Number.isNaN(pidNum) ? null : pidNum,
        isListening: true,
      });
    }
  }

  return endpoints;
}

function splitHostPort(endpoint: string): { address: string; port: number } | null {
  const lastColon = endpoint.lastIndexOf(':');
  if (lastColon <= 0 || lastColon === endpoint.length - 1) {
    return null;
  }
  const rawAddress = endpoint.slice(0, lastColon).trim();
  const rawPort = endpoint.slice(lastColon + 1).trim();
  if (!/^\d+$/.test(rawPort)) {
    return null;
  }
  const port = Number.parseInt(rawPort, 10);
  if (port < 0 || port > 65535) {
    return null;
  }
  const address =
    rawAddress.startsWith('[') && rawAddress.endsWith(']') ? rawAddress.slice(1, -1) : rawAddress;
  return { address, port };
}

function buildDiscoveryScript(includeEstablished: boolean, includeUdp: boolean): string {
  const tcpCommand = includeEstablished
    ? 'Get-NetTCPConnection -ErrorAction Stop'
    : 'Get-NetTCPConnection -State Listen -ErrorAction Stop';

  const udpSnippet = includeUdp
    ? `try {
    $udp = @(Get-NetUDPEndpoint -ErrorAction Stop | ForEach-Object {
      [PSCustomObject]@{
        LocalAddress = [string]$_.LocalAddress
        LocalPort = [int]$_.LocalPort
        OwningProcess = [int]$_.OwningProcess
      }
    })
  } catch {
    $udpError = $_.Exception.Message
  }`
    : '$udp = @()';

  return `
$ErrorActionPreference = 'Stop'
$tcp = @()
$udp = @()
$tcpError = $null
$udpError = $null
try {
  $tcp = @(${tcpCommand} | ForEach-Object {
    [PSCustomObject]@{
      LocalAddress = [string]$_.LocalAddress
      LocalPort = [int]$_.LocalPort
      RemoteAddress = [string]$_.RemoteAddress
      RemotePort = [int]$_.RemotePort
      State = [string]$_.State
      OwningProcess = [int]$_.OwningProcess
    }
  })
} catch {
  $tcpError = $_.Exception.Message
}
${udpSnippet}
[PSCustomObject]@{
  tcp = $tcp
  udp = $udp
  tcpError = $tcpError
  udpError = $udpError
} | ConvertTo-Json -Compress -Depth 4
`.trim();
}

export class WindowsPortProvider implements IPortProvider {
  public readonly platformName = 'windows';

  constructor(private readonly executor: ICommandExecutor = defaultCommandExecutor) {}

  public async discoverPorts(options?: PortDiscoveryOptions): Promise<PortDiscoveryResult> {
    const includeEstablished = options?.includeEstablished ?? false;
    const includeUdp = options?.includeUdp ?? true;
    const script = buildDiscoveryScript(includeEstablished, includeUdp);
    const warnings: string[] = [];

    try {
      const result = await this.executor.execute(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
        { timeoutMs: 12000 },
      );

      if (result.exitCode === 0 && result.stdout.trim().length > 0) {
        const parsedJson: unknown = JSON.parse(result.stdout.trim());
        const validated = rawDiscoveryPayloadSchema.safeParse(parsedJson);

        if (!validated.success) {
          throw new SystemError(
            `Unexpected JSON structure returned by Windows port discovery: ${validated.error.message}`,
            'PARSE_ERROR',
          );
        }

        const payload = validated.data;
        if (payload.tcpError) {
          warnings.push(`TCP discovery warning: ${payload.tcpError}`);
        }
        if (payload.udpError) {
          warnings.push(`UDP discovery warning: ${payload.udpError}`);
        }

        const tcpEndpoints = parseWindowsTcpConnections(payload.tcp, includeEstablished);
        const udpEndpoints = includeUdp ? parseWindowsUdpEndpoints(payload.udp) : [];

        // If PowerShell CIM queries both failed, fall back to netstat for non-CIM environments.
        if (payload.tcpError && (!includeUdp || payload.udpError)) {
          logger.warn('PowerShell NetTCPIP discovery failed; attempting netstat fallback.');
          return this.discoverViaNetstatFallback(options, warnings);
        }

        return {
          endpoints: this.deduplicateEndpoints([...tcpEndpoints, ...udpEndpoints]),
          warnings,
        };
      }

      if (result.stderr.trim()) {
        warnings.push(`PowerShell port discovery stderr: ${result.stderr.trim()}`);
      }
      return this.discoverViaNetstatFallback(options, warnings);
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new SystemError(
          `Failed to parse JSON output from Windows port discovery: ${error.message}`,
          'PARSE_ERROR',
          { cause: error },
        );
      }
      if (error instanceof SystemError && error.code === 'PARSE_ERROR') {
        throw error;
      }
      logger.warn('Primary Windows port discovery failed; attempting netstat fallback.', {
        reason: error instanceof Error ? error.message : String(error),
      });
      warnings.push(
        `Primary PowerShell discovery unavailable: ${error instanceof Error ? error.message : String(error)}`,
      );
      return this.discoverViaNetstatFallback(options, warnings);
    }
  }

  private async discoverViaNetstatFallback(
    options: PortDiscoveryOptions | undefined,
    existingWarnings: string[],
  ): Promise<PortDiscoveryResult> {
    const netstatResult = await this.executor.execute('netstat.exe', ['-ano'], {
      timeoutMs: 10000,
    });
    if (netstatResult.exitCode !== 0) {
      throw new SystemError(
        netstatResult.stderr.trim() || `netstat.exe exited with code ${netstatResult.exitCode}.`,
        'COMMAND_FAILED',
      );
    }

    const endpoints = parseNetstatOutput(netstatResult.stdout, options);
    return {
      endpoints: this.deduplicateEndpoints(endpoints),
      warnings: [
        ...existingWarnings,
        'Using netstat.exe fallback because structured PowerShell networking cmdlets were unavailable.',
      ],
    };
  }

  private deduplicateEndpoints(endpoints: readonly PortEndpoint[]): PortEndpoint[] {
    const seen = new Set<string>();
    const result: PortEndpoint[] = [];
    for (const endpoint of endpoints) {
      const key = `${endpoint.id}|${endpoint.pid ?? 'null'}`;
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      result.push(endpoint);
    }
    return result;
  }
}
