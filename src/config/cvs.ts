/**
 * My CVs: a general one, and one for each role page (src/config/roles.ts).
 *
 * The contact card's CV button serves the one for the page's role: the Game Designer CV
 * on /designer/, and in the game dialogs opened there. Everywhere else, and for a role
 * whose CV isn't listed yet, it serves the general one.
 *
 * The list is cvs.json, so the admin panel can add and replace CVs as data. To add a
 * version by hand, put the PDF in public/ and add a line to cvs.json under the role's id
 * from roles.ts, like "designer": "/Roger_Egito_CV_Game_Designer.pdf". The build checks
 * that every file listed is in public/ (ContactCard.astro), and that every key is
 * "general" or a role, so a typo stops the build rather than shipping a broken link.
 *
 * The CVs are served from this domain rather than Google Drive: a Drive link looks
 * provisional, can hit a permission wall, and takes the reader off the site. Files in
 * public/ are copied through untouched, so a URL stays put when its PDF is replaced.
 */
import type { RoleId } from './roles';
import list from './cvs.json';

export type CvVersion = 'general' | RoleId;

// The keys are checked at build time in ContactCard.astro, next to the check that each
// file exists, so this module stays plain data for the scripts that import it.
export const cvs: { general: string } & Partial<Record<RoleId, string>> = list;

/** The CV for a page's role, and which version it turned out to be. */
export function cvFor(role?: RoleId): { version: CvVersion; url: string } {
  const own = role && cvs[role];
  return own ? { version: role, url: own } : { version: 'general', url: cvs.general };
}
