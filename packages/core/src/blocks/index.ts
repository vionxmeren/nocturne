import type { Layer } from '../types.js';
import type { BlockContext } from './context.js';
import { renderDivider } from './divider.js';
import { renderIdentity } from './identity.js';
import { renderLines } from './lines.js';
import { renderPanel } from './panel.js';
import { renderText } from './text.js';

export type { BlockContext } from './context.js';
export { renderText } from './text.js';
export { renderIdentity } from './identity.js';
export { renderLines } from './lines.js';
export { renderDivider } from './divider.js';
export { renderPanel } from './panel.js';

export function renderLayerContent(layer: Layer, context: BlockContext): string {
  switch (layer.type) {
    case 'text':
      return renderText(layer, context);
    case 'identity':
      return renderIdentity(layer, context);
    case 'lines':
      return renderLines(layer, context);
    case 'divider':
      return renderDivider(layer, context);
    case 'panel':
      return renderPanel(layer, context);
  }
}
