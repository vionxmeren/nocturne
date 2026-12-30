import type { Layer } from '../types.js';
import type { BlockContext } from './context.js';
import { renderAvatar } from './avatar.js';
import { renderBadge } from './badge.js';
import { renderBarChart } from './barChart.js';
import { renderDivider } from './divider.js';
import { renderHeatmap } from './heatmap.js';
import { renderIdentity } from './identity.js';
import { renderLanguageBar } from './languageBar.js';
import { renderLines } from './lines.js';
import { renderPanel } from './panel.js';
import { renderRepoCard } from './repoCard.js';
import { renderSectionTitle } from './sectionTitle.js';
import { renderShape } from './shape.js';
import { renderIcon } from './icon.js';
import { renderQuote } from './quote.js';
import { renderSparkline } from './sparkline.js';
import { renderProgress } from './progress.js';
import { renderGroup } from './group.js';
import { renderStat } from './stat.js';
import { renderStatsPanel } from './statsPanel.js';
import { renderText } from './text.js';
import { renderTile } from './tile.js';

export type { BlockContext } from './context.js';
export { renderText } from './text.js';
export { renderIdentity } from './identity.js';
export { renderLines, renderCanvasPattern, CANVAS_PATTERNS, CANVAS_PATTERN_DEFAULT_OPACITY } from './lines.js';
export { renderDivider } from './divider.js';
export { renderPanel } from './panel.js';
export { renderAvatar, resolveAsset } from './avatar.js';
export { renderStat } from './stat.js';
export { renderTile } from './tile.js';
export { renderBarChart, shortMonthLabel } from './barChart.js';
export { renderHeatmap } from './heatmap.js';
export { renderRepoCard } from './repoCard.js';
export { renderLanguageBar } from './languageBar.js';
export { renderStatsPanel } from './statsPanel.js';
export { renderSectionTitle } from './sectionTitle.js';
export { renderBadge } from './badge.js';
export { renderShape } from './shape.js';
export { renderIcon } from './icon.js';
export { renderQuote } from './quote.js';
export { renderSparkline } from './sparkline.js';
export { renderProgress } from './progress.js';
export { renderGroup } from './group.js';
export { ICON_NAMES, ICON_LABELS, ICON_PATHS } from './iconPaths.js';
export { LANGUAGE_COLORS, languageColor } from './context.js';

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
    case 'avatar':
      return renderAvatar(layer, context);
    case 'stat':
      return renderStat(layer, context);
    case 'tile':
      return renderTile(layer, context);
    case 'bar-chart':
      return renderBarChart(layer, context);
    case 'heatmap':
      return renderHeatmap(layer, context);
    case 'repo-card':
      return renderRepoCard(layer, context);
    case 'language-bar':
      return renderLanguageBar(layer, context);
    case 'stats-panel':
      return renderStatsPanel(layer, context);
    case 'section-title':
      return renderSectionTitle(layer, context);
    case 'badge':
      return renderBadge(layer, context);
    case 'shape':
      return renderShape(layer, context);
    case 'icon':
      return renderIcon(layer, context);
    case 'quote':
      return renderQuote(layer, context);
    case 'sparkline':
      return renderSparkline(layer, context);
    case 'progress':
      return renderProgress(layer, context);
    case 'group':
      return renderGroup(layer, context);
  }
}
