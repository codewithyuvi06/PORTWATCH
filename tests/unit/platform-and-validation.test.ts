import { describe, expect, it } from 'vitest';
import {
  PlatformNotSupportedError,
  ValidationError,
} from '../../src/core/errors/portwatch.error.js';
import { createPlatformBundle } from '../../src/platform/platform.factory.js';
import { detectPlatform, mapNodePlatform } from '../../src/utils/platform-detector.js';
import { redactSensitivePaths } from '../../src/utils/logger.js';
import {
  validateConnectionState,
  validateMonitorInterval,
  validatePid,
  validatePort,
  validateProtocol,
} from '../../src/utils/validators.js';

describe('Platform detection and input validation', () => {
  it('maps Node.js platforms to PORTWATCH platform descriptors', () => {
    expect(mapNodePlatform('win32')).toBe('windows');
    expect(mapNodePlatform('linux')).toBe('linux');
    expect(mapNodePlatform('darwin')).toBe('macos');
    expect(mapNodePlatform('freebsd')).toBe('unsupported');

    const win = detectPlatform('win32', 'x64', '10.0.26100');
    expect(win.isSupported).toBe(true);
    expect(win.platform).toBe('windows');

    const linux = detectPlatform('linux', 'x64', '6.8.0');
    expect(linux.isSupported).toBe(false);
    expect(linux.platform).toBe('linux');
  });

  it('rejects unsupported platforms explicitly', async () => {
    const linuxBundle = createPlatformBundle(detectPlatform('linux', 'x64', '6.8.0'));
    await expect(linuxBundle.portProvider.discoverPorts()).rejects.toThrow(
      PlatformNotSupportedError,
    );

    const macBundle = createPlatformBundle(detectPlatform('darwin', 'arm64', '24.0.0'));
    await expect(macBundle.processProvider.getProcessByPid(1)).rejects.toThrow(
      PlatformNotSupportedError,
    );
  });

  it('validates ports, PIDs, protocols, states, and intervals strictly', () => {
    expect(validatePort('4000')).toBe(4000);
    expect(() => validatePort(0)).toThrow(ValidationError);
    expect(() => validatePort(70000)).toThrow(ValidationError);
    expect(() => validatePort('80; rm -rf /')).toThrow(ValidationError);

    expect(validatePid('1234')).toBe(1234);
    expect(validatePid(0, true)).toBe(0);
    expect(() => validatePid(0, false)).toThrow(ValidationError);
    expect(() => validatePid(-5)).toThrow(ValidationError);
    expect(() => validatePid('123abc')).toThrow(ValidationError);

    expect(validateProtocol('tcp')).toBe('TCP');
    expect(validateProtocol('UDP')).toBe('UDP');
    expect(() => validateProtocol('icmp')).toThrow(ValidationError);

    expect(validateConnectionState('listen')).toBe('LISTEN');
    expect(validateConnectionState('time-wait')).toBe('TIME_WAIT');
    expect(() => validateConnectionState('INVALID')).toThrow(ValidationError);

    expect(validateMonitorInterval('2000')).toBe(2000);
    expect(() => validateMonitorInterval(100)).toThrow(ValidationError);
    expect(() => validateMonitorInterval(999999)).toThrow(ValidationError);
  });

  it('redacts usernames in Windows and POSIX paths for diagnostic logs', () => {
    expect(redactSensitivePaths('C:\\Users\\Alice\\project\\app.exe')).toBe(
      'C:\\Users\\<user>\\project\\app.exe',
    );
    expect(redactSensitivePaths('/home/bob/app')).toBe('/home/<user>/app');
  });
});
