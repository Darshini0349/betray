// Fetches the part that talks to Firebase, only when it's needed.

export async function loadCloud(setup) {
  if (import.meta.env.DEV && setup.pretend) return (await import('../../dev/pretendCloud.js')).createCloud();
  return (await import('./cloud.js')).createCloud(setup);
}
