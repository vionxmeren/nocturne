import { describe, expect, it } from 'vitest';
import {
  STORAGE_KEY,
  appendTemplateCards,
  buildBackup,
  createBlankProject,
  createProjectFromTemplate,
  createStarterProject,
  parseProjectBackup,
  projectData,
  projectThemeConfig,
  projectThemeConfigs,
  readStoredProjects,
  sanitizeProject,
  templateCardCount,
  templateById,
  uniqueCardName,
  writeStoredProjects,
} from '../src/editor/project';
import { validateCardDoc } from '@nocturne/core';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    dump: () => data,
  };
}

describe('projects and templates', () => {
  it('creates a starter project with 11 validated cards', () => {
    const project = createStarterProject();
    expect(project.cards).toHaveLength(11);
    expect(project.theme).toBe('dusk');
    expect(project.github.snapshot.user.login).toBe('ada');
    for (const card of project.cards) {
      expect(validateCardDoc(card).success, card.name).toBe(true);
    }
    expect(projectData(project).github).toBe(project.github.snapshot);
  });

  it('creates blank projects with one blank card', () => {
    const project = createBlankProject('Empty');
    expect(project.name).toBe('Empty');
    expect(project.cards).toHaveLength(1);
    expect(project.cards[0]!.layers).toEqual([]);
    expect(project.cards[0]!.timeline).toEqual({ duration: 3, loop: false });
  });

  it('turns every core template into a valid project', () => {
    for (const id of ['hero', 'title-dark', 'title-light', 'editorial', 'stats-panel', 'activity', 'heatmap', 'ascii-portrait', 'languages', 'blank', 'starter-profile']) {
      const project = createProjectFromTemplate(id);
      expect(project, id).not.toBeNull();
      expect(project!.cards.length).toBe(templateCardCount(id));
      for (const card of project!.cards) expect(validateCardDoc(card).success, `${id}/${card.name}`).toBe(true);
    }
    expect(createProjectFromTemplate('missing-template')).toBeNull();
    const light = createProjectFromTemplate('title-light')!;
    expect(light.theme).toBe('paper');
    const starter = createProjectFromTemplate('starter-profile')!;
    expect(starter.cards).toHaveLength(11);
    expect(starter.theme).toBe('dusk');
  });

  it('appends template cards with unique names', () => {
    const project = createBlankProject();
    project.cards = [createProjectFromTemplate('hero')!.cards[0]!];
    const added = appendTemplateCards(project, 'hero');
    expect(added).toHaveLength(1);
    expect(added[0]!.name).toBe('hero-2');
    expect(uniqueCardName(project.cards, 'hero')).toBe('hero-2');
    expect(templateById('hero')?.build()).toHaveLength(1);
  });

  it('sanitizes projects and rejects broken data', () => {
    const project = createBlankProject('Valid');
    const cleaned = sanitizeProject({ ...project, theme: 'paper', layerState: { card: { ghost: { locked: true, hidden: false } } } });
    expect(cleaned?.theme).toBe('paper');
    expect(cleaned?.layerState).toEqual({ card: { ghost: { locked: true } } });
    expect(sanitizeProject({ ...project, cards: [{ ...project.cards[0], layers: [{ id: 'bad' }] }] })).toBeNull();
    expect(sanitizeProject(null)).toBeNull();
    expect(sanitizeProject({ version: 2, cards: project.cards })).toBeNull();
    expect(sanitizeProject({ ...project, cards: [] })).toBeNull();
  });

  it('renames duplicate card names while sanitizing', () => {
    const project = createBlankProject('Dup');
    const clone = { ...project.cards[0]!, name: 'card' };
    const cleaned = sanitizeProject({ ...project, cards: [project.cards[0], clone] });
    expect(cleaned?.cards.map((card) => card.name)).toEqual(['card', 'card-2']);
  });

  it('round-trips backups through JSON', () => {
    const project = createProjectFromTemplate('hero')!;
    const backup = JSON.parse(buildBackup(project));
    expect(backup.kind).toBe('nocturne-project');
    const parsed = parseProjectBackup(backup);
    expect(parsed?.name).toBe(project.name);
    expect(parsed?.cards).toHaveLength(1);
    expect(parseProjectBackup({ kind: 'nocturne-project', project: { version: 1, cards: [] } })).toBeNull();
    expect(parseProjectBackup('nope')).toBeNull();
  });

  it('reads and writes stored projects and container migration', () => {
    const storage = memoryStorage();
    const starter = createStarterProject();
    expect(readStoredProjects(storage)).toBeNull();
    expect(writeStoredProjects({ version: 1, projects: [starter], activeProjectId: 'missing' }, storage)).toBe(true);
    const stored = readStoredProjects(storage);
    expect(stored?.projects).toHaveLength(1);
    expect(stored?.activeProjectId).toBe(starter.id);
    expect(storage.dump().has(STORAGE_KEY)).toBe(true);
    storage.setItem(STORAGE_KEY, '{not json');
    expect(readStoredProjects(storage)).toBeNull();
  });

  it('sanitizes theme overrides and remix seeds and round-trips them', () => {
    const project = createBlankProject('Themed');
    expect(project.themeOverrides).toEqual({ dusk: {}, paper: {} });
    expect(project.remixSeed).toBe(0);
    expect(projectThemeConfig(project, 'dusk')).toBe('dusk');
    const cleaned = sanitizeProject({
      ...project,
      themeOverrides: {
        dusk: { iris: '#aabbcc', mist: '#12345', bogus: '#ffffff', lilac: 'url(javascript:alert(1))' },
        paper: { violet: '#445599', cloud: '#fff', graphite: 'rgb(10, 20, 30)' },
      },
      remixSeed: 7.9,
    })!;
    expect(cleaned.themeOverrides).toEqual({
      dusk: { iris: '#AABBCC' },
      paper: { violet: '#445599', cloud: '#FFF', graphite: 'rgb(10, 20, 30)' },
    });
    expect(cleaned.remixSeed).toBe(7);
    expect(projectThemeConfig(cleaned, 'dusk')).toEqual({ preset: 'dusk', tokens: { iris: '#AABBCC' } });
    expect(projectThemeConfigs(cleaned).paper).toEqual({ preset: 'paper', tokens: { violet: '#445599', cloud: '#FFF', graphite: 'rgb(10, 20, 30)' } });
    const roundTrip = parseProjectBackup(JSON.parse(buildBackup(cleaned)))!;
    expect(roundTrip.themeOverrides).toEqual(cleaned.themeOverrides);
    expect(roundTrip.remixSeed).toBe(7);
    expect(sanitizeProject({ ...project, themeOverrides: 'nope', remixSeed: -4 })!.themeOverrides).toEqual({ dusk: {}, paper: {} });
  });

  it('preserves per-card export settings through sanitize and backups', () => {
    const project = createBlankProject('Export settings');
    project.cards[0]!.export = { fonts: 'system', themePair: true };
    const cleaned = sanitizeProject(JSON.parse(JSON.stringify(project)))!;
    expect(cleaned.cards[0]!.export).toEqual({ fonts: 'system', themePair: true });
    const backup = parseProjectBackup(JSON.parse(buildBackup(cleaned)))!;
    expect(backup.cards[0]!.export).toEqual({ fonts: 'system', themePair: true });
  });

  it('preserves canvas patterns through sanitize and backups', () => {
    const project = createBlankProject('Pattern settings');
    project.cards[0]!.canvas.pattern = 'crosshatch';
    project.cards[0]!.canvas.patternOpacity = 0.35;
    const cleaned = sanitizeProject(JSON.parse(JSON.stringify(project)))!;
    expect(cleaned.cards[0]!.canvas.pattern).toBe('crosshatch');
    expect(cleaned.cards[0]!.canvas.patternOpacity).toBe(0.35);
    const backup = parseProjectBackup(JSON.parse(buildBackup(cleaned)))!;
    expect(backup.cards[0]!.canvas.pattern).toBe('crosshatch');
    expect(backup.cards[0]!.canvas.patternOpacity).toBe(0.35);
    const legacy = createBlankProject('Legacy pattern');
    const cleanedLegacy = sanitizeProject(JSON.parse(JSON.stringify(legacy)))!;
    expect(cleanedLegacy.cards[0]!.canvas.pattern).toBeUndefined();
    expect(cleanedLegacy.cards[0]!.canvas.patternOpacity).toBeUndefined();
    const invalid = {
      ...project,
      cards: [{ ...project.cards[0]!, canvas: { ...project.cards[0]!.canvas, pattern: 'nope' } }],
    };
    expect(sanitizeProject(invalid)).toBeNull();
    const invalidOpacity = {
      ...project,
      cards: [{ ...project.cards[0]!, canvas: { ...project.cards[0]!.canvas, patternOpacity: 0.01 } }],
    };
    expect(sanitizeProject(invalidOpacity)).toBeNull();
  });

  it('preserves optional track loop flags through sanitize and backups', () => {
    const project = createBlankProject('Loop flags');
    const card = project.cards[0]!;
    card.layers = [
      {
        id: 'badge',
        type: 'badge',
        x: 20,
        y: 20,
        w: 120,
        h: 28,
        props: { label: 'Ring' },
        motion: {
          tracks: [
            { property: 'rotate', keys: [{ t: 0, v: 0, ease: 'linear' }, { t: 1, v: 360 }], loop: true },
            { property: 'opacity', keys: [{ t: 0, v: 0 }, { t: 0.5, v: 1 }] },
          ],
        },
      },
    ];
    const cleaned = sanitizeProject(JSON.parse(JSON.stringify(project)))!;
    const tracks = cleaned.cards[0]!.layers[0]!.motion!.tracks;
    expect(tracks.find((track) => track.property === 'rotate')?.loop).toBe(true);
    expect(tracks.find((track) => track.property === 'opacity')?.loop).toBeUndefined();
    const backup = parseProjectBackup(JSON.parse(buildBackup(cleaned)))!;
    expect(backup.cards[0]!.layers[0]!.motion!.tracks.find((track) => track.property === 'rotate')?.loop).toBe(true);
  });

  it('reports write failures when storage throws', () => {
    const broken = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(writeStoredProjects({ version: 1, projects: [], activeProjectId: 'x' }, broken)).toBe(false);
  });
});
