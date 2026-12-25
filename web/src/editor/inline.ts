import type { Layer } from '@nocturne/core';

/**
 * The prop edited by inline canvas text editing, or null when the block has no
 * inline text or the prop is driven by data binding (which would override it).
 */
export function inlineTextProp(layer: Layer): string | null {
  let prop: string | null = null;
  switch (layer.type) {
    case 'text':
      prop = 'text';
      break;
    case 'section-title':
      prop = 'title';
      break;
    case 'badge':
    case 'tile':
      prop = 'label';
      break;
    case 'stat':
      prop = 'eyebrow';
      break;
    case 'identity':
      prop = 'first';
      break;
    case 'panel':
      prop = 'title';
      break;
    case 'repo-card':
      prop = 'name';
      break;
    case 'divider':
      prop = 'label';
      break;
    case 'quote':
      prop = 'text';
      break;
    case 'icon':
      prop = 'label';
      break;
    case 'progress':
      prop = 'label';
      break;
    case 'sparkline':
      prop = 'eyebrow';
      break;
    default:
      prop = null;
  }
  if (!prop) return null;
  if (layer.bind && layer.bind[prop]) return null;
  return prop;
}

export function inlineTextValue(layer: Layer, prop: string): string {
  const value = (layer.props as Record<string, unknown>)[prop];
  return typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '';
}
