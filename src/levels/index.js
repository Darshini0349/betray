// Every file named level-XX.js in this folder is picked up automatically.
// Empty slots up to MAP_SLOTS show as "Coming soon" on the map.

const modules = import.meta.glob('./level-*.js', { eager: true });

export const MAP_SLOTS = 10;

const built = Object.values(modules)
  .map((m) => m.default)
  .sort((a, b) => a.id - b.id);

const slotCount = Math.max(MAP_SLOTS, ...built.map((l) => l.id));

export const levels = Array.from({ length: slotCount }, (_, i) => {
  const id = i + 1;
  return built.find((l) => l.id === id) ?? { id, name: 'Coming soon', comingSoon: true };
});

export function getLevel(id) {
  const level = levels.find((l) => l.id === id);
  return level && !level.comingSoon ? level : null;
}
