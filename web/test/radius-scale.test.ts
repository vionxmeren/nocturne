import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8');

describe('unified radius scale', () => {
  it('keeps a strictly increasing explicit radius scale', () => {
    const css = read('src/styles/global.css');
    expect(css).not.toContain('calc(var(--radius)');
    const values = ['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl'].map((key) => {
      const match = new RegExp(`--radius-${key}:\\s*([0-9.]+)rem`).exec(css);
      return match ? Number(match[1]) * 16 : Number.NaN;
    });
    expect(values).toEqual([4, 6, 8, 10, 12, 16, 20]);
  });

  it('uses the 10px control radius on shared base controls', () => {
    const button = read('src/components/beui/button/base.tsx');
    expect(button).toContain('sm: "h-8 px-3 text-xs gap-1.5 rounded-lg"');
    expect(button).toContain('icon: "h-8 w-8 rounded-lg"');
    expect(read('src/components/beui/input.tsx')).toContain('overflow-hidden rounded-lg border');
    expect(read('src/components/beui/select.tsx')).toContain('const TRIGGER_RADIUS = 10;');
    expect(read('src/editor/components/toolbar/MenuKit.tsx')).toContain('n-scroll overflow-x-hidden rounded-2xl border border-border bg-card/95 p-2');
    expect(read('src/editor/components/toolbar/MenuKit.tsx')).toContain('rounded-lg px-2.5 py-1.5');
  });

  it('keeps stage chrome and timeline header controls on one shared geometry', () => {
    const stage = read('src/editor/stage/StageChrome.tsx');
    expect(stage).toContain('flex items-center gap-1 rounded-2xl p-1');
    expect(stage).toContain('data-hud-group="stepper" className="flex items-center gap-0.5"');
    expect(stage).toContain("inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg");
    const header = read('src/editor/timeline/TimelineHeader.tsx');
    expect(header).toContain("const HEADER_ICON_BUTTON = 'size-8 rounded-lg pointer-coarse:size-11';");
    expect(header).toContain("'inline-flex h-8 shrink-0 items-center rounded-lg border border-border/70 bg-card/60");
    expect(header).toContain('items-center justify-center rounded-lg bg-primary');
  });
});
