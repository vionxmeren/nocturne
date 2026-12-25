import { beforeEach, describe, expect, it } from 'vitest';
import { contrastChecksForTheme } from '@nocturne/core';
import { activeProjectOf, resetEditorForTests, useEditorStore } from '../src/editor/store';

const state = () => useEditorStore.getState();
const project = () => activeProjectOf(state());

beforeEach(() => {
  localStorage.clear();
  resetEditorForTests();
});

describe('palette from image in the editor store', () => {
  it('applies validated Dusk and Paper tokens in one undo step', () => {
    state().updateThemeToken('dusk', 'iris', '#123456');
    const count = state().applyThemePalette({
      dusk: { iris: '#6ea8ff', lilac: '#c0d4ff', bogus: '#ffffff', plum: 'url(javascript:alert(1))' },
      paper: { violet: '#2b4a91', 'iris-lt': '#5b74b8', cloud: '#eef2ff', opacity: '#000000' },
    });
    expect(count).toBe(5);
    const overrides = project().themeOverrides;
    expect(overrides.dusk).toEqual({ iris: '#6EA8FF', lilac: '#C0D4FF' });
    expect(overrides.paper).toEqual({ violet: '#2B4A91', 'iris-lt': '#5B74B8', cloud: '#EEF2FF' });
    expect(contrastChecksForTheme({ preset: 'dusk', tokens: overrides.dusk }).every((check) => check.passesAA)).toBe(true);
    expect(contrastChecksForTheme({ preset: 'paper', tokens: overrides.paper }).every((check) => check.passesAA)).toBe(true);
    state().undo();
    expect(project().themeOverrides.dusk).toEqual({ iris: '#123456' });
    expect(project().themeOverrides.paper).toEqual({});
  });
});
