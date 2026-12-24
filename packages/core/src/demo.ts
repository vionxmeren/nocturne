import type { CardDoc, ThemeName } from './types.js';

export const DEMO_DATA = {
  github: {
    user: {
      login: 'octocat',
      name: 'Ada',
      bio: 'Builds small systems with clear edges. Writes about type, layout and cards that compose themselves.',
      location: 'London',
    },
  },
};

export function createDemoDoc(theme: ThemeName = 'dusk'): CardDoc {
  return {
    version: 1,
    name: 'nocturne-core-demo',
    canvas: { width: 880, height: 460, background: 'bg', radius: 14 },
    theme: { preset: theme },
    data: DEMO_DATA,
    timeline: { duration: 4.2, loop: true },
    export: { fonts: 'system', themePair: true },
    layers: [
      {
        id: 'rule-lines',
        type: 'lines',
        x: 44,
        y: 36,
        w: 792,
        h: 388,
        z: 0,
        props: { variant: 'staff', count: 5, opacity: 0.28 },
      },
      {
        id: 'identity',
        type: 'identity',
        x: 66,
        y: 70,
        w: 470,
        h: 256,
        z: 2,
        props: {
          first: 'Ada',
          last: 'Lovelace',
          eyebrow: 'Engineer · London',
          bio: 'Builds small systems with clear edges.',
          handle: 'octocat',
          website: 'ada.example',
        },
        bind: {
          first: 'github.user.name',
          bio: 'github.user.bio',
          handle: 'github.user.login',
        },
        motion: {
          tracks: [
            { property: 'opacity', keys: [{ t: 0, v: 0, ease: 'ease-out' }, { t: 0.75, v: 1 }] },
            { property: 'y', keys: [{ t: 0, v: 18, ease: 'ease-out' }, { t: 0.75, v: 0 }] },
          ],
        },
      },
      {
        id: 'tile',
        type: 'panel',
        x: 576,
        y: 76,
        w: 236,
        h: 152,
        z: 1,
        props: {
          variant: 'soft',
          eyebrow: 'Core profile',
          title: 'Dusk',
          caption: 'Token-driven surfaces, rules and quiet motion.',
          radius: 14,
        },
        motion: {
          tracks: [
            { property: 'opacity', keys: [{ t: 0.3, v: 0, ease: 'ease-out' }, { t: 0.95, v: 1 }] },
            { property: 'scale', keys: [{ t: 0.3, v: 0.96, ease: 'ease-out' }, { t: 0.95, v: 1 }] },
          ],
        },
      },
      {
        id: 'divider',
        type: 'divider',
        x: 66,
        y: 336,
        w: 746,
        h: 22,
        z: 3,
        props: { label: 'Field notes' },
        motion: {
          tracks: [{ property: 'opacity', keys: [{ t: 0.35, v: 0, ease: 'ease-out' }, { t: 0.95, v: 1 }] }],
        },
      },
      {
        id: 'statement',
        type: 'text',
        x: 66,
        y: 374,
        w: 746,
        h: 44,
        z: 4,
        props: {
          text: 'Cards that compose themselves.',
          variant: 'heading',
          size: 30,
          color: 'accent',
        },
        motion: {
          tracks: [
            { property: 'opacity', keys: [{ t: 0.5, v: 0, ease: 'ease-out' }, { t: 1.1, v: 1 }] },
            { property: 'y', keys: [{ t: 0.5, v: 12, ease: 'ease-out' }, { t: 1.1, v: 0 }] },
            { property: 'fill', keys: [{ t: 0.5, v: 'accent', ease: 'linear' }, { t: 1.1, v: 'accentBright' }] },
          ],
        },
      },
    ],
  };
}
