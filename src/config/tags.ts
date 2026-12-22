/**
 * Every tag a game is allowed to carry, and how each kind is presented. The tags
 * themselves are in tags.json, which the admin panel edits. The categories are here,
 * since the site's code gives each one its own place and look.
 *
 * A game lists tags by id, as plain lowercase strings in its front matter:
 *
 *     tags: [game designer, unity, ludomancer]
 *
 * Writing a tag that isn't registered fails the build, naming the file and the
 * offending tag (see the check in src/content.config.ts), so a typo stops the build
 * instead of shipping as a filter that matches nothing.
 *
 * Ids are written in lowercase because the same words appear in lowercase in the hero
 * credit ("game designer and game developer for Cursed Blight"). An id never changes once
 * a game uses it. What the page shows is the tag's `label`.
 */
import registry from './tags.json';

/** Where a category's icons sit, relative to the date on a portfolio card. */
type IconSide = 'left' | 'right' | 'none';

export interface Category {
  /** Singular, used as the label in a game's detail table. */
  label: string;
  /** Heading for the same row when a game has more than one. */
  plural: string;
  /**
   * Whether this category's tags show as icons beside a card's date, and which side of
   * it they sit on.
   */
  icons: IconSide;
  /**
   * Responsibilities only. A Font Awesome free name, shown inside every one of this
   * discipline's chips on a card. It stands in for the word the chip drops, which is
   * why design and programming need theirs most.
   */
  chipIcon?: string;
}

export interface Tag {
  category: CategoryId;
  /** What it reads as on the page. */
  label: string;
  /**
   * Either any Font Awesome free name ('unity', 'network-wired', 'dice'), or a file
   * sitting in src/assets/tags/ ('ludomancer.svg'). Anything containing a dot is
   * treated as a filename, which is why Font Awesome names never have one.
   *
   * Font Awesome names need no setting up. Search https://fontawesome.com/search?m=free
   * and use the name as printed. A name that doesn't exist fails the build and suggests
   * the closest matches. A tag with no icon at all simply shows as text.
   */
  icon?: string;
  /**
   * Roles only. How the title reads once a game marks it sole, when the plain label
   * says too much next to the prefix: "Sole Designer" rather than "Sole Game
   * Designer". Left off, the prefix goes on the normal label.
   */
  soleLabel?: string;
  /** Why the tag is the way it is, for whoever edits it. The site never shows it. */
  note?: string;
}

/* ---------------------------------------------------------------- categories --- */

export const categories = {
  // Where you can actually get the thing, or that you can't. Shares the eyebrow's icon
  // row with technology and leads it, because "is this out?" comes before "what's it
  // built in?".
  platform: { label: 'Platform', plural: 'Platforms', icons: 'right' },
  role: { label: 'Role', plural: 'Roles', icons: 'none' },
  genre: { label: 'Genre', plural: 'Genres', icons: 'none' },
  // Icons by the year for a quick read of the stack.
  technology: { label: 'Built with', plural: 'Built with', icons: 'right' },
  // Shares the right-hand icon row with platform and technology. Where it lands in
  // that row is set by categoryOrder below, not here.
  client: { label: 'Client', plural: 'Clients', icons: 'right' },
  // What this site itself offers for a game, as opposed to what the game is or who it
  // was for.
  feature: { label: 'Feature', plural: 'Features', icons: 'right' },
  generic: { label: 'Tag', plural: 'Tags', icons: 'none' },

  // Responsibilities: what I did on a game, grouped into five disciplines. Roles above
  // are the titles I held, these are the work behind them. Each discipline is a labeled
  // group of chips on a card and a line on a game's page. The groups are broad on
  // purpose: writing counts as design, software engineering as programming, and
  // marketing, localization, QA and content as production. The label doubles as the
  // plural since a discipline reads the same either way.
  // chipIcon is the mark each discipline wears on a card. Not pen-ruler for design:
  // that one already sits on the roles line right above, where it means something else.
  design: { label: 'Design', plural: 'Design', icons: 'none', chipIcon: 'compass-drafting' },
  programming: { label: 'Programming', plural: 'Programming', icons: 'none', chipIcon: 'code' },
  art: { label: 'Art', plural: 'Art', icons: 'none', chipIcon: 'palette' },
  audio: { label: 'Audio', plural: 'Audio', icons: 'none', chipIcon: 'volume-high' },
  production: { label: 'Production', plural: 'Production', icons: 'none', chipIcon: 'clipboard-list' },
} as const satisfies Record<string, Category>;

