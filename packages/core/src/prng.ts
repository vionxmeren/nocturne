export type Prng = () => number;

export function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function shortHash(input: string, length = 8): string {
  const a = hashString(input).toString(16).padStart(8, '0');
  const b = hashString(`${input}:salt`).toString(16).padStart(8, '0');
  return `${a}${b}`.slice(0, length);
}

export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`).join(',')}}`;
}

export function createPrng(seed: string | number): Prng {
  let state = (typeof seed === 'number' ? seed : hashString(seed)) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomInt(prng: Prng, min: number, max: number): number {
  return Math.floor(prng() * (max - min + 1)) + min;
}

export function pick<T>(prng: Prng, items: readonly T[]): T {
  if (items.length === 0) throw new Error('pick requires at least one item');
  return items[Math.floor(prng() * items.length)] as T;
}
