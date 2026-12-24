export interface PatchOp {
  op: 'set' | 'remove';
  path: string[];
  value?: unknown;
}

export interface HistoryEntry {
  label: string;
  forward: PatchOp[];
  backward: PatchOp[];
  at: number;
  coalesceKey?: string;
}

export const HISTORY_LIMIT = 150;

export function clone<T>(value: T): T {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value)) as T;
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function diffValues(previous: unknown, next: unknown, path: string[] = []): { forward: PatchOp[]; backward: PatchOp[] } {
  const forward: PatchOp[] = [];
  const backward: PatchOp[] = [];
  if (Object.is(previous, next)) return { forward, backward };

  if (isPlainObject(previous) && isPlainObject(next)) {
    const keys = new Set([...Object.keys(previous), ...Object.keys(next)]);
    for (const key of keys) {
      const childPath = [...path, key];
      const hasPrevious = Object.prototype.hasOwnProperty.call(previous, key);
      const hasNext = Object.prototype.hasOwnProperty.call(next, key);
      if (hasPrevious && !hasNext) {
        forward.push({ op: 'remove', path: childPath });
        backward.push({ op: 'set', path: childPath, value: clone(previous[key]) });
      } else if (!hasPrevious && hasNext) {
        forward.push({ op: 'set', path: childPath, value: clone(next[key]) });
        backward.push({ op: 'remove', path: childPath });
      } else {
        const nested = diffValues(previous[key], next[key], childPath);
        forward.push(...nested.forward);
        backward.unshift(...nested.backward);
      }
    }
    return { forward, backward };
  }

  if (Array.isArray(previous) && Array.isArray(next) && previous.length === next.length) {
    for (let index = 0; index < previous.length; index += 1) {
      const nested = diffValues(previous[index], next[index], [...path, String(index)]);
      forward.push(...nested.forward);
      backward.unshift(...nested.backward);
    }
    return { forward, backward };
  }

  forward.push({ op: 'set', path, value: clone(next) });
  backward.push({ op: 'set', path, value: clone(previous) });
  return { forward, backward };
}

function setAtPath(root: unknown, path: string[], value: unknown): unknown {
  const nextValue = clone(value);
  if (path.length === 0) return nextValue;
  let current = root as Record<string, unknown> | unknown[];
  for (let index = 0; index < path.length - 1; index += 1) {
    const key = path[index]!;
    if (Array.isArray(current)) {
      current = current[Number(key)] as Record<string, unknown> | unknown[];
    } else {
      current = (current as Record<string, unknown>)[key] as Record<string, unknown> | unknown[];
    }
    if (current === null || typeof current !== 'object') {
      throw new Error(`Cannot set ${path.join('.')}: parent is not an object`);
    }
  }
  const last = path[path.length - 1]!;
  if (Array.isArray(current)) {
    const index = Number(last);
    if (index === current.length) current.push(nextValue);
    else current[index] = nextValue;
  } else {
    (current as Record<string, unknown>)[last] = nextValue;
  }
  return root;
}

function removeAtPath(root: unknown, path: string[]): unknown {
  if (path.length === 0) return undefined;
  let current = root as Record<string, unknown> | unknown[];
  for (let index = 0; index < path.length - 1; index += 1) {
    const key = path[index]!;
    current = (Array.isArray(current) ? current[Number(key)] : (current as Record<string, unknown>)[key]) as
      | Record<string, unknown>
      | unknown[];
    if (current === null || typeof current !== 'object') return root;
  }
  const last = path[path.length - 1]!;
  if (Array.isArray(current)) {
    const index = Number(last);
    if (index >= 0 && index < current.length) current.splice(index, 1);
  } else {
    delete (current as Record<string, unknown>)[last];
  }
  return root;
}

export function applyOps<T>(root: T, ops: PatchOp[]): T {
  let current: unknown = clone(root);
  for (const op of ops) {
    if (op.op === 'set') current = setAtPath(current, op.path, op.value);
    else current = removeAtPath(current, op.path);
  }
  return current as T;
}

export function createEntry(label: string, previous: unknown, next: unknown, at: number, coalesceKey?: string): HistoryEntry | null {
  const { forward, backward } = diffValues(previous, next);
  if (forward.length === 0 && backward.length === 0) return null;
  return { label, forward, backward, at, coalesceKey };
}

export function mergeEntries(previous: HistoryEntry, next: HistoryEntry): HistoryEntry {
  return {
    label: next.label,
    forward: [...previous.forward, ...next.forward],
    backward: [...next.backward, ...previous.backward],
    at: next.at,
    coalesceKey: next.coalesceKey,
  };
}

export function pushHistory(past: HistoryEntry[], entry: HistoryEntry, limit = HISTORY_LIMIT): HistoryEntry[] {
  const next = [...past, entry];
  if (next.length > limit) next.splice(0, next.length - limit);
  return next;
}