export type CategoryId = keyof typeof categories;

/** The responsibility disciplines, in the order they read everywhere. */
const responsibilities: CategoryId[] = ['design', 'programming', 'art', 'audio', 'production'];

/**
 * Left to right on the card, and top to bottom in a game's detail table. Tags sort
 * alphabetically within each category, and the categories themselves sort by this
 * list. Reorder here and every surface follows.
 */
export const categoryOrder: CategoryId[] = [
  'client',
  'platform',
  'role',
  // Right under Roles on a game's page, so the titles read first and the work that
  // backs them up follows straight after.
  ...responsibilities,
  'genre',
  'technology',
  // Last, so it lands as the rightmost icon beside the year, the closest thing to the
  // card's edge, where an offer to play something right now is worth the most.
  'feature',
  'generic',
];


/* ---------------------------------------------------------------------- tags --- */

export type TagId = keyof typeof registry;

export const tags = registry as Record<TagId, Tag>;

// JSON has no types to check it, so a mistake in it stops the build here.
for (const [id, tag] of Object.entries(tags)) {
  if (!(tag.category in categories)) {
    throw new Error(`The tag "${id}" in src/config/tags.json has the category "${tag.category}". Use one of: ${Object.keys(categories).join(', ')}.`);
  }
  if (!tag.label?.trim()) throw new Error(`The tag "${id}" in src/config/tags.json needs a label.`);
}

/* -------------------------------------------------------------------- stores --- */

/**
 * The storefronts a game can link to, top to bottom as they list on a card.
 *
 * Each one borrows its name and icon from a platform tag above, so a store row and the
 * icon beside the year can't drift apart. Rename `steam`'s label there and both follow.
 * The `field` is the front matter key a game puts the link in.
 */
export const stores = [
  { field: 'urlSteam', tag: 'steam' },
  { field: 'urlItchIo', tag: 'itch' },
  { field: 'urlGooglePlay', tag: 'google play' },
] as const satisfies readonly { field: string; tag: TagId }[];

export type StoreField = (typeof stores)[number]['field'];

/* ------------------------------------------------------------------- helpers --- */

export const isTag = (name: string): name is TagId => name in tags;

/** Every registered name, for the error message when one doesn't match. */
export const knownTags = Object.keys(tags).sort();

/** What a tag reads as on the page. */
export const labelOf = (name: TagId) => tags[name].label;

export interface ResolvedTag {
  id: TagId;
  label: string;
  category: CategoryId;
  icon?: string;
  /** True when `icon` names a file rather than a Font Awesome glyph. */
  iconIsFile: boolean;
  soleLabel?: string;
}

export const resolve = (name: TagId): ResolvedTag => {
  const tag = tags[name];
  return {
    id: name,
    label: labelOf(name),
    category: tag.category,
    icon: tag.icon,
    iconIsFile: Boolean(tag.icon?.includes('.')),
    soleLabel: tag.soleLabel,
  };
};

/**
 * Category order first, then alphabetical by display label inside each. Unknown names
 * are dropped rather than thrown on, because the build has already refused them by the
 * time anything renders. This only runs on data that passed the schema.
 */
export const sortTags = (names: readonly string[]): ResolvedTag[] =>
  names
    .filter(isTag)
    .map(resolve)
    .sort((a, b) => {
      const byCategory =
        categoryOrder.indexOf(a.category) - categoryOrder.indexOf(b.category);
      return byCategory !== 0 ? byCategory : a.label.localeCompare(b.label);
    });

