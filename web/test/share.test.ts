import { describe, expect, it } from 'vitest';
import { createBlankProject, createProjectFromTemplate } from '../src/editor/project';
import {
  SHARE_URL_SOFT_LIMIT,
  buildShareLink,
  decodeShareJson,
  decodeSharedProject,
  extractShareToken,
  stripShareAssets,
} from '../src/lib/share';

describe('share links', () => {
  it('strips embedded image data while keeping remote URLs and content', () => {
    const project = createProjectFromTemplate('ascii-portrait') ?? createBlankProject('With avatar');
    const card = project.cards[0]!;
    card.assets = {
      local: `data:image/png;base64,${'A'.repeat(64)}`,
      remote: 'https://example.com/avatar.png',
    };
    card.layers = [
      { id: 'avatar-local', type: 'avatar', x: 0, y: 0, w: 80, h: 80, props: { asset: 'local' } },
      { id: 'avatar-direct', type: 'avatar', x: 0, y: 0, w: 80, h: 80, props: { asset: `data:image/webp;base64,${'B'.repeat(32)}` } },
      { id: 'avatar-remote', type: 'avatar', x: 0, y: 0, w: 80, h: 80, props: { asset: 'remote' } },
    ] as typeof card.layers;
    const stripped = stripShareAssets(project);
    expect(stripped.excludedImages).toBe(2);
    expect(stripped.project.cards[0]!.assets).toEqual({ remote: 'https://example.com/avatar.png' });
    expect(stripped.project.cards[0]!.layers[0]!.props).toEqual({});
    expect(stripped.project.cards[0]!.layers[1]!.props).toEqual({});
    expect(stripped.project.cards[0]!.layers[2]!.props).toEqual({ asset: 'remote' });
    // The original project keeps its images.
    expect(project.cards[0]!.assets?.local).toContain('data:image/png;base64,');
    expect(project.cards[0]!.layers[0]!.props).toEqual({ asset: 'local' });
  });

  it('builds a hash link that round-trips the whole project', () => {
    const project = createProjectFromTemplate('hero')!;
    const link = buildShareLink(project, 'https://vionxmeren.github.io/nocturne/editor/');
    expect(link.url.startsWith('https://vionxmeren.github.io/nocturne/editor/#doc=')).toBe(true);
    expect(link.url).not.toContain('?doc=');
    expect(link.excludedImages).toBe(0);
    expect(link.tooLong).toBe(false);
    const token = extractShareToken(new URL(link.url).hash);
    expect(token).toBe(link.token);
    expect(decodeShareJson(link.token!)).toContain('"name":"Hero"');
  });

  it('reports excluded images and long links', () => {
    const project = createBlankProject('Tiny');
    project.cards[0]!.assets = { photo: `data:image/png;base64,${'C'.repeat(500)}` };
    const link = buildShareLink(project, 'https://example.com/editor/');
    expect(link.excludedImages).toBe(1);
    expect(decodeSharedProject(link.token)?.cards[0]!.assets).toBeUndefined();

    const big = createBlankProject('Big');
    big.cards[0]!.layers = Array.from({ length: 40 }, (_, index) => ({
      id: `text-${index}`,
      type: 'text' as const,
      x: 0,
      y: index * 10,
      w: 400,
      h: 30,
      props: { text: `Line ${index} ${'lorem ipsum dolor sit amet '.repeat(8)}` },
    }));
    const longLink = buildShareLink(big, 'https://example.com/editor/');
    expect(longLink.url.length).toBeGreaterThan(SHARE_URL_SOFT_LIMIT);
    expect(longLink.tooLong).toBe(true);
  });

  it('preserves canvas patterns through share links', () => {
    const project = createBlankProject('Pattern share');
    project.cards[0]!.canvas.pattern = 'waves';
    project.cards[0]!.canvas.patternOpacity = 0.33;
    const link = buildShareLink(project, 'https://example.com/editor/');
    const decoded = decodeSharedProject(link.token);
    expect(decoded?.cards[0]!.canvas.pattern).toBe('waves');
    expect(decoded?.cards[0]!.canvas.patternOpacity).toBe(0.33);
  });

  it('extracts tokens and rejects damaged payloads', () => {
    expect(extractShareToken('#doc=abc123')).toBe('abc123');
    expect(extractShareToken('doc=abc123')).toBe('abc123');
    expect(extractShareToken('#other=abc')).toBeNull();
    expect(extractShareToken('')).toBeNull();
    expect(decodeShareJson('not-a-valid-token')).toBeNull();
    expect(decodeSharedProject('not-a-valid-token')).toBeNull();
  });
});
