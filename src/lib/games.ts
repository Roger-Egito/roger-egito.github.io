/**
 * The games in the order they appear on the site, first to last.
 *
 * The order lives in one list, src/content/games/order.json, rather than as a number on
 * each game. Moving one game is then one change to one file, which is what lets the
 * admin panel reorder by dragging without rewriting every game it passes.
 *
 * The list has to name every game exactly once. A game left out, a slug written twice,
 * or a slug with no file stops the build with the slug in the message, so a game can't
 * silently vanish from the grid or the list fall out of step with the folder.
 */
import { getCollection, type CollectionEntry } from 'astro:content';
import hero from '../content/games/hero.json';
import order from '../content/games/order.json';

export async function gamesInOrder(): Promise<CollectionEntry<'games'>[]> {
  const games = await getCollection('games');
  const bySlug = new Map(games.map((game) => [game.id, game]));
  const where = 'src/content/games/order.json';

  const seen = new Set<string>();
  for (const slug of order) {
    if (seen.has(slug)) throw new Error(`${where} lists "${slug}" twice.`);
    if (!bySlug.has(slug)) throw new Error(`${where} lists "${slug}", but there's no ${slug}.mdx.`);
    seen.add(slug);
  }
  const missing = games.filter((game) => !seen.has(game.id)).map((game) => game.id);
  if (missing.length) {
    throw new Error(`${where} is missing ${missing.map((slug) => `"${slug}"`).join(', ')}. Add each one where it should appear.`);
  }

  return order.map((slug) => bySlug.get(slug)!);
}

/**
 * The games whose clips play behind the hero, from src/content/games/hero.json, which the
 * admin panel edits. The reel shuffles them on load, so the list's order means nothing.
 * A slug written twice or with no game stops the build, the same as order.json, and
 * Header.astro stops it for a game whose clips were never encoded.
 */
export async function heroGames(): Promise<CollectionEntry<'games'>[]> {
  const games = await getCollection('games');
  const where = 'src/content/games/hero.json';
  const seen = new Set<string>();
  for (const slug of hero) {
    if (seen.has(slug)) throw new Error(`${where} lists "${slug}" twice.`);
    if (!games.some((game) => game.id === slug)) throw new Error(`${where} lists "${slug}", but there's no ${slug}.mdx.`);
    seen.add(slug);
  }
  return hero.map((slug) => games.find((game) => game.id === slug)!);
}
