import type { PortEndpoint } from '../../src/core/models/port.model.js';
import type { ProcessInfo } from '../../src/core/models/process.model.js';
import type {
  RawWindowsTcpRecord,
  RawWindowsUdpRecord,
} from '../../src/platform/windows/windows-port.provider.js';

export const SAMPLE_WINDOWS_TCP: RawWindowsTcpRecord[] = [
  {
    LocalAddress: '0.0.0.0',
    LocalPort: 4000,
    RemoteAddress: '0.0.0.0',
    RemotePort: 0,
    State: 'Listen',
    OwningProcess: 12340,
  },
  {
    LocalAddress: '::',
    LocalPort: 5432,
    RemoteAddress: '::',
    RemotePort: 0,
    State: 2, // numeric Listen enum
    OwningProcess: 4512,
  },
  {
    LocalAddress: '127.0.0.1',
    LocalPort: 3000,
    RemoteAddress: '127.0.0.1',
    RemotePort: 55100,
    State: 'Established',
    OwningProcess: 12340,
  },
  {
    LocalAddress: '127.0.0.1',
    LocalPort: 445,
    RemoteAddress: '0.0.0.0',
    RemotePort: 0,
    State: 'Listen',
    OwningProcess: 4,
  },
];

export const SAMPLE_WINDOWS_UDP: RawWindowsUdpRecord[] = [
  {
    LocalAddress: '0.0.0.0',
    LocalPort: 5353,
    OwningProcess: 2100,
  },
  {
    LocalAddress: '::1',
    LocalPort: 1900,
    OwningProcess: 2100,
  },
];

export const SAMPLE_NETSTAT_OUTPUT = `
Active Connections

  Proto  Local Address          Foreign Address        State           PID
  TCP    0.0.0.0:8080           0.0.0.0:0              LISTENING       8820
  TCP    [::]:3001              [::]:0                 LISTENING       9910
  TCP    127.0.0.1:8080         127.0.0.1:52010        ESTABLISHED     8820
  UDP    0.0.0.0:5353           *:*                                    2100
  UDP    [::1]:123              *:*                                    1200
`;

export const SAMPLE_ENDPOINTS: PortEndpoint[] = [
  {
    id: 'TCP|0.0.0.0|4000|LISTEN',
    protocol: 'TCP',
    localAddress: '0.0.0.0',
    localPort: 4000,
    remoteAddress: null,
    remotePort: null,
    addressFamily: 'IPv4',
    state: 'LISTEN',
    pid: 12340,
    isListening: true,
  },
  {
    id: 'TCP|::|5432|LISTEN',
    protocol: 'TCP',
    localAddress: '::',
    localPort: 5432,
    remoteAddress: null,
    remotePort: null,
    addressFamily: 'IPv6',
    state: 'LISTEN',
    pid: 4512,
    isListening: true,
  },
  {
    id: 'UDP|0.0.0.0|5353|BOUND',
    protocol: 'UDP',
    localAddress: '0.0.0.0',
    localPort: 5353,
    remoteAddress: null,
    remotePort: null,
    addressFamily: 'IPv4',
    state: 'BOUND',
    pid: 2100,
    isListening: true,
  },
  {
    id: 'TCP|127.0.0.1|3000|ESTABLISHED->127.0.0.1:55100',
    protocol: 'TCP',
    localAddress: '127.0.0.1',
    localPort: 3000,
    remoteAddress: '127.0.0.1',
    remotePort: 55100,
    addressFamily: 'IPv4',
    state: 'ESTABLISHED',
    pid: 12340,
    isListening: false,
  },
  {
    id: 'TCP|0.0.0.0|9999|LISTEN',
    protocol: 'TCP',
    localAddress: '0.0.0.0',
    localPort: 9999,
    remoteAddress: null,
    remotePort: null,
    addressFamily: 'IPv4',
    state: 'LISTEN',
    pid: null,
    isListening: true,
  },
];

export const SAMPLE_PROCESSES: Map<number, ProcessInfo> = new Map([
  [
    12340,
    {
      pid: 12340,
      name: 'node.exe',
      executablePath: 'C:\\Program Files\\nodejs\\node.exe',
      parentPid: 900,
      parentName: 'explorer.exe',
      startTime: '2026-12-31T02:00:00.000Z',
      owner: 'DESKTOP\\dev',
      commandLine: 'node server.js',
      accessStatus: 'full',
      memoryBytes: 64 * 1024 * 1024,
      warning: null,
    },
  ],
  [
    4512,
    {
      pid: 4512,
      name: 'postgres.exe',
      executablePath: null,
      parentPid: 600,
      parentName: 'services.exe',
      startTime: '2026-12-31T01:00:00.000Z',
      owner: null,
      commandLine: null,
      accessStatus: 'partial',
      memoryBytes: 128 * 1024 * 1024,
      warning: 'Executable path or metadata unavailable (may require elevated privileges).',
    },
  ],
  [
    2100,
    {
      pid: 2100,
      name: 'svchost.exe',
      executablePath: 'C:\\Windows\\System32\\svchost.exe',
      parentPid: 600,
      parentName: 'services.exe',
      startTime: '2026-12-31T00:00:00.000Z',
      owner: 'NT AUTHORITY\\LOCAL SERVICE',
      commandLine: null,
      accessStatus: 'system',
      memoryBytes: 16 * 1024 * 1024,
      warning: null,
    },
  ],
]);
