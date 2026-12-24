import { beforeEach, describe, expect, it } from 'vitest';
import { cueNames, packNames } from 'uisfx';
import {
  CUE_MAP,
  DEFAULT_SOUND_SETTINGS,
  SOUND_PACKS,
  SOUND_STORAGE_KEY,
  getSoundSettings,
  hydrateSound,
  playSound,
  previewSound,
  resetSoundStateForTests,
  setSoundEnabled,
  setSoundPack,
  setSoundVolume,
  subscribeSound,
} from '../src/lib/sound';

beforeEach(() => {
  localStorage.clear();
  resetSoundStateForTests();
});

describe('sound service', () => {
  it('is off by default with the Studio pack', () => {
    expect(getSoundSettings()).toEqual(DEFAULT_SOUND_SETTINGS);
    expect(getSoundSettings().enabled).toBe(false);
    expect(getSoundSettings().pack).toBe('studio');
    expect(SOUND_PACKS[0]).toBe('studio');
    expect(SOUND_PACKS.every((pack) => packNames.includes(pack))).toBe(true);
  });

  it('maps every semantic cue onto a real UI SFX cue', () => {
    const cues = Object.values(CUE_MAP);
    expect(cues.length).toBeGreaterThan(20);
    for (const cue of cues) expect(cueNames).toContain(cue);
  });

  it('stays silent until the user opts in', () => {
    expect(() => playSound('drop')).not.toThrow();
    expect(() => previewSound('check')).not.toThrow();
    expect(getSoundSettings().enabled).toBe(false);
  });

  it('persists enabled, pack and volume through storage', () => {
    setSoundEnabled(true);
    setSoundPack('studio');
    setSoundVolume(0.45);
    const stored = JSON.parse(localStorage.getItem(SOUND_STORAGE_KEY) ?? '{}');
    expect(stored).toEqual({ enabled: true, pack: 'studio', volume: 0.45 });

    resetSoundStateForTests();
    hydrateSound();
    expect(getSoundSettings()).toEqual({ enabled: true, pack: 'studio', volume: 0.45 });
  });

  it('clamps volume, rejects unknown packs and tolerates bad storage', () => {
    setSoundVolume(4);
    expect(getSoundSettings().volume).toBe(1);
    setSoundVolume(-2);
    expect(getSoundSettings().volume).toBe(0);
    setSoundPack('not-a-pack' as never);
    expect(getSoundSettings().pack).toBe('studio');

    localStorage.setItem(SOUND_STORAGE_KEY, '{broken');
    resetSoundStateForTests();
    expect(getSoundSettings()).toEqual(DEFAULT_SOUND_SETTINGS);
  });

  it('notifies subscribers and never throws when disabling', () => {
    let calls = 0;
    const unsubscribe = subscribeSound(() => {
      calls += 1;
    });
    setSoundEnabled(true);
    setSoundEnabled(false);
    expect(calls).toBe(2);
    unsubscribe();
    setSoundEnabled(true);
    expect(calls).toBe(2);
    expect(getSoundSettings().enabled).toBe(true);
  });
});
