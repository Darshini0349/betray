// The four ways the player can dodge. Everything else uses these names.
export const DIRECTIONS = Object.freeze(['left', 'right', 'up', 'down']);

export function isDirection(value) {
  return DIRECTIONS.includes(value);
}

// Your reflection (Act X): left and right change places.
const MIRROR = { left: 'right', right: 'left', up: 'up', down: 'down' };
export const mirror = (dir) => MIRROR[dir] ?? dir;

export function directionLabel(dir) {
  return dir ? dir.toUpperCase() : '';
}
