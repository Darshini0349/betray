// Which version is this? Settings shows when it was put online, so two devices can be compared.
// __BUILT__ is the moment of the build: vite.config.js fills it in, and every publish builds the game anew.

export const BUILT = typeof __BUILT__ === 'undefined' ? null : __BUILT__;

// '2026-12-31T14:26:00.000Z' -> 'Updated 31 Dec 2026, 14:26', in the time of the player's own device.
export function versionLine(built = BUILT, { dev = import.meta.env?.DEV ?? false, timeZone } = {}) {
  if (dev) return 'Test version (not online)';
  const at = new Date(built ?? NaN);
  if (Number.isNaN(at.getTime())) return '';
  const say = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone });
  const p = Object.fromEntries(say.formatToParts(at).map(({ type, value }) => [type, value]));
  return `Updated ${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute}`;
}
