/**
 * The site's addresses. Apart from site.ts because the visit counter's script (tracker.ts)
 * needs them, and importing site.ts from it would send every visitor the tag list and the
 * rest of the site's settings.
 */
export const siteUrl = 'https://roger-egito.github.io';

/**
 * Visit counter: the site's own collector, a Cloudflare Worker in collector/. No cookies
 * and nothing personal stored, so there's no consent banner to put up. This is the
 * Worker's address, with no slash at the end. Empty sends nothing. The numbers are read
 * on the admin panel's Analytics page.
 */
export const collector = 'https://portfolio-data.roger-egito.workers.dev';
