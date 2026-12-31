import { describe, expect, it } from 'vitest';
import { createAppServices } from '../../src/platform/platform.factory.js';

const isWindows = process.platform === 'win32';

describe.skipIf(!isWindows)('Windows real system integration (read-only)', () => {
  it('inspects the current Node.js process using real OS data', async () => {
    const services = createAppServices();
    const current = await services.processService.lookupByPid(process.pid);

    expect(current).not.toBeNull();
    expect(current?.pid).toBe(process.pid);
    expect(current?.name.toLowerCase()).toContain('node');
  });

  it('protects the current PORTWATCH/test process from termination', () => {
    const services = createAppServices();
    const assessment = services.processService.assessSafety(process.pid);

    expect(assessment.allowed).toBe(false);
    expect(assessment.isSelf).toBe(true);
    expect(assessment.isProtected).toBe(true);
  });

  it('completes a real scan without fabricating data or throwing', async () => {
    const services = createAppServices();
    const result = await services.scanService.scan({ includeUdp: true });

    expect(result.scannedAt).toBeTruthy();
    expect(Array.isArray(result.entries)).toBe(true);
    expect(result.summary.totalEndpoints).toBe(result.entries.length);
  });
});
