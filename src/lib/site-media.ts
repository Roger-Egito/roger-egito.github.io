/**
 * The site's own pictures, clips and icons, everything that isn't in a game's folder, with
 * what uses each one. The admin panel's Media page shows them. It's worked out from the
 * source while the site builds, so the list can't fall behind the code.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import hero from '../content/games/hero.json';
import { categories, labelOf, tags, type TagId } from '../config/tags';
import { glyph } from './icons';

const MEDIA = /\.(?:webp|png|jpe?g|svg|ico|gif|avif|mp4|webm)$/i;
const CODE = /\.(?:astro|ts|css|json|mjs)$/;

/** Every file under a folder, as paths from the project root with forward slashes. */
const filesIn = (folder: string) =>
  readdirSync(join(process.cwd(), folder), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(process.cwd().length + 1).replaceAll('\\', '/'));

/** A file's text without its comment lines, since a file named in a comment isn't in use. */
const read = (path: string) => readFileSync(join(process.cwd(), path), 'utf8').replace(/^[ \t]*(?:\/\/|\/?\*).*$/gm, '');

/** A map from a thing to what uses it, each user once. */
function users() {
  const map = new Map<string, Set<string>>();
  return {
    add: (thing: string, user: string) => map.set(thing, (map.get(thing) ?? new Set()).add(user)),
    of: (thing: string) => [...(map.get(thing) ?? [])].sort(),
    things: () => [...map.keys()].sort(),
  };
}

export function siteMedia() {
  const code = [...filesIn('src').filter((path) => CODE.test(path)), 'public/site.webmanifest'].map((path) => ({ name: basename(path), text: read(path) }));

  const media = users();
  const icons = users();
  for (const { name, text } of code) {
    // Imports and stylesheet addresses are relative, like '../assets/banner.webp'.
    for (const [, path] of text.matchAll(/\.\.?\/assets\/([\w./-]+\.\w+)/g)) media.add(`src/assets/${path}`, name);
    // Files in public/ are named from the site's root, like "/favicon.ico".
    for (const [, path] of text.matchAll(/["'`}]\/([\w-]+\.(?:png|ico|svg|jpg|webp))["'`]/g)) media.add(`public/${path}`, name);
    for (const [, icon] of text.matchAll(/<Icon\s+name="([a-z0-9-]+)"/g)) icons.add(icon, name);
    // Lists that carry an icon per item, like the social links. The tags' are named below.
    if (name === 'tags.ts') continue;
    for (const [, icon] of text.matchAll(/["']?\bicon["']?:\s*["']([a-z0-9-]+)["']/g)) icons.add(icon, name);
  }
  // A tag's icon is a file when it has a dot, and a Font Awesome name when it doesn't.
  for (const id of Object.keys(tags) as TagId[]) {
    const { icon } = tags[id] as { icon?: string };
    if (icon?.includes('.')) media.add(`src/assets/tags/${icon}`, `${labelOf(id)} tag`);
    else if (icon) icons.add(icon, `${labelOf(id)} tag`);
  }
  for (const category of Object.values(categories) as { label: string; chipIcon?: string }[]) {
    if (category.chipIcon) icons.add(category.chipIcon, `${category.label} tags`);
  }

  const paths = [...filesIn('src/assets'), ...filesIn('public')].filter((path) => MEDIA.test(path)).sort();
  // The hero plays <slug>-<height>.mp4 for each game in hero.json.
  for (const path of paths) {
    const slug = /^src\/assets\/hero\/(.+)-\d+\.mp4$/.exec(path)?.[1];
    if (slug && hero.includes(slug)) media.add(path, 'Hero');
  }

  return {
    media: paths.map((path) => ({ path, size: statSync(join(process.cwd(), path)).size, usedBy: media.of(path) })),
    // "icon" is a common word, so only names Font Awesome has are icons.
    icons: icons.things().flatMap((name) => {
      const drawing = glyph(name);
      return drawing ? [{ name, ...drawing, usedBy: icons.of(name) }] : [];
    }),
  };
}