/** The tags of one category, in display order. */
export const tagsIn = (names: readonly string[], category: CategoryId) =>
  sortTags(names).filter((tag) => tag.category === category);

/**
 * The two disciplines whose word would otherwise repeat down the whole line: eight
 * chips each ending in "Design", three ending in "Programming". Their icon says which
 * one it is instead. The other three read fine as they are, since "Art Direction" and
 * "Trailer Production" aren't the same word twice.
 */
export const dropsGroupWord: CategoryId[] = ['design', 'programming'];

/**
 * A chip's label with its discipline's own word taken off: "Level Design" under Design
 * reads "Level". Only a first or last word goes, because one in the middle is part of a
 * different job: "Game Design Direction" minus "Design" would read "Game Direction".
 */
const withoutGroupWord = (label: string, group: string) => {
  const words = label.split(' ');
  if (words.length > 1 && words.at(-1) === group) return words.slice(0, -1).join(' ');
  if (words.length > 1 && words[0] === group) return words.slice(1).join(' ');
  return label;
};

/**
 * What I did on a game, as the card shows it: every discipline's tags on one wrapping
 * line, in discipline order. Each chip carries its discipline's icon and color, so
 * design and programming can drop the word itself. A game's own page still lists the
 * same tags in full, split by category.
 */
export const responsibilityChipsIn = (names: readonly string[]) =>
  responsibilities.flatMap((category) => {
    // Typed as Category, since only the disciplines define chipIcon and the literal
    // types of the others don't mention it.
    const { label, chipIcon }: Category = categories[category];
    return tagsIn(names, category).map((tag) => ({
      ...tag,
      label: dropsGroupWord.includes(category) ? withoutGroupWord(tag.label, label) : tag.label,
      chipIcon,
    }));
  });

/**
 * A game's role titles as they read on the page. The ones it held alone come first,
 * marked "Sole", since they're the strongest claim on the line. The schema checks that
 * every entry in `sole` is one of the game's own role tags, so nothing here has to
 * guard against a stray name.
 */
export const creditsFor = (names: readonly string[], sole: readonly string[] = []) =>
  tagsIn(names, 'role')
    .map((tag) => ({ tag, held: sole.includes(tag.id) }))
    .sort((a, b) => Number(b.held) - Number(a.held))
    .map(({ tag, held }) => (held ? `Sole ${tag.soleLabel ?? tag.label}` : tag.label));

const roleList = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' });

/**
 * What I did on a game as one phrase, "Level designer and game developer". Every game
 * states its own `roles`. A new one that hasn't yet falls back to listing its role tags,
 * which are stored lowercase precisely so they read correctly mid-sentence. The hero
 * credit and the page title both read this, so they can't word it differently.
 */
export const rolesOf = (data: { roles?: string; tags: readonly string[] }) =>
  data.roles ?? roleList.format(tagsIn(data.tags, 'role').map((tag) => tag.id));

/** Tags that should show an icon on the given side of a card's date. */
export const iconsOn = (names: readonly string[], side: Exclude<IconSide, 'none'>) =>
  sortTags(names).filter((tag) => tag.icon && categories[tag.category].icons === side);

/**
 * "2024 – 2025", or just the one that's filled, or nothing at all. Accepts a year or
 * anything Date can parse, so `2024` and `2024-03-01` both render as 2024.
 */
export const yearRange = (start?: string | number, end?: string | number) => {
  const year = (value?: string | number) => {
    if (value === undefined || value === '') return undefined;
    const asNumber = Number(value);
    if (Number.isInteger(asNumber) && asNumber > 1000) return String(asNumber);
    const parsed = new Date(value);
    return Number.isNaN(parsed.valueOf()) ? String(value) : String(parsed.getFullYear());
  };

  const from = year(start);
  const to = year(end);

  if (from && to) return from === to ? from : `${from} – ${to}`;
  return from ?? to ?? undefined;
};
