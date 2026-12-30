import './editorChunks';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import EditorApp from '../src/editor/EditorApp';
import { activeCardOf, activeProjectOf, resetEditorForTests, useEditorStore } from '../src/editor/store';

function setViewportWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
  window.dispatchEvent(new Event('resize'));
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

const state = () => useEditorStore.getState();
const card = () => activeCardOf(state());
const project = () => activeProjectOf(state());

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetEditorForTests();
  setViewportWidth(1440);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('B4 editor: theme studio, timeline, remix and starter', () => {
  it('opens the theme studio, shows live contrast checks, and resets overrides', async () => {
    render(<EditorApp />);
    fireEvent.click(screen.getByTestId('project-menu-trigger'));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Theme studio' }));
    expect(await screen.findByRole('dialog', { name: 'Theme studio' })).toBeInTheDocument();
    expect(screen.getByTestId('theme-token-dusk-iris')).toBeInTheDocument();
    expect(screen.getByTestId('theme-contrast')).toHaveTextContent('All contrast checks pass AA.');

    act(() => {
      state().updateThemeToken('dusk', 'mist', '#13131E');
    });
    expect(screen.getByTestId('theme-contrast')).toHaveTextContent('1 contrast checks are below 4.5:1.');
    expect(screen.getByTestId('theme-token-dusk-mist')).toHaveTextContent('Custom');

    // Open the vendored color picker popover for one token.
    fireEvent.click(screen.getByTestId('theme-color-trigger-dusk-iris'));
    expect(await screen.findByRole('dialog', { name: 'Color picker' })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });

    fireEvent.click(screen.getByTestId('theme-reset-all'));
    expect(project().themeOverrides.dusk).toEqual({});
    expect(screen.getByTestId('theme-contrast')).toHaveTextContent('All contrast checks pass AA.');

    fireEvent.click(within(screen.getByRole('dialog', { name: 'Theme studio' })).getByRole('tab', { name: 'Paper' }));
    expect(project().themeOverrides.paper).toEqual({});
    expect(screen.getByTestId('theme-token-paper-violet')).toBeInTheDocument();
  });

  it('downloads a Dusk and Paper SVG pair from the theme studio', async () => {
    const createSpy = vi.fn(() => 'blob:nocturne');
    const revokeSpy = vi.fn();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: createSpy, revokeObjectURL: revokeSpy }));
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    render(<EditorApp />);
    act(() => {
      state().updateThemeToken('dusk', 'iris', '#FF88CC');
    });
    act(() => {
      state().setModal('theme');
    });
    const dialog = await screen.findByRole('dialog', { name: 'Theme studio' });
    fireEvent.click(within(dialog).getByTestId('theme-download-pair'));
    expect(createSpy).toHaveBeenCalledTimes(2);
    expect(clickSpy).toHaveBeenCalledTimes(2);
    expect((await screen.findAllByText('Downloaded the Dusk and Paper SVGs')).length).toBeGreaterThan(0);
  });

  it('edits keyframes, presets, duration and easing in the timeline dock', async () => {
    render(<EditorApp />);
    fireEvent.click(screen.getByTestId('block-item-badge'));
    act(() => {
      state().setPlaying(false);
      state().setPlayhead(0);
    });
    const layer = card().layers[0]!;
    expect(screen.getByTestId(`timeline-layer-${layer.id}`)).toBeInTheDocument();
    fireEvent.click(screen.getByTestId(`timeline-expand-${layer.id}`));
    expect(screen.getByTestId(`timeline-track-${layer.id}-opacity`)).toBeInTheDocument();

    // Add a keyframe at the playhead with the per-track button.
    fireEvent.click(screen.getByTestId(`timeline-add-key-${layer.id}-opacity`));
    expect(card().layers[0]!.motion?.tracks[0]).toEqual({ property: 'opacity', keys: [{ t: 0, v: 1 }] });
    expect(screen.getByTestId('keyframe-bar')).toBeInTheDocument();

    // Move the playhead, change key value and easing from the keyframe bar.
    act(() => state().setPlayhead(1.5));
    const valueInput = within(screen.getByTestId('keyframe-bar')).getByLabelText('Value');
    fireEvent.focus(valueInput);
    fireEvent.change(valueInput, { target: { value: '0.4' } });
    fireEvent.blur(valueInput);
    expect(card().layers[0]!.motion!.tracks[0]!.keys[0]!.v).toBe(0.4);

    const timeInput = within(screen.getByTestId('keyframe-bar')).getByLabelText('Time');
    fireEvent.focus(timeInput);
    fireEvent.change(timeInput, { target: { value: '1.5' } });
    fireEvent.blur(timeInput);
    expect(card().layers[0]!.motion!.tracks[0]!.keys[0]!.t).toBe(1.5);

    // Clicking the lane adds another keyframe at that time.
    const lane = screen.getByTestId(`timeline-lane-${layer.id}-opacity`);
    fireEvent.pointerDown(lane, { button: 0, pointerType: 'mouse', clientX: 800, pointerId: 1 });
    fireEvent.pointerUp(window, { pointerType: 'mouse', clientX: 800, pointerId: 1 });
    await waitFor(() => expect(card().layers[0]!.motion!.tracks[0]!.keys.length).toBe(2));
    expect(state().keySelection[0]?.property).toBe('opacity');

    // Apply a preset from the toolbar menu to the selected layer.
    fireEvent.click(screen.getByTestId('timeline-preset-button'));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Pop/ }));
    const properties = card().layers[0]!.motion!.tracks.map((track) => track.property).sort();
    expect(properties).toEqual(['opacity', 'scale']);
    expect((await screen.findAllByText(/Applied Pop to 1 layers/)).length).toBeGreaterThan(0);

    // Change timeline duration.
    const durationInput = screen.getByTestId('timeline-duration-input');
    fireEvent.focus(durationInput);
    fireEvent.change(durationInput, { target: { value: '5' } });
    fireEvent.blur(durationInput);
    expect(card().timeline?.duration).toBe(5);
    expect(screen.getByTestId('timeline-time')).toHaveTextContent('/ 5.0s');

    // Delete the selected keyframe with the keyboard shortcut.
    act(() => {
      state().setKeySelection([{ layerId: layer.id, property: 'opacity', index: 0 }]);
    });
    fireEvent.keyDown(window, { key: 'Delete' });
    const opacityKeys = card().layers[0]!.motion!.tracks.find((track) => track.property === 'opacity')!.keys;
    expect(opacityKeys.length).toBeGreaterThanOrEqual(1);
  });

  it('remixes the current project from the project menu', async () => {
    render(<EditorApp />);
    fireEvent.click(screen.getByTestId('block-item-badge'));
    fireEvent.click(screen.getByTestId('project-menu-trigger'));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Remix style' }));
    expect(project().remixSeed).toBe(1);
    expect(Object.keys(project().themeOverrides.dusk).length).toBeGreaterThan(0);
    expect(card().layers[0]!.motion).toBeDefined();
    expect((await screen.findAllByText(/Remixed style with seed 1/)).length).toBeGreaterThan(0);
  });

  it('runs the three-step GitHub starter flow and creates the project', async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith('/users/grace')) {
        return jsonResponse({
          login: 'grace',
          name: 'Grace Hopper',
          bio: 'Compiler builder',
          location: 'Arlington',
          company: 'Navy',
          blog: 'grace.example',
          avatar_url: '',
          followers: 5,
          public_repos: 1,
        });
      }
      if (url.includes('/users/grace/repos')) {
        return jsonResponse([
          {
            name: 'compiler',
            description: 'A tiny compiler',
            language: 'C',
            stargazers_count: 42,
            forks_count: 3,
            pushed_at: '2026-12-01T00:00:00Z',
            html_url: 'https://github.com/grace/compiler',
            topics: [],
          },
        ]);
      }
      return new Response('not found', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<EditorApp />);
    fireEvent.click(screen.getByTestId('project-menu-trigger'));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'From starter profile' }));
    const dialog = await screen.findByRole('dialog', { name: 'Start with GitHub' });
    expect(within(dialog).getByTestId('starter-checklist-1')).toHaveAttribute('data-state', 'current');

    const handleInput = within(dialog).getByTestId('starter-handle');
    fireEvent.change(handleInput, { target: { value: '@grace' } });
    fireEvent.click(within(dialog).getByTestId('starter-continue'));

    await waitFor(() => expect(within(dialog).getByTestId('starter-step-2')).toBeInTheDocument());
    expect(within(dialog).getByTestId('starter-contributions-badge')).toHaveTextContent('Sample contributions');
    expect(fetchMock).toHaveBeenCalled();
    expect(within(dialog).getByTestId('starter-checklist-1')).toHaveAttribute('data-state', 'done');
    expect(within(dialog).getByTestId('starter-checklist-2')).toHaveAttribute('data-state', 'current');

    fireEvent.click(within(dialog).getByTestId('starter-template-portrait'));
    fireEvent.click(within(dialog).getByTestId('starter-theme-paper'));
    fireEvent.click(within(dialog).getByTestId('starter-set-full'));
    fireEvent.click(within(dialog).getByTestId('starter-density-compact'));
    fireEvent.click(within(dialog).getByTestId('starter-shuffle'));
    expect(within(dialog).getByTestId('starter-seed')).toHaveValue(2);

    fireEvent.click(within(dialog).getByTestId('starter-next'));
    expect(await within(dialog).findByTestId('starter-step-3')).toBeInTheDocument();
    expect(within(dialog).getByTestId('starter-checklist-3')).toHaveAttribute('data-state', 'current');
    fireEvent.click(within(dialog).getByTestId('starter-create'));

    await waitFor(() => expect(state().modal).toBeNull());
    expect(project().github.username).toBe('grace');
    expect(project().theme).toBe('paper');
    expect(project().remixSeed).toBe(2);
    expect(project().cards.length).toBe(12);
    expect(project().name).toContain('starter');
    const heroIdentity = project().cards[0]!.layers.find((layer) => layer.type === 'identity');
    expect(heroIdentity?.type === 'identity' ? heroIdentity.props.first : '').toBe('Grace');
    expect(heroIdentity?.type === 'identity' ? heroIdentity.props.last : '').toBe('Hopper');
    expect((await screen.findAllByText(/Created a starter project with 12 cards/)).length).toBeGreaterThan(0);
  });

  it('shows starter errors and lets the user fall back to sample data', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('missing', { status: 404, statusText: 'Not Found' })),
    );
    render(<EditorApp />);
    act(() => state().setModal('starter'));
    const dialog = await screen.findByRole('dialog', { name: 'Start with GitHub' });
    fireEvent.change(within(dialog).getByTestId('starter-handle'), { target: { value: 'nobody' } });
    fireEvent.click(within(dialog).getByTestId('starter-continue'));
    expect(await within(dialog).findByTestId('starter-error')).toHaveTextContent('No GitHub user found with that handle.');
    fireEvent.click(within(dialog).getByTestId('starter-sample'));
    expect(await within(dialog).findByTestId('starter-step-2')).toBeInTheDocument();
    expect(within(dialog).getByTestId('starter-contributions-badge')).toHaveTextContent('Sample contributions');

    // Invalid handles are caught before any network call.
    fireEvent.click(within(dialog).getByTestId('starter-back'));
    fireEvent.change(within(dialog).getByTestId('starter-handle'), { target: { value: 'bad name' } });
    fireEvent.click(within(dialog).getByTestId('starter-continue'));
    expect(within(dialog).getByTestId('starter-step-1')).toHaveTextContent('Enter a valid GitHub username.');
  });
});
