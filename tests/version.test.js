import { describe, expect, it } from 'vitest';
import { BUILT, versionLine } from '../src/ui/version.js';

describe('the version line in Settings', () => {
  it('says when this version was put online, in the time of the device', () => {
    const at = '2026-12-31T14:26:00.000Z';
    expect(versionLine(at, { dev: false, timeZone: 'UTC' })).toBe('Updated 31 Dec 2026, 14:26');
    expect(versionLine(at, { dev: false, timeZone: 'Asia/Kolkata' })).toBe('Updated 31 Dec 2026, 19:56');
    expect(versionLine('2026-12-31T20:05:00.000Z', { dev: false, timeZone: 'Asia/Kolkata' })).toBe('Updated 1 Jan 2027, 01:35');
  });

  it('is filled in by the build', () => {
    expect(Math.abs(Date.now() - Date.parse(BUILT))).toBeLessThan(60 * 60 * 1000);
  });

  it('says so when it is only the test version, and says nothing rather than something wrong', () => {
    expect(versionLine('2026-12-31T14:26:00.000Z', { dev: true })).toBe('Test version (not online)');
    expect(versionLine(null, { dev: false })).toBe('');
    expect(versionLine('soon', { dev: false })).toBe('');
  });
});
