import { describe, expect, it } from 'vitest';
import {
  detectAddressFamily,
  normalizeTcpState,
  parseNetstatOutput,
  parseWindowsTcpConnections,
  parseWindowsUdpEndpoints,
} from '../../src/platform/windows/windows-port.provider.js';
import {
  SAMPLE_NETSTAT_OUTPUT,
  SAMPLE_WINDOWS_TCP,
  SAMPLE_WINDOWS_UDP,
} from '../fixtures/sample-data.js';

describe('Windows port parsing and normalization', () => {
  it('normalizes string and numeric TCP states accurately', () => {
    expect(normalizeTcpState('Listen')).toBe('LISTEN');
    expect(normalizeTcpState('LISTENING')).toBe('LISTEN');
    expect(normalizeTcpState(2)).toBe('LISTEN');
    expect(normalizeTcpState(5)).toBe('ESTABLISHED');
    expect(normalizeTcpState('TimeWait')).toBe('TIME_WAIT');
    expect(normalizeTcpState(999)).toBe('UNKNOWN');
    expect(normalizeTcpState(null)).toBe('UNKNOWN');
  });

  it('detects IPv4 and IPv6 address families including IPv4-mapped IPv6', () => {
    expect(detectAddressFamily('0.0.0.0')).toBe('IPv4');
    expect(detectAddressFamily('127.0.0.1')).toBe('IPv4');
    expect(detectAddressFamily('::')).toBe('IPv6');
    expect(detectAddressFamily('::1')).toBe('IPv6');
    expect(detectAddressFamily('::ffff:127.0.0.1')).toBe('IPv6');
    expect(detectAddressFamily('')).toBe('unknown');
  });

  it('filters TCP listening ports by default and distinguishes established connections', () => {
    const listening = parseWindowsTcpConnections(SAMPLE_WINDOWS_TCP, false);
    expect(listening).toHaveLength(3);
    expect(listening.every((e) => e.isListening && e.state === 'LISTEN')).toBe(true);
    expect(listening[0]?.protocol).toBe('TCP');
    expect(listening[1]?.addressFamily).toBe('IPv6');
    expect(listening[2]?.pid).toBe(4);

    const all = parseWindowsTcpConnections(SAMPLE_WINDOWS_TCP, true);
    expect(all).toHaveLength(4);
    const established = all.find((e) => e.state === 'ESTABLISHED');
    expect(established?.isListening).toBe(false);
    expect(established?.remotePort).toBe(55100);
  });

  it('handles single-object PowerShell ConvertTo-Json payloads', () => {
    const singleTcp = SAMPLE_WINDOWS_TCP[0]!;
    expect(parseWindowsTcpConnections(singleTcp)).toHaveLength(1);

    const singleUdp = SAMPLE_WINDOWS_UDP[0]!;
    const udpResult = parseWindowsUdpEndpoints(singleUdp);
    expect(udpResult).toHaveLength(1);
    expect(udpResult[0]?.protocol).toBe('UDP');
    expect(udpResult[0]?.state).toBe('BOUND');
  });

  it('parses netstat fallback output for TCP and UDP across IPv4 and IPv6', () => {
    const listeningOnly = parseNetstatOutput(SAMPLE_NETSTAT_OUTPUT, {
      includeEstablished: false,
      includeUdp: true,
    });
    expect(listeningOnly).toHaveLength(4);
    expect(listeningOnly.filter((e) => e.protocol === 'TCP')).toHaveLength(2);
    expect(listeningOnly.filter((e) => e.protocol === 'UDP')).toHaveLength(2);
    expect(listeningOnly.some((e) => e.localAddress === '::' && e.localPort === 3001)).toBe(true);

    const withEstablished = parseNetstatOutput(SAMPLE_NETSTAT_OUTPUT, {
      includeEstablished: true,
      includeUdp: false,
    });
    expect(withEstablished).toHaveLength(3);
    expect(withEstablished.every((e) => e.protocol === 'TCP')).toBe(true);
  });
});
