import './editorChunks';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderCard, validateCardDoc, type Layer } from '@nocturne/core';
import EditorApp from '../src/editor/EditorApp';
import { booleanValue, defaultPropValue } from '../src/editor/inspector/defaults';
import { bindingSuggestion, getBlockSpec } from '../src/editor/inspector/registry';
import { INSPECTOR_SECTIONS_STORAGE_KEY } from '../src/editor/inspector/sections';
import { activeCardOf, activeProjectOf, resetEditorForTests, useEditorStore } from '../src/editor/store';

function setViewportWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
  window.dispatchEvent(new Event('resize'));
}

const state = () => useEditorStore.getState();
const card = () => activeCardOf(state());
const insp = () => within(screen.getByTestId('inspector'));
const layerOf = (id: string) => card().layers.find((layer) => layer.id === id)!;
const propsOf = (id: string) => layerOf(id).props as unknown as Record<string, unknown>;

function setupBlank(type?: Layer['type'], props?: Record<string, unknown>) {
  setViewportWidth(1440);
  act(() => {
    state().createBlankProjectAction('Inspector Test');
  });
  let layer: Layer | undefined;
  if (type) {
    act(() => {
      layer = state().addLayer(type, { x: 200, y: 160 });
    });
    if (props) {
      const id = layer!.id;
      act(() => {
        const current = layerOf(id).props as Record<string, unknown>;
        const reset = Object.fromEntries(Object.keys(current).map((key) => [key, undefined]));
        state().updateLayerProps(id, { ...reset, ...props });
      });
    }
  }
  const view = render(<EditorApp />);
  return { view, id: layer?.id };
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetEditorForTests();
  setViewportWidth(1440);
});

describe('inspector registry and defaults', () => {
  it('mirrors renderer defaults for absent props', () => {
    const base = { id: 'layer', type: 'text', x: 0, y: 0, w: 100, h: 40, props: {} } as unknown as Layer;
    const textLayer = { ...base, type: 'text', props: { text: 'Hi' } } as Layer;
    expect(defaultPropValue(textLayer, 'variant')).toBe('body');
    expect(defaultPropValue(textLayer, 'size')).toBe(16);
    expect(defaultPropValue(textLayer, 'weight')).toBe(400);
    expect(defaultPropValue(textLayer, 'lineHeight')).toBe(1.5);
    expect(defaultPropValue(textLayer, 'color')).toBe('text');
    expect(defaultPropValue({ ...textLayer, props: { text: 'Hi', variant: 'heading' } } as Layer, 'size')).toBe(44);
    expect(defaultPropValue({ ...textLayer, props: { text: 'Hi', variant: 'mono' } } as Layer, 'size')).toBe(13);
    expect(defaultPropValue({ ...textLayer, props: { text: 'Hi', variant: 'mono' } } as Layer, 'color')).toBe('muted');
    expect(defaultPropValue({ ...base, type: 'panel', props: {} } as Layer, 'variant')).toBe('soft');
    expect(defaultPropValue({ ...base, type: 'heatmap', props: {} } as Layer, 'weeks')).toBe(52);
    expect(defaultPropValue({ ...base, type: 'stat', props: {} } as Layer, 'size')).toBe(56);
    expect(defaultPropValue({ ...base, type: 'quote', props: { text: 'Q' } } as Layer, 'size')).toBe(24);
    expect(defaultPropValue({ ...base, type: 'shape', props: {} } as Layer, 'radius')).toBe(0);
    expect(defaultPropValue({ ...base, type: 'shape', props: {} } as Layer, 'filled')).toBe(true);
    expect(defaultPropValue({ ...base, type: 'tile', props: {} } as Layer, 'arrow')).toBe(true);
    expect(defaultPropValue({ ...base, type: 'language-bar', props: {} } as Layer, 'showLegend')).toBe(true);
    expect(defaultPropValue({ ...base, type: 'sparkline', props: {} } as Layer, 'showDot')).toBe(true);
    expect(defaultPropValue({ ...base, type: 'progress', props: {} } as Layer, 'showValue')).toBe(true);
    expect(defaultPropValue({ ...base, type: 'lines', props: {} } as Layer, 'opacity')).toBe(0.55);
    expect(defaultPropValue({ ...base, type: 'lines', props: { variant: 'grain' } } as Layer, 'opacity')).toBe(0.6);
    expect(defaultPropValue({ ...base, type: 'avatar', props: { mode: 'ascii' } } as Layer, 'asciiSize')).toBeUndefined();
    expect(booleanValue({ ...base, type: 'tile', props: {} } as Layer, 'arrow')).toBe(true);
    expect(booleanValue({ ...base, type: 'shape', props: { filled: false } } as Layer, 'filled')).toBe(false);
    expect(booleanValue({ ...base, type: 'badge', props: {} } as Layer, 'dot')).toBe(false);
  });

  it('shows rendered defaults and localized options for unset props', () => {
    setupBlank('text', { text: 'Hi' });
    expect(insp().getByRole('button', { name: 'Body' })).toHaveAttribute('aria-pressed', 'true');
    expect(insp().getByLabelText('Size')).toHaveValue('16');
    expect(insp().getByLabelText('Weight')).toHaveValue('400');
    expect(insp().getByLabelText('Line height')).toHaveValue('1.5');
    expect(insp().getByLabelText('Max lines')).toHaveValue('');
    expect(insp().getByLabelText('Max lines')).toHaveAttribute('placeholder', 'No limit');
    const svg = screen.getByTestId('card-svg').innerHTML;
    expect(svg).toContain('font-size="16"');
    expect(svg).toContain('font-weight="400"');
  });

  it('fixes label collisions per block', () => {
    const repo = setupBlank('repo-card').id;
    expect(insp().getAllByLabelText('Repository name').length).toBeGreaterThan(0);
    expect(insp().queryByLabelText('Icon')).toBeNull();
    expect(repo).toBe('repo-card');
  });

  it('labels stat italic as a content phrase and avatar asset as image asset', () => {
    setupBlank('stat');
    expect(insp().getByLabelText('Accent phrase')).toBeInTheDocument();
    expect(insp().queryByLabelText('Italic')).toBeNull();
    expect(insp().getByLabelText('Size')).toHaveValue('56');
  });

  it('labels lines opacity as texture opacity and uses renderer defaults', () => {
    setupBlank('lines', {});
    expect(insp().getByLabelText('Texture opacity')).toHaveValue('0.55');
    fireEvent.click(insp().getByRole('button', { name: 'Dot grid' }));
    expect(propsOf('lines').variant).toBe('dot-grid');
    expect(insp().getByLabelText('Texture opacity')).toHaveValue('0.6');
  });
});

