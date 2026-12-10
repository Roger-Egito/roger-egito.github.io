// Site text and links. Colors are in theme.json, and type in src/styles/tokens.css.
//
// The text an editor might change (name, slogan, bio, email, social links and the rest)
// lives in site.json, so the admin panel can edit it as data. What stays here is what
// only code changes: the site's address, the analytics collector and the CV link.
import type { IconName } from '../components/Icon.astro';
import { labelOf, rolesOf, type TagId } from './tags';
import { cvs } from './cvs';
import info from './site.json';

export interface Link {
  icon: IconName;
  /** Read out by screen readers, since the icon on its own says nothing. */
  label: string;
  /** Shorter wording for the hover label, where space is tight. Defaults to label. */
  tip?: string;
  url: string;
  /** Sent to the collector as a click event of this name, for links worth counting. */
  event?: string;
  /** The CV. Its url is only the default: a role page swaps in its own CV (cvs.ts). */
  cv?: true;
}

/**
 * Where each field of site.json shows up, for the admin panel's form (served through
 * /editor-schema.json) and for anyone editing the file by hand.
 */
export const siteFields: Record<keyof typeof info, { label: string; help: string }> = {
  title: { label: 'Site name', help: 'The start of every browser tab and search result title, as in "Roger Egito - Hotel 77".' },
  author: { label: 'Author', help: 'The name credited as the author of the site and its feed.' },
  skills: { label: 'Job title', help: 'The line under my name in the hero, the homepage title, and my job title for search engines.' },
  slogan: { label: 'Slogan', help: "The line under my name in the banner when the hero reel isn't showing a game's credit." },
  description: { label: 'Site description', help: "The homepage's search result line and the feed's subtitle. About the site." },
  bio: { label: 'Bio', help: "About me rather than the site: the About page's search result line, and the description search engines read. Only claim what the case studies show." },
  specialties: { label: 'Specialties', help: "What I know, for search engines. Picked by hand rather than gathered from every game's tags, which would hand them a list of seventy terms." },
  location: { label: 'Location', help: "Shown as \"RJ, Brazil\" in the banner, and read by search engines. No city on purpose: the page doesn't show one, so the data doesn't either." },
  timezone: { label: 'Time zone', help: 'Shown in the banner after the location, as an offset like UTC-03:00.' },
  email: { label: 'Email', help: 'The contact address on the page.' },
  footerNote: { label: 'Footer note', help: 'The line in the footer.' },
  social: { label: 'Social links', help: 'The icons linking to my profiles. Each icon is a Font Awesome free icon name, like itch-io, linkedin or github.' },
};

export const site = {
  ...info,
  url: 'https://roger-egito.github.io',
  /** Languages I work in, as BCP 47 tags, for StructuredData's knowsLanguage. */
  languages: ['pt-BR', 'en'],

  /**
   * Visit counter: the site's own collector, a Cloudflare Worker in collector/. No
   * cookies and nothing personal stored, so there's no consent banner to put up.
   *
   * collector: the Worker's address, with no slash at the end. Empty sends nothing.
   * The numbers are read on the /umami page, with the collector's read key.
   */
  analytics: {
    collector: 'https://portfolio-data.roger-egito.workers.dev',
  },

  social: info.social satisfies Link[],

  links: [
    {
      icon: 'file-lines',
      label: 'Curriculum vitae',
      tip: 'CV',
      // The general CV, which every page without a role gets. The list of CVs, and why
      // they're served from this domain, is in cvs.ts.
      url: cvs.general,
      event: 'cv-open',
      cv: true,
    },
  ] satisfies Link[],
};

/**
 * Browser tab / search result title. "Roger Egito - Portfolio" on the homepage,
 * "Roger Egito - Hotel 77" on a game. Kept here so every page builds it the same way.
 */
export const pageTitle = (section: string) => `${site.title} - ${section}`;

/**
 * Strips the inline HTML some titles carry. A <br> in a title only ever splits a title
 * from its subtitle, as in "Prison Break<br>Escape Big Sister", so it reads as a colon
 * once the line break is gone: "Prison Break: Escape Big Sister", not two titles run
 * together.
 */
export const plainText = (value: string) =>
  value
    .replace(/\s*<br\s*\/?>\s*/gi, ': ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * What a game's cover shows, for its alt text: the game's own alt when its data gives
 * one, otherwise "<title> key art". The grid card and the game page show the same
 * cover, so both read it from here and can't describe it differently.
 */
export const coverAlt = (data: { title: string; alt?: string }) => data.alt ?? `${plainText(data.title)} key art`;

/**
 * What search engines need about a client that its tag doesn't say: the full name where
 * the label is a short form, since an organization is matched by its name, and a more
 * specific schema.org type where one fits.
 */
const organizations: Partial<Record<TagId, { name: string; type: string }>> = {
  uff: { name: 'Universidade Federal Fluminense', type: 'CollegeOrUniversity' },
};

/**
 * A client tag as a schema.org Organization. The @id is what ties the employer on my
 * Person to the studio on each of its games, so every page describes it the same way.
 */
export const organizationOf = (tag: TagId) => {
  const label = labelOf(tag);
  const { name = label, type = 'Organization' } = organizations[tag] ?? {};
  return {
    '@type': type,
    '@id': `${site.url}/#org-${tag}`,
    name,
    ...(name !== label && { alternateName: label }),
  };
};

/** The front matter fields a game's title and summary are built from. */
interface GameText {
  title: string;
  roles?: string;
  tags: readonly string[];
  blurb?: string;
  summary?: string;
}

/**
 * A game's browser tab / search result title, "Red Death Party - English localization
 * and QA | Roger Egito". The game comes first because that's the part a results page
 * truncates least, and the role is there so the result says what I did before anyone
 * clicks. Used by the game's page and by its dialog on the homepage, so the tab reads
 * the same either way.
 */
export const gameTitle = (game: GameText) =>
  `${plainText(game.title)} - ${rolesOf(game)} | ${site.title}`;

/**
 * A game's meta description. Its own `summary` when it has one, which the schema caps
 * at a length a results page shows in full. Otherwise one built from fields every game
 * already has, short enough not to need cutting.
 */
export const gameSummary = (game: GameText) => {
  if (game.summary) return game.summary;
  const roles = rolesOf(game);
  const lead = `${roles.charAt(0).toUpperCase()}${roles.slice(1)} on ${plainText(game.title)}.`;
  return game.blurb ? `${lead} ${game.blurb}` : lead;
};
