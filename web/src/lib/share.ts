import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import { parseProjectBackup, type NocturneProject } from '../editor/project';

export const SHARE_URL_SOFT_LIMIT = 8000;

export interface StrippedShareProject {
  project: NocturneProject;
  excludedImages: number;
}

function isDataUri(value: unknown): value is string {
  return typeof value === 'string' && /^data:image\/[a-z0-9.+-]+;base64,/i.test(value);
}

/**
 * Copies a project for share links and removes embedded image data, which
 * would make the URL huge. Remote URLs and ordinary card content stay intact.
 */
export function stripShareAssets(project: NocturneProject): StrippedShareProject {
  const copy = JSON.parse(JSON.stringify(project)) as NocturneProject;
  let excludedImages = 0;
  for (const card of copy.cards) {
    const removedKeys = new Set<string>();
    if (card.assets && typeof card.assets === 'object') {
      for (const [key, value] of Object.entries(card.assets)) {
        if (!isDataUri(value)) continue;
        delete card.assets[key];
        removedKeys.add(key);
        excludedImages += 1;
      }
      if (Object.keys(card.assets).length === 0) delete card.assets;
    }
    for (const layer of card.layers) {
      if (layer.type !== 'avatar') continue;
      const asset = layer.props.asset;
      if (isDataUri(asset)) {
        delete (layer.props as { asset?: string }).asset;
        excludedImages += 1;
      } else if (asset && removedKeys.has(asset)) {
        delete (layer.props as { asset?: string }).asset;
      }
    }
  }
  return { project: copy, excludedImages };
}

export interface ShareLinkResult {
  url: string;
  token: string;
  excludedImages: number;
  tooLong: boolean;
}

export function buildShareLink(project: NocturneProject, baseHref: string): ShareLinkResult {
  const stripped = stripShareAssets(project);
  const token = compressToEncodedURIComponent(JSON.stringify(stripped.project));
  const url = new URL(baseHref);
  url.hash = `doc=${token}`;
  const href = url.toString();
  return {
    url: href,
    token,
    excludedImages: stripped.excludedImages,
    tooLong: href.length > SHARE_URL_SOFT_LIMIT,
  };
}

export function extractShareToken(hash: string): string | null {
  const match = /^#?doc=(.+)$/.exec(hash.trim());
  return match && match[1] ? match[1] : null;
}

export function decodeShareJson(token: string): string | null {
  try {
    const json = decompressFromEncodedURIComponent(token);
    return json || null;
  } catch {
    return null;
  }
}

export function decodeSharedProject(token: string): NocturneProject | null {
  const json = decodeShareJson(token);
  if (!json) return null;
  try {
    return parseProjectBackup(JSON.parse(json));
  } catch {
    return null;
  }
}
