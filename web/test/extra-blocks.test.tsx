import './editorChunks';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { validateCardDoc } from '@nocturne/core';
import EditorApp from '../src/editor/EditorApp';
import { activeCardOf, resetEditorForTests, useEditorStore } from '../src/editor/store';

function setViewportWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
  window.dispatchEvent(new Event('resize'));
}

const state = () => useEditorStore.getState();
const card = () => activeCardOf(state());

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetEditorForTests();
  setViewportWidth(1440);
});

describe('extra card blocks in the editor', () => {
  it('adds shape, icon, quote, sparkline and progress blocks with valid defaults', () => {
    render(<EditorApp />);
    const types = ['shape', 'icon', 'quote', 'sparkline', 'progress'] as const;
    for (const type of types) fireEvent.click(screen.getByTestId(`block-item-${type}`));
    expect(card().layers.map((layer) => layer.type)).toEqual([...types]);
    expect(validateCardDoc(card()).success).toBe(true);
    const svg = screen.getByTestId('card-svg').innerHTML;
    expect(svg).toContain('data-icon="sparkles"');
    expect(svg).toContain('Quiet systems, composed with care.');
    expect(svg).toContain('MOMENTUM');
    expect(svg).toContain('Progress');
  });

  it('shows inspector fields for the selected extra block and edits values', () => {
    render(<EditorApp />);
    fireEvent.click(screen.getByTestId('block-item-progress'));
    const label = screen.getAllByLabelText('Label')[0]!;
    fireEvent.change(label, { target: { value: 'Completion' } });
    const value = screen.getAllByLabelText('Value')[0]!;
    fireEvent.focus(value);
    fireEvent.change(value, { target: { value: '80' } });
    fireEvent.blur(value);
    const layer = card().layers[0]!;
    expect(layer.type).toBe('progress');
    if (layer.type === 'progress') {
      expect(layer.props.label).toBe('Completion');
      expect(layer.props.value).toBe(80);
    }
    expect(screen.getByTestId('card-svg').innerHTML).toContain('Completion');
    expect(screen.getByTestId('card-svg').innerHTML).toContain('80%');
  });
});
