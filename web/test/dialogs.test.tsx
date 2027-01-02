import './editorChunks';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import EditorApp from '../src/editor/EditorApp';
import { resetEditorForTests, useEditorStore } from '../src/editor/store';

vi.setConfig({ testTimeout: 40_000, hookTimeout: 40_000 });

const state = () => useEditorStore.getState();

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetEditorForTests();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('project manager, settings and shortcuts dialogs', () => {
  it('lays out the active project, creation actions and the project list with labelled actions', async () => {
    render(<EditorApp />);
    act(() => state().setModal('projects'));
    const dialog = await screen.findByRole('dialog', { name: 'Projects' });
    const root = within(dialog).getByTestId('projects-dialog');
    expect(root).toBeInTheDocument();
    const active = within(dialog).getByTestId('projects-active');
    expect(active).toHaveTextContent('Active project');
    expect(active).toHaveTextContent('Current');
    expect(within(active).getByRole('textbox', { name: 'Project' })).toHaveValue(state().projects[0]!.name);

    const createGroup = within(dialog).getByRole('region', { name: 'New project' });
    expect(within(createGroup).getByRole('button', { name: 'From starter profile' })).toBeInTheDocument();
    expect(within(createGroup).getByRole('button', { name: 'Blank project' })).toBeInTheDocument();
    const backupGroup = within(dialog).getByRole('region', { name: 'Backup and import' });
    expect(within(backupGroup).getByRole('button', { name: 'Back up as .nocturne.json' })).toBeInTheDocument();
    expect(within(backupGroup).getByRole('button', { name: 'Import .nocturne.json' })).toBeInTheDocument();

    const list = within(dialog).getByTestId('project-list');
    const cards = within(list).getAllByRole('listitem');
    expect(cards).toHaveLength(state().projects.length);
    const first = cards[0]!;
    expect(first).toHaveAttribute('data-active', 'true');
    expect(within(first).getByRole('heading', { name: state().projects[0]!.name })).toBeInTheDocument();
    expect(within(first).getByRole('button', { name: 'Open' })).toBeDisabled();
    expect(within(first).getByRole('button', { name: 'Duplicate project' })).toBeEnabled();
    expect(within(first).getByRole('button', { name: 'Delete project' })).toBeEnabled();

    fireEvent.click(within(first).getByRole('button', { name: 'Duplicate project' }));
    expect(state().projects).toHaveLength(2);
  });

  it('shows settings sections with a sound state chip, disabled controls until opted in and language cards', () => {
    render(<EditorApp />);
    act(() => state().setModal('settings'));
    const dialog = screen.getByRole('dialog', { name: 'Settings' });
    expect(within(dialog).getByTestId('settings-dialog')).toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { name: 'Interface sound' })).toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { name: 'Language' })).toBeInTheDocument();
    expect(within(dialog).getByTestId('settings-sound-state')).toHaveTextContent('Off');
    const soundSwitch = within(dialog).getByRole('switch', { name: 'Turn interface sound off' });
    expect(soundSwitch).not.toBeChecked();
    const volume = within(dialog).getByRole('slider', { name: 'Volume' });
    expect(volume).toHaveAttribute('aria-disabled', 'true');
    expect(within(dialog).getByRole('button', { name: 'Preview sound' })).toBeDisabled();
    expect(within(dialog).getByText('Choose the language used across the editor.')).toBeInTheDocument();
    expect(within(dialog).getByText('Reduced motion follows your system setting.')).toBeInTheDocument();

    fireEvent.click(soundSwitch);
    expect(within(dialog).getByRole('switch', { name: 'Turn interface sound on' })).toBeChecked();
    expect(within(dialog).getByTestId('settings-sound-state')).toHaveTextContent('On');
    expect(within(dialog).getByRole('slider', { name: 'Volume' })).not.toHaveAttribute('aria-disabled', 'true');
    expect(within(dialog).getByRole('button', { name: 'Preview sound' })).toBeEnabled();

    const group = within(dialog).getByRole('radiogroup', { name: 'Language' });
    const radios = within(group).getAllByRole('radio');
    expect(radios).toHaveLength(3);
    expect(radios[0]).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(radios[2]!);
    expect(radios[2]).toHaveAttribute('aria-checked', 'true');
  });

  it('groups every shortcut into framed sections with counts and a summary band', () => {
    render(<EditorApp />);
    act(() => state().setModal('shortcuts'));
    const dialog = screen.getByRole('dialog', { name: 'Keyboard shortcuts' });
    const root = within(dialog).getByTestId('shortcuts-dialog');
    expect(root).toHaveTextContent('38 shortcuts · 6 groups');
    expect(root).toHaveTextContent('Press ? anywhere in the editor to reopen this sheet');
    const sections = root.querySelectorAll('section[aria-label]');
    expect(sections).toHaveLength(6);
    expect(Array.from(sections).map((section) => section.getAttribute('aria-label'))).toEqual([
      'General',
      'View and preview',
      'Edit',
      'Arrange',
      'Stage',
      'Timeline',
    ]);
    const rows = root.querySelectorAll('[data-shortcut-row]');
    expect(rows).toHaveLength(38);
    for (const section of Array.from(sections)) {
      expect(section.querySelector('svg')).toBeTruthy();
      expect(section.querySelectorAll('[data-shortcut-row]').length).toBeGreaterThan(0);
    }
    const replayRow = Array.from(rows).find((row) => row.textContent?.includes('Replay card'))!;
    expect(replayRow.querySelector('kbd')).toHaveTextContent('R');
    expect(within(replayRow as HTMLElement).getByText('Replay card')).toBeInTheDocument();
  });
});
