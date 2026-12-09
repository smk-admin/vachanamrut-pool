import list from '../../list.json' with { type: 'json' };

export const TOTAL = Array.isArray(list) ? list.length : 0;

if (TOTAL !== 262) {
  throw new Error(`Expected 262 Vachanamrut items in list.json, found ${TOTAL}`);
}

export function getTitle(n) {
  const num = Number(n);
  if (!Number.isInteger(num) || num < 1 || num > TOTAL) {
    throw new RangeError(`Vachanamrut number must be between 1 and ${TOTAL}, got ${n}`);
  }
  return list[num - 1];
}
