/**
 * The tags the site's own code needs by name, and what for. The admin panel lets them be
 * renamed (their label), but not deleted or moved to another category, and tells whoever
 * tries why. Each list comes from the code that uses it, so they can't fall out of step.
 */
import { derivedFilters, statusTags } from './filters';
import { roleIds, roleLenses } from './roles';
import { stores, tags, type TagId } from './tags';

const reasons = new Map<TagId, string[]>();
const lock = (id: TagId, reason: string) => reasons.set(id, [...(reasons.get(id) ?? []), reason]);

for (const role of roleIds) for (const id of roleLenses[role].anyOf) lock(id, `It puts games on the /${role}/ page.`);
for (const { tag } of stores) lock(tag, 'The store links and the Released filter use it.');
for (const id of statusTags) lock(id, 'The Status filter uses it.');
// Who made a game, as search engines read it (pages/games/[slug].astro and StructuredData.astro).
lock('ludomancer', "Search engines read it as the studio I work for.");
lock('personal', "Search engines read its games as made by me.");
lock('personal client', "Search engines read its games as made for a client who isn't named.");

export const lockedTags: ReadonlyMap<string, string[]> = reasons;

/** Names no tag can have, since the address bar (?f=) already uses them for filters that aren't tags. */
export const reservedTagIds = Object.keys(derivedFilters);

for (const [id, why] of lockedTags) {
  if (!(id in tags)) throw new Error(`The tag "${id}" is missing from src/config/tags.json. ${why.join(' ')}`);
}
for (const id of reservedTagIds) {
  if (id in tags) throw new Error(`The tag "${id}" in src/config/tags.json has the name of a filter the site already has. Rename one of them.`);
}
