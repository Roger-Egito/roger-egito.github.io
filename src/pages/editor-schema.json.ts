// What the admin panel needs to know about this site's content, served as JSON so the
// panel never keeps its own copy: the tags it can offer and their categories, the work
// sections a write-up can have, the role pages a CV can belong to, the limits the
// content schema enforces, what each site setting and color is for, and the site's own
// pictures and icons with what uses them.
//
// Everything here is already public on the site itself, so the file is too. It's built
// with the rest of the site, so it always matches the code that will check a commit.
import type { APIRoute } from 'astro';
import { categories, categoryOrder, dropsGroupWord, labelOf, stores, tags, type TagId } from '../config/tags';
import { lockedTags, reservedTagIds } from '../config/locked-tags';
import { roleLenses, workSections } from '../config/roles';
import { siteFields } from '../config/site';
import { summaryMax } from '../config/limits';
import theme from '../config/theme.json';
import { siteMedia } from '../lib/site-media';

export const GET: APIRoute = () => {
  const schema = {
    version: 1,
    categories: categoryOrder.map((id) => ({
      id,
      label: categories[id].label,
      plural: categories[id].plural,
      // Whether its tags' icons show, and whether a card drops the category's word from them.
      icons: categories[id].icons !== 'none',
      dropsWord: dropsGroupWord.includes(id),
    })),
    tags: (Object.keys(tags) as TagId[]).sort().map((id) => ({
      id,
      label: labelOf(id),
      category: tags[id].category,
      // Why it can't be deleted, for the ones the site's code needs.
      locked: lockedTags.get(id),
    })),
    reservedTagIds,
    stores: stores.map(({ field, tag }) => ({ field, tag, label: labelOf(tag) })),
    workSections: Object.entries(workSections).map(([id, label]) => ({ id, label })),
    roles: Object.entries(roleLenses).map(([id, lens]) => ({ id, label: lens.label, tags: lens.anyOf })),
    cvVersions: ['general', ...Object.keys(roleLenses)],
    limits: { summary: summaryMax },
    site: siteFields,
    theme: { groups: theme.groups, colors: theme.colors },
    ...siteMedia(),
  };
  return new Response(JSON.stringify(schema, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
