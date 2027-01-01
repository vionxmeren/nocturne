import { describe, expect, it } from 'vitest';
import { contrastRatio, resolveTheme, themeContrastChecks } from '../src/tokens.js';

describe('theme tokens', () => {
  it('resolves the Dusk and Paper presets', () => {
    expect(resolveTheme('dusk').color('bg')).toBe('#0B0B12');
    expect(resolveTheme('dusk').color('accent')).toBe('#8085C9');
    expect(resolveTheme('paper').color('bg')).toBe('#ECECF8');
    expect(resolveTheme('paper').color('accent')).toBe('#4C51A0');
    expect(resolveTheme().color('text')).toBe('#DDDDF5');
  });

  it('applies token overrides and passes literal colors through', () => {
    const custom = resolveTheme({ preset: 'dusk', tokens: { accent: '#FF8A8A' } });
    expect(custom.name).toBe('custom');
    expect(custom.color('accent')).toBe('#FF8A8A');
    expect(custom.color('#123456')).toBe('#123456');
    expect(custom.color('rgb(10, 20, 30)')).toBe('rgb(10, 20, 30)');
  });

  it('computes WCAG contrast ratios', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
    expect(contrastRatio('#8085C9', '#13131E')).toBeCloseTo(5.37, 1);
    expect(contrastRatio('#8E90B8', '#13131E')).toBeCloseTo(5.99, 1);
    expect(contrastRatio('#DDDDF5', '#13131E')).toBeCloseTo(13.81, 1);
  });

  it('passes AA text contrast checks for both presets', () => {
    for (const theme of ['dusk', 'paper'] as const) {
      const checks = themeContrastChecks(theme);
      expect(checks).toHaveLength(3);
      for (const check of checks) expect(check.passesAA, `${theme} ${check.foreground}/${check.background}`).toBe(true);
    }
  });

  it('resolves onAccent to an AA-safe ink for preset and custom accents', () => {
    expect(resolveTheme('dusk').color('onAccent')).toBe('#0B0B12');
    expect(resolveTheme('paper').color('onAccent')).toBe('#ECECF8');
    for (const config of [
      'dusk',
      'paper',
      { preset: 'dusk' as const, tokens: { accent: '#FF8A8A' } },
      { preset: 'paper' as const, tokens: { accent: '#1E2A78' } },
      { preset: 'dusk' as const, tokens: { accent: '#E8D36A' } },
    ]) {
      const theme = resolveTheme(config);
      const ratio = contrastRatio(theme.color('onAccent'), theme.color('accent'));
      expect(ratio, `${JSON.stringify(config)} ${theme.color('onAccent')} on ${theme.color('accent')}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
