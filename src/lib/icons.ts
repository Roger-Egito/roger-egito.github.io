/**
 * Font Awesome's two free sets, looked up by the name Font Awesome prints: 'pen-ruler',
 * 'itch-io', 'unity'. Icon.astro draws them, and lib/site-media.ts lists the ones in use.
 */
import * as solid from '@fortawesome/free-solid-svg-icons';
import * as brands from '@fortawesome/free-brands-svg-icons';

type Glyph = { icon: [number, number, unknown, unknown, string | string[]] };

/** Solid is searched before brands. */
export const iconSets = [solid, brands] as unknown as Record<string, Glyph | undefined>[];

/** 'network-wired' -> 'faNetworkWired', 'itch-io' -> 'faItchIo'. */
const toExport = (value: string) =>
  'fa' + value.replace(/(^|-)([a-z0-9])/g, (_match, _sep, char: string) => char.toUpperCase());

/** An icon's drawing, or null when neither set has that name. */
export function glyph(name: string): { viewBox: string; d: string } | null {
  const found = iconSets.map((set) => set[toExport(name)]).find((entry) => Array.isArray(entry?.icon));
  if (!found) return null;
  const [width, height, , , path] = found.icon;
  return { viewBox: `0 0 ${width} ${height}`, d: Array.isArray(path) ? path.join(' ') : path };
}