describe('inspector controls', () => {
  it('supports keyboard nudging and resets optional props', () => {
    const id = setupBlank('text', { text: 'Hi', size: 30 }).id!;
    const size = insp().getByLabelText('Size');
    expect(size).toHaveValue('30');
    fireEvent.keyDown(size, { key: 'ArrowUp' });
    expect(propsOf(id).size).toBe(31);
    fireEvent.keyDown(size, { key: 'ArrowUp', shiftKey: true });
    expect(propsOf(id).size).toBe(41);
    fireEvent.click(insp().getByRole('button', { name: 'Reset Size to default' }));
    expect('size' in propsOf(id)).toBe(false);
    expect(insp().getByLabelText('Size')).toHaveValue('16');
  });

  it('clamps numeric input and commits on blur', () => {
    const id = setupBlank('text', { text: 'Hi' }).id!;
    const size = insp().getByLabelText('Size');
    fireEvent.focus(size);
    fireEvent.change(size, { target: { value: '999' } });
    fireEvent.blur(size);
    expect(propsOf(id).size).toBe(240);
    expect(size).toHaveValue('240');
  });

  it('edits text, segmented, alignment and switch controls', () => {
    const id = setupBlank('text', { text: 'Hello', align: 'middle' }).id!;
    expect(insp().getByRole('button', { name: 'Center' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(insp().getByRole('button', { name: 'End' }));
    expect(propsOf(id).align).toBe('end');
    fireEvent.click(insp().getByRole('button', { name: 'Mono' }));
    expect(propsOf(id).variant).toBe('mono');
    expect(insp().getByLabelText('Size')).toHaveValue('13');
    const italic = insp().getByRole('switch', { name: 'Italic' });
    expect(italic).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(italic);
    expect(propsOf(id).italic).toBe(true);
    expect(insp().getByRole('button', { name: 'Reset Italic to default' })).toBeInTheDocument();
  });

  it('renders the icon picker grid with localized names', () => {
    const id = setupBlank('icon', {}).id!;
    const group = insp().getByRole('group', { name: 'Icon' });
    expect(within(group).getAllByRole('button')).toHaveLength(10);
    fireEvent.click(within(group).getByRole('button', { name: 'Heart' }));
    expect(propsOf(id).name).toBe('heart');
    expect(insp().getByLabelText('Accessible label')).toHaveValue('Heart');
    expect(insp().getByLabelText('Stroke width')).toHaveValue('2');
  });

  it('keeps sparkline values draft editable and commits finite numbers on blur and Enter', () => {
    const id = setupBlank('sparkline', { values: [3, 5, 4, 8, 6, 9, 7, 11] }).id!;
    const values = insp().getByLabelText('Values');
    expect(values).toHaveValue('3, 5, 4, 8, 6, 9, 7, 11');
    fireEvent.focus(values);
    fireEvent.change(values, { target: { value: '3, 5, 4, 8, 6, 9, 7, 11, 42' } });
    expect(propsOf(id).values).toEqual([3, 5, 4, 8, 6, 9, 7, 11]);
    fireEvent.blur(values);
    expect(propsOf(id).values).toEqual([3, 5, 4, 8, 6, 9, 7, 11, 42]);
    fireEvent.focus(values);
    fireEvent.change(values, { target: { value: '1, 2, 3' } });
    fireEvent.keyDown(values, { key: 'Enter' });
    expect(propsOf(id).values).toEqual([1, 2, 3]);
    expect(values).toHaveValue('1, 2, 3');
    fireEvent.focus(values);
    fireEvent.change(values, { target: { value: '1, nope' } });
    fireEvent.blur(values);
    expect(propsOf(id).values).toEqual([1, 2, 3]);
    expect(insp().getByRole('alert')).toHaveTextContent('Only numbers are allowed.');
  });

  it('commits progress value on change and blur and keeps label associations', () => {
    const id = setupBlank('progress', { label: 'Progress', value: 64, suffix: '%' }).id!;
    const label = insp().getAllByLabelText('Label')[0]!;
    fireEvent.change(label, { target: { value: 'Completion' } });
    const value = insp().getAllByLabelText('Value')[0]!;
    fireEvent.focus(value);
    fireEvent.change(value, { target: { value: '80' } });
    fireEvent.blur(value);
    expect(propsOf(id).label).toBe('Completion');
    expect(propsOf(id).value).toBe(80);
    expect(screen.getByTestId('card-svg').innerHTML).toContain('Completion');
    expect(screen.getByTestId('card-svg').innerHTML).toContain('80%');
    expect(insp().getByRole('switch', { name: 'Show value' })).toHaveAttribute('aria-checked', 'true');
  });

  it('applies conditional fields for avatar modes, shape kinds and plain groups', () => {
    const avatar = setupBlank('avatar', { mode: 'ascii' }).id!;
    expect(insp().getByLabelText('ASCII text')).toBeInTheDocument();
    expect(insp().getByLabelText('ASCII size')).toBeInTheDocument();
    expect(insp().getByText('Leave size empty to fit the ASCII art to the layer.')).toBeInTheDocument();
    expect(insp().queryByLabelText('Image asset')).toBeNull();
    expect(insp().queryByRole('switch', { name: 'Duotone' })).toBeNull();
    fireEvent.click(insp().getByRole('button', { name: 'Image' }));
    expect(propsOf(avatar).mode).toBe('image');
    expect(insp().getByLabelText('Image asset')).toBeInTheDocument();
    expect(insp().getByRole('switch', { name: 'Duotone' })).toBeInTheDocument();
    expect(insp().queryByLabelText('ASCII text')).toBeNull();

    cleanupRender();
    const shape = setupBlank('shape', {}).id!;
    expect(insp().getByRole('button', { name: /^Fill:/ })).toBeInTheDocument();
    expect(insp().getByLabelText('Radius')).toHaveValue('0');
    fireEvent.click(insp().getByRole('button', { name: 'Line' }));
    expect(propsOf(shape).kind).toBe('line');
    expect(insp().queryByRole('button', { name: /^Fill:/ })).toBeNull();
    expect(insp().queryByLabelText('Radius')).toBeNull();
    expect(insp().getByRole('button', { name: /^Stroke:/ })).toBeInTheDocument();
    expect(insp().getByLabelText('Stroke width')).toBeInTheDocument();
    fireEvent.click(insp().getByRole('button', { name: 'Ellipse' }));
    expect(insp().getByRole('button', { name: /^Fill:/ })).toBeInTheDocument();
    expect(insp().queryByLabelText('Radius')).toBeNull();

    cleanupRender();
    const group = setupBlank('group', {}).id!;
    expect(insp().getByText(/Plain groups only set bounds/)).toBeInTheDocument();
    expect(insp().queryByLabelText('Label')).toBeNull();
    expect(insp().queryByLabelText('Radius')).toBeNull();
    fireEvent.click(insp().getByRole('button', { name: 'Frame' }));
    expect(propsOf(group).variant).toBe('frame');
    expect(insp().queryByText(/Plain groups only set bounds/)).toBeNull();
    expect(insp().getByLabelText('Label')).toBeInTheDocument();
    expect(insp().getByLabelText('Radius')).toHaveValue('14');
  });

  it('edits and resets color tokens, custom hex values and swatch previews', async () => {
    const id = setupBlank('shape').id!;
    const swatch = insp().getByRole('button', { name: 'Pick color for Fill' });
    expect(swatch.innerHTML.toLowerCase()).toMatch(/8085c9|rgb\(128, 133, 201\)/);
    const select = insp().getByRole('button', { name: /^Fill:/ });
    expect(select).toHaveTextContent('accent');
    fireEvent.click(select);
    fireEvent.click(await screen.findByRole('option', { name: 'accentBright' }));
    expect(propsOf(id).fill).toBe('accentBright');
    expect(insp().getByRole('button', { name: /^Fill:/ })).toHaveTextContent('accentBright');
    fireEvent.click(insp().getByRole('button', { name: 'Pick color for Fill' }));
    const dialog = await screen.findByRole('dialog', { name: 'Color picker' });
    const hex = within(dialog).getByLabelText('Hex color');
    fireEvent.change(hex, { target: { value: 'FF0000' } });
    fireEvent.blur(hex);
    expect(propsOf(id).fill).toBe('#ff0000');
    expect(insp().getByRole('button', { name: /^Fill:/ })).toHaveTextContent('Custom color');
    fireEvent.click(insp().getByRole('button', { name: 'Reset Fill to default' }));
    expect('fill' in propsOf(id)).toBe(false);
    expect(insp().getByRole('button', { name: /^Fill:/ })).toHaveTextContent('accent');
  });

  it('shows automatic color option for heatmap color', () => {
    setupBlank('heatmap', {});
    expect(insp().getByRole('button', { name: /^Color:/ })).toHaveTextContent('Automatic');
    expect(insp().getByLabelText('Weeks')).toHaveValue('52');
    expect(insp().getByRole('switch', { name: 'Show legend' })).toHaveAttribute('aria-checked', 'true');
    expect(insp().getByRole('switch', { name: 'Show months' })).toHaveAttribute('aria-checked', 'true');
  });

  it('presents a shared frame with unit suffix chips, modified dots and reset affordances', () => {
    const id = setupBlank('text', { text: 'Hi' }).id!;
    const size = insp().getByLabelText('Size');
    const unit = within(size.parentElement as HTMLElement).getByTestId('control-unit');
    expect(unit).toHaveTextContent('px');
    expect(unit).toHaveAttribute('aria-hidden', 'true');
    expect(size.closest('[data-modified]')).toBeNull();
    fireEvent.keyDown(size, { key: 'ArrowUp' });
    expect(propsOf(id).size).toBe(17);
    expect(size.closest('[data-modified]')).toHaveAttribute('data-modified', 'true');
    const label = insp().getAllByText('Size').find((node) => node.tagName === 'LABEL')!;
    expect(label.textContent).toBe('Size');
    expect(label.querySelector('span[aria-hidden="true"]')).toBeTruthy();
    expect(insp().getByLabelText('Size')).toBe(size);
    expect(insp().getByRole('button', { name: 'Reset Size to default' })).toBeInTheDocument();
    const segmented = insp().getByRole('group', { name: 'Variant' });
    expect(within(segmented).getAllByRole('button')).toHaveLength(3);
    expect(within(segmented).getByRole('button', { name: 'Body' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(segmented).getByRole('button', { name: 'Mono' }).className).toContain('border-transparent');
    expect(within(segmented).getByRole('button', { name: 'Body' }).className).toContain('bg-primary/25');
  });

  it('frames the opacity slider with a value chip and keeps keyboard control', () => {
    const id = setupBlank('text', { text: 'Hi' }).id!;
    const slider = insp().getByRole('slider', { name: 'Opacity' });
    expect(insp().getByTestId('opacity-slider')).toContainElement(slider);
    expect(insp().getByText('100%')).toBeInTheDocument();
    fireEvent.keyDown(slider, { key: 'ArrowLeft' });
    expect(layerOf(id).opacity).toBeCloseTo(0.99, 2);
    expect(insp().getByText('99%')).toBeInTheDocument();
    expect(insp().getByRole('button', { name: 'Reset Opacity to default' })).toBeInTheDocument();
  });

  it('wraps validation errors in a titled alert linked from the input', () => {
    setupBlank('sparkline', { values: [3, 5] });
    const values = insp().getByLabelText('Values');
    fireEvent.focus(values);
    fireEvent.change(values, { target: { value: '1, nope' } });
    fireEvent.blur(values);
    const alert = insp().getByRole('alert');
    expect(alert).toHaveAttribute('id', `${values.id}-error`);
    expect(values).toHaveAttribute('aria-describedby', alert.getAttribute('id')!);
    expect(alert.querySelector('svg')).toBeTruthy();
    expect(alert.querySelector('span.break-words')).toBeTruthy();
  });

  it('shows an asset field with formats, wrapping error, preview, remove and manual input', async () => {
    const id = setupBlank('avatar', { mode: 'image' }).id!;
    expect(insp().getByRole('button', { name: 'Choose image' })).toBeVisible();
    expect(insp().getByText('PNG, JPG, WebP or GIF · max 200 KB')).toBeVisible();
    expect(insp().getByText('No image selected')).toBeVisible();
    const zone = insp().getByTestId('asset-dropzone');
    const fileInput = zone.querySelector('input[type=file]') as HTMLInputElement;

    fireEvent.change(fileInput, { target: { files: [new File(['hello'], 'notes.txt', { type: 'text/plain' })] } });
    const alert = await insp().findByRole('alert');
    expect(alert).toHaveTextContent('Could not use this image');
    expect(alert).toHaveTextContent('Image is too large or not supported. Use an image under 200 KB.');
    expect(zone).toHaveAttribute('data-invalid', 'true');
    expect(insp().getByLabelText('Image asset')).toHaveAttribute('aria-invalid', 'true');
    expect(insp().getByLabelText('Image asset')).toHaveAttribute('aria-describedby', alert.getAttribute('id')!);

    const png = new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], 'pixel.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [png] } });
    await waitFor(() => expect(propsOf(id).asset).toMatch(/^data:image\/png;base64,/));
    expect(insp().queryByRole('alert')).toBeNull();
    expect(zone).not.toHaveAttribute('data-invalid', 'true');
    expect(insp().getByRole('button', { name: 'Replace image' })).toBeVisible();
    expect(zone.querySelector('img')?.getAttribute('src')).toMatch(/^data:image\/png;base64,/);
    expect(insp().getByText('Image attached')).toBeVisible();
    fireEvent.click(insp().getByRole('button', { name: 'Remove image' }));
    expect(propsOf(id).asset).toBe('');
    expect(insp().getByRole('button', { name: 'Choose image' })).toBeVisible();
    expect(insp().getByText('No image selected')).toBeVisible();

    const dataUrl = 'data:image/png;base64,iVBORw0KGgo=';
    fireEvent.change(insp().getByLabelText('Image asset'), { target: { value: dataUrl } });
    expect(propsOf(id).asset).toBe(dataUrl);
    expect(insp().getByText('Image attached')).toBeVisible();
    expect(zone.querySelector('img')?.getAttribute('src')).toBe(dataUrl);
    fireEvent.change(insp().getByLabelText('Image asset'), { target: { value: 'missing-asset' } });
    expect(insp().getByText('No preview yet. Choose a file or paste a data URL.')).toBeVisible();
    expect(zone.querySelector('img')).toBeNull();
    expect(insp().getByRole('button', { name: 'Remove image' })).toBeVisible();
  });

  it('accepts a dragged image file on the asset drop zone', async () => {
    const id = setupBlank('avatar', { mode: 'image' }).id!;
    const zone = insp().getByTestId('asset-dropzone');
    const png = new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], 'drop.png', { type: 'image/png' });
    const dataTransfer = { types: ['Files'], files: [png], dropEffect: '' };
    fireEvent.dragEnter(zone, { dataTransfer });
    fireEvent.dragOver(zone, { dataTransfer });
    expect(zone).toHaveAttribute('data-dragging', 'true');
    fireEvent.drop(zone, { dataTransfer });
    await waitFor(() => expect(propsOf(id).asset).toMatch(/^data:image\/png;base64,/));
    expect(zone).not.toHaveAttribute('data-dragging', 'true');
    expect(insp().getByText('Image attached')).toBeVisible();
  });
});

function cleanupRender() {
  cleanup();
}

describe('inspector card settings and chrome', () => {
  it('shows a fixed breadcrumb with the card name, card sections and no preview theme', () => {
    render(<EditorApp />);
    const nav = insp().getByRole('navigation', { name: 'Breadcrumb' });
    expect(nav).toHaveTextContent(`Project/${card().name}/Card`);
    expect(insp().getByRole('heading', { name: 'Inspector' })).toBeInTheDocument();
    expect(insp().getByRole('button', { name: /^Canvas/ })).toBeInTheDocument();
    expect(insp().getByRole('button', { name: /^Playback/ })).toBeInTheDocument();
    expect(insp().getByRole('button', { name: /^Export/ })).toBeInTheDocument();
    expect(insp().getByRole('button', { name: /^Data snapshot/ })).toBeInTheDocument();
    expect(insp().queryByText('Preview theme')).toBeNull();
    expect(insp().getByTestId('inspector-footer')).toHaveTextContent(`${card().layers.length} layers · ${card().canvas.width} × ${card().canvas.height}`);
  });

  it('shows a header count chip, context pill breadcrumb and section state rails', () => {
    render(<EditorApp />);
    expect(insp().getByTestId('inspector-count')).toHaveTextContent(String(card().layers.length));
    expect(insp().getByRole('heading', { name: 'Inspector' })).toBeInTheDocument();
    const nav = insp().getByRole('navigation', { name: 'Breadcrumb' });
    expect(nav).toHaveTextContent(`Project/${card().name}/Card`);
    const current = nav.querySelector('[aria-current="page"]') as HTMLElement;
    expect(current).toHaveTextContent('Card');
    expect(current.querySelector('span')?.className).toContain('rounded-full');
    const canvas = insp().getByRole('button', { name: /^Canvas/ });
    expect(canvas).toHaveAttribute('data-state', 'open');
    expect(canvas.className).toContain('data-[state=open]:border-primary/60');
    fireEvent.click(canvas);
    expect(insp().getByRole('button', { name: /^Canvas/ })).toHaveAttribute('data-state', 'closed');
    const snapshot = screen.getByTestId('inspector-section-snapshot');
    expect(snapshot.querySelector('dl')?.className).toContain('rounded-xl');
    expect(insp().getByRole('switch', { name: 'Loop' })).toBeInTheDocument();
  });

  it('updates canvas, playback, export and snapshot settings', () => {
    act(() => {
      state().updateCardSettings({ canvas: { radius: 20 } });
    });
    render(<EditorApp />);
    const name = insp().getByLabelText('Card name');
    fireEvent.change(name, { target: { value: 'Cover' } });
    fireEvent.blur(name);
    expect(card().name).toBe('Cover');
    const width = insp().getByLabelText('Width');
    fireEvent.focus(width);
    fireEvent.change(width, { target: { value: '900' } });
    fireEvent.blur(width);
    expect(card().canvas.width).toBe(900);
    const duration = insp().getByLabelText('Duration');
    fireEvent.focus(duration);
    fireEvent.change(duration, { target: { value: '4.5' } });
    fireEvent.blur(duration);
    expect(card().timeline?.duration).toBe(4.5);
    const loop = insp().getByRole('switch', { name: 'Loop' });
    fireEvent.click(loop);
    expect(card().timeline?.loop).toBe(true);
    fireEvent.click(insp().getByRole('button', { name: 'System' }));
    expect(card().export?.fonts).toBe('system');
    fireEvent.click(insp().getByRole('button', { name: 'Reset Radius to default' }));
    expect('radius' in card().canvas).toBe(false);
  });

  it('chooses, adjusts and clears the canvas background pattern', () => {
    render(<EditorApp />);
    const group = insp().getByRole('group', { name: 'Background pattern' });
    expect(within(group).getAllByRole('button')).toHaveLength(8);
    expect(within(group).getByRole('button', { name: 'None' })).toHaveAttribute('aria-pressed', 'true');
    expect(insp().queryByRole('slider', { name: 'Pattern intensity' })).toBeNull();
    fireEvent.click(within(group).getByRole('button', { name: 'Crosshatch' }));
    expect(card().canvas.pattern).toBe('crosshatch');
    expect(within(group).getByRole('button', { name: 'Crosshatch' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('card-svg').innerHTML).toContain('__canvas-pattern');
    const slider = insp().getByRole('slider', { name: 'Pattern intensity' });
    expect(slider).toBeInTheDocument();
    expect(insp().getByText('14%')).toBeInTheDocument();
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(card().canvas.patternOpacity).toBeCloseTo(0.15, 2);
    expect(insp().getByText('15%')).toBeInTheDocument();
    fireEvent.click(insp().getByRole('button', { name: 'Reset Pattern intensity to default' }));
    expect('patternOpacity' in card().canvas).toBe(false);
    expect(insp().getByText('14%')).toBeInTheDocument();
    fireEvent.click(within(group).getByRole('button', { name: 'Waves' }));
    expect(card().canvas.pattern).toBe('waves');
    expect(insp().getByText('18%')).toBeInTheDocument();
    fireEvent.keyDown(insp().getByRole('slider', { name: 'Pattern intensity' }), { key: 'ArrowRight' });
    expect(card().canvas.patternOpacity).toBeCloseTo(0.19, 2);
    fireEvent.click(within(group).getByRole('button', { name: 'None' }));
    expect(card().canvas.pattern).toBeUndefined();
    expect(card().canvas.patternOpacity).toBeUndefined();
    expect(insp().queryByRole('slider', { name: 'Pattern intensity' })).toBeNull();
    expect(screen.getByTestId('card-svg').innerHTML).not.toContain('__canvas-pattern');
    act(() => {
      state().undo();
    });
    expect(card().canvas.pattern).toBe('waves');
    expect(card().canvas.patternOpacity).toBeCloseTo(0.19, 2);
  });

  it('lists, selects, removes and adds badges with undo and an empty state', () => {
    act(() => {
      state().openTemplateAsNewProject('hero');
    });
    render(<EditorApp />);
    let section = screen.getByTestId('inspector-section-badges');
    expect(within(section).getByRole('button', { name: 'Edit badge Open source' })).toBeInTheDocument();
    expect(within(section).getByText('Open source')).toBeInTheDocument();
    fireEvent.click(within(section).getByRole('button', { name: 'Edit badge Open source' }));
    expect(insp().getByRole('navigation', { name: 'Breadcrumb' })).toHaveTextContent(/Badge/);
    expect(insp().getByLabelText('Label')).toHaveValue('github.user.company');
    act(() => {
      state().clearSelection();
    });
    section = screen.getByTestId('inspector-section-badges');
    fireEvent.click(within(section).getByRole('button', { name: 'Remove badge Open source' }));
    expect(card().layers.some((layer) => layer.type === 'badge')).toBe(false);
    section = screen.getByTestId('inspector-section-badges');
    expect(within(section).getByText('No badges yet.')).toBeInTheDocument();
    expect(screen.getByTestId('card-svg').innerHTML).not.toContain('data-layer="badge"');
    act(() => {
      state().undo();
    });
    section = screen.getByTestId('inspector-section-badges');
    fireEvent.click(within(section).getByRole('button', { name: 'Add badge' }));
    const added = card().layers.find((layer) => layer.type === 'badge' && layer.props.label === 'Badge')!;
    expect(added).toBeTruthy();
    expect(state().selectedLayerIds).toEqual([added.id]);
    expect(insp().getByLabelText('Label')).toHaveValue('Badge');
    expect(screen.getByTestId('card-svg').innerHTML).toContain('>BADGE<');
    act(() => {
      state().undo();
    });
    expect(card().layers.some((layer) => layer.id === added.id)).toBe(false);
  });

  it('shows the badges empty state on a blank card and adds a badge in one undo step', () => {
    act(() => {
      state().createBlankProjectAction('Badges');
    });
    render(<EditorApp />);
    const section = screen.getByTestId('inspector-section-badges');
    expect(within(section).getByText('No badges yet.')).toBeInTheDocument();
    fireEvent.click(within(section).getByRole('button', { name: 'Add badge' }));
    const badge = card().layers[0]!;
    expect(badge.type).toBe('badge');
    expect(card().layers).toHaveLength(1);
    expect(state().past).toHaveLength(1);
    expect(state().selectedLayerIds).toEqual([badge.id]);
    expect(insp().getByLabelText('Label')).toHaveValue('Badge');
    expect(validateCardDoc(card()).success).toBe(true);
    act(() => {
      state().undo();
    });
    expect(card().layers).toHaveLength(0);
    expect(state().selectedLayerIds).toEqual([]);
  });

  it('localizes the data snapshot rows and expands them', () => {
    render(<EditorApp />);
    fireEvent.click(insp().getByRole('button', { name: /^Data snapshot/ }));
    const section = screen.getByTestId('inspector-section-snapshot');
    expect(within(section).getByText('Account')).toBeInTheDocument();
    expect(within(section).getByText('Source')).toBeInTheDocument();
    expect(within(section).getByText('Fetched')).toBeInTheDocument();
    expect(within(section).getByText('Repositories')).toBeInTheDocument();
    expect(within(section).getByText('Contribution days')).toBeInTheDocument();
    expect(section.textContent).not.toMatch(/\brepos\b|\bdays\b/);
    expect(section.textContent).toMatch(/@[a-z0-9-]+/i);
  });
});

describe('inspector binding, motion, persistence and lock', () => {
  it('binds, shows bound state, unbinds and only shows the binding hint when bound', async () => {
    const id = setupBlank('badge').id!;
    fireEvent.click(insp().getByRole('button', { name: /^Data binding/ }));
    expect(insp().queryByText(/This prop is driven by data binding/)).toBeNull();
    const binding = insp().getByLabelText('Label binding path');
    fireEvent.change(binding, { target: { value: 'github.user.name' } });
    expect((layerOf(id).bind as Record<string, string> | undefined)?.label).toBe('github.user.name');
    expect(insp().getByText(/This prop is driven by data binding/)).toBeInTheDocument();
    expect(insp().getAllByText('Bound').length).toBeGreaterThan(0);
    const boundField = insp().getAllByLabelText('Label').find((element) => (element as HTMLInputElement).disabled);
    expect(boundField).toHaveValue('github.user.name');
    fireEvent.click(insp().getByRole('button', { name: 'Unbind Label' }));
    expect(layerOf(id).bind).toBeUndefined();
    expect(insp().queryByText(/This prop is driven by data binding/)).toBeNull();
    expect(insp().getByText('Not bound')).toBeInTheDocument();
  });

  it('surfaces bind-only props such as chart data and stats panel values', () => {
    setupBlank('bar-chart');
    fireEvent.click(insp().getByRole('button', { name: /^Data binding/ }));
    expect(insp().getByLabelText('Chart data binding path')).toHaveValue('github.contributions.monthly');
    expect(insp().getByRole('button', { name: 'Unbind Chart data' })).toBeInTheDocument();
    expect(bindingSuggestion('stats-panel', 'streak')).toBe('github.contributions.currentStreak');

    cleanupRender();
    setupBlank('stats-panel');
    fireEvent.click(insp().getByRole('button', { name: /^Data binding/ }));
    for (const label of ['Current streak', 'Contributions', 'Active days', 'Best day', 'Monthly totals']) {
      expect(insp().getByText(label)).toBeInTheDocument();
    }
  });

  it('adds, edits, coalesces and removes motion path points with a preview', () => {
    const id = setupBlank('badge').id!;
    fireEvent.click(insp().getByRole('button', { name: /^Motion/ }));
    fireEvent.click(insp().getByRole('button', { name: 'Add motion path' }));
    const editor = screen.getByTestId('motion-path-editor');
    expect(within(editor).getByRole('img', { name: 'Motion path preview' })).toBeInTheDocument();
    expect(editor.querySelectorAll('[data-testid^="motion-path-point-"]')).toHaveLength(2);
    const xs = within(editor).getAllByLabelText('X');
    fireEvent.focus(xs[1]!);
    fireEvent.change(xs[1]!, { target: { value: '80' } });
    expect((layerOf(id).motion as { path?: { points: Array<{ t: number; x: number; y: number }> } } | undefined)?.path?.points[1]?.x).toBe(60);
    fireEvent.blur(xs[1]!);
    expect((layerOf(id).motion as { path?: { points: Array<{ t: number; x: number; y: number }> } } | undefined)?.path?.points[1]?.x).toBe(80);
    const times = within(editor).getAllByLabelText('Time');
    fireEvent.focus(times[1]!);
    fireEvent.change(times[1]!, { target: { value: '2' } });
    fireEvent.blur(times[1]!);
    expect((layerOf(id).motion as { path?: { points: Array<{ t: number; x: number; y: number }> } } | undefined)?.path?.points[1]?.t).toBe(2);
    fireEvent.click(within(editor).getByRole('button', { name: 'Add point' }));
    expect(screen.getByTestId('motion-path-editor').querySelectorAll('[data-testid^="motion-path-point-"]')).toHaveLength(3);
    fireEvent.click(within(screen.getByTestId('motion-path-editor')).getAllByRole('button', { name: 'Remove point' })[0]!);
    expect(screen.getByTestId('motion-path-editor').querySelectorAll('[data-testid^="motion-path-point-"]')).toHaveLength(2);
    fireEvent.click(within(screen.getByTestId('motion-path-editor')).getByRole('button', { name: 'Remove path' }));
    expect(screen.queryByTestId('motion-path-editor')).toBeNull();
    expect(insp().getByRole('button', { name: 'Add motion path' })).toBeInTheDocument();
    expect(validateCardDoc(card()).success).toBe(true);
  });

  it('persists section open state in localStorage across remounts', () => {
    const { view } = setupBlank('text');
    const dataButton = () => insp().getByRole('button', { name: /^Data binding/ });
    expect(dataButton()).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(dataButton());
    expect(dataButton()).toHaveAttribute('aria-expanded', 'true');
    const stored = JSON.parse(localStorage.getItem(INSPECTOR_SECTIONS_STORAGE_KEY) ?? '{}') as Record<string, boolean>;
    expect(stored['layer:data']).toBe(true);
    view.unmount();
    render(<EditorApp />);
    expect(insp().getByRole('button', { name: /^Data binding/ })).toHaveAttribute('aria-expanded', 'true');
  });

  it('disables edits on a locked layer while keeping unlock available in the header', () => {
    const id = setupBlank('badge').id!;
    const lock = insp().getByRole('button', { name: 'Locked' });
    expect(lock).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(lock);
    expect(insp().getByRole('button', { name: 'Locked' })).toHaveAttribute('aria-pressed', 'true');
    expect(insp().getByRole('status')).toHaveTextContent('This layer is locked');
    expect(insp().getByLabelText('X')).toBeDisabled();
    expect(insp().getByLabelText('Label')).toBeDisabled();
    expect(insp().getByRole('button', { name: 'Visible' })).toBeEnabled();
    expect(insp().getByLabelText('Layer name')).toBeEnabled();
    fireEvent.click(insp().getByRole('button', { name: 'Locked' }));
    expect(insp().getByLabelText('X')).toBeEnabled();
    expect(layerOf(id).x).toBeGreaterThanOrEqual(0);
  });
});

describe('inspector multi-selection and footer', () => {
  function setupThree() {
    setViewportWidth(1440);
    act(() => {
      state().createBlankProjectAction('Multi');
    });
    let ids: string[] = [];
    act(() => {
      const a = state().addLayer('text', { x: 100, y: 100 });
      const b = state().addLayer('badge', { x: 300, y: 140 });
      const c = state().addLayer('shape', { x: 200, y: 260 });
      ids = [a.id, b.id, c.id];
      state().setSelection(ids);
    });
    render(<EditorApp />);
    return ids;
  }

  it('shows mixed values, applies edits to all selected layers and updates the footer', () => {
    const ids = setupThree();
    expect(insp().getByText('3 layers selected')).toBeInTheDocument();
    expect(insp().getByLabelText('Width')).toHaveAttribute('placeholder', 'Mixed');
    expect(insp().getByLabelText('Height')).toHaveAttribute('placeholder', 'Mixed');
    fireEvent.focus(insp().getByLabelText('Width'));
    fireEvent.change(insp().getByLabelText('Width'), { target: { value: '200' } });
    fireEvent.blur(insp().getByLabelText('Width'));
    expect(ids.map((id) => layerOf(id).w)).toEqual([200, 200, 200]);
    fireEvent.focus(insp().getByLabelText('Rotation'));
    fireEvent.change(insp().getByLabelText('Rotation'), { target: { value: '15' } });
    fireEvent.blur(insp().getByLabelText('Rotation'));
    expect(ids.map((id) => layerOf(id).rotate)).toEqual([15, 15, 15]);
    expect(insp().getByTestId('inspector-footer').textContent).toMatch(/^3 layers selected · \d+ × \d+$/);
    const alignButtons = within(insp().getByRole('group', { name: 'Selection actions' })).getAllByRole('button');
    expect(alignButtons).toHaveLength(8);
    fireEvent.click(insp().getByRole('button', { name: 'Align left' }));
    const xs = ids.map((id) => layerOf(id).x);
    expect(new Set(xs).size).toBe(1);
    expect(insp().getByRole('button', { name: 'Distribute horizontally' })).toBeEnabled();
    fireEvent.click(insp().getByRole('button', { name: 'Duplicate' }));
    expect(card().layers.length).toBe(6);
  });

  it('shows mixed opacity and applies a common value', () => {
    const ids = setupThree();
    act(() => {
      state().updateLayer(ids[0]!, { opacity: 0.5 }, 'test-op');
    });
    expect(insp().getByText('Mixed')).toBeInTheDocument();
    const slider = insp().getByRole('slider', { name: 'Opacity' });
    fireEvent.keyDown(slider, { key: 'ArrowLeft' });
    const opacities = ids.map((id) => layerOf(id).opacity);
    expect(new Set(opacities).size).toBe(1);
    expect(opacities[0]).toBeLessThan(1);
  });

  it('shows indeterminate visible and locked switches and resolves them across the selection', () => {
    const ids = setupThree();
    act(() => {
      state().setLayersHidden([ids[0]!], true);
      state().setSelection(ids);
      state().toggleLayersLock([ids[1]!]);
    });
    const visible = insp().getByRole('switch', { name: 'Visible' });
    expect(visible).toHaveAttribute('aria-checked', 'mixed');
    fireEvent.click(visible);
    expect(ids.every((id) => activeProjectOf(state()).layerState[card().name]?.[id]?.hidden !== true)).toBe(true);
    const locked = insp().getByRole('switch', { name: 'Locked' });
    expect(locked).toHaveAttribute('aria-checked', 'mixed');
    fireEvent.click(locked);
    expect(ids.every((id) => activeProjectOf(state()).layerState[card().name]?.[id]?.locked === true)).toBe(true);
    fireEvent.click(insp().getByRole('switch', { name: 'Locked' }));
    expect(ids.every((id) => activeProjectOf(state()).layerState[card().name]?.[id]?.locked !== true)).toBe(true);
  });

  it('uses the real layer index and layer size in the layer footer', () => {
    setViewportWidth(1440);
    act(() => {
      state().createBlankProjectAction('Footer');
    });
    let ids: string[] = [];
    act(() => {
      ids = [state().addLayer('text').id, state().addLayer('badge').id];
      state().selectLayer(ids[1]!);
    });
    render(<EditorApp />);
    expect(insp().getByTestId('inspector-footer')).toHaveTextContent('Badge · 2 / 2 · 140 × 28');
    expect(insp().getByRole('navigation', { name: 'Breadcrumb' })).toHaveTextContent('Project/card/Badge');
  });

  it('shows layer position, state chips and icon-only footer indicators', () => {
    setViewportWidth(1440);
    act(() => {
      state().createBlankProjectAction('Footer');
    });
    let ids: string[] = [];
    act(() => {
      ids = [state().addLayer('text').id, state().addLayer('badge').id];
      state().selectLayer(ids[1]!);
    });
    render(<EditorApp />);
    expect(insp().getByTestId('inspector-count')).toHaveTextContent('2 / 2');
    expect(insp().getByTestId('inspector-count')).toHaveAttribute('title', 'Layer 2 of 2');
    expect(insp().getAllByText('Layer 2 of 2').length).toBeGreaterThan(0);
    expect(insp().queryByTestId('inspector-state-chips')).toBeNull();
    const footer = insp().getByTestId('inspector-footer');
    expect(footer.textContent).toBe('Badge · 2 / 2 · 140 × 28');
    fireEvent.click(insp().getByRole('button', { name: 'Locked' }));
    const chips = screen.getByTestId('inspector-state-chips');
    expect(chips).toHaveTextContent('Locked');
    expect(chips).not.toHaveTextContent('Hidden');
    expect(chips.querySelectorAll('svg')).toHaveLength(1);
    expect(footer.textContent).toBe('Badge · 2 / 2 · 140 × 28');
    const indicators = within(insp().getByTestId('inspector-footer-chips')).getAllByRole('img');
    expect(indicators.map((chip) => chip.getAttribute('aria-label'))).toEqual(['Locked']);
    fireEvent.click(insp().getByRole('button', { name: 'Locked' }));
    expect(insp().queryByTestId('inspector-state-chips')).toBeNull();
    expect(insp().queryByTestId('inspector-footer-chips')).toBeNull();
  });

  it('labels the multi header with a count chip and an icon in the locked notice', () => {
    setViewportWidth(1440);
    act(() => {
      state().createBlankProjectAction('Multi');
    });
    let ids: string[] = [];
    act(() => {
      const a = state().addLayer('text');
      const b = state().addLayer('badge');
      ids = [a.id, b.id];
      state().setSelection(ids);
      state().toggleLayersLock(ids);
      state().setLayersHidden([ids[0]!], true);
      state().setSelection(ids);
    });
    render(<EditorApp />);
    expect(insp().getByTestId('inspector-count')).toHaveTextContent('2 / 2');
    expect(insp().getByText('2 layers selected', { exact: true })).toBeInTheDocument();
    const chips = insp().getByTestId('inspector-state-chips');
    expect(chips).toHaveTextContent('Locked');
    expect(chips).toHaveTextContent('Hidden');
    const status = insp().getByRole('status');
    expect(status).toHaveTextContent('All selected layers are locked');
    expect(status.querySelector('svg')).toBeTruthy();
    expect(insp().getByTestId('inspector-footer').textContent).toMatch(/^2 layers selected · \d+ × \d+$/);
    const indicators = within(insp().getByTestId('inspector-footer-chips')).getAllByRole('img');
    expect(indicators.map((chip) => chip.getAttribute('aria-label')).sort()).toEqual(['Hidden', 'Locked']);
  });
});
