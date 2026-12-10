/**
 * Limits on what a game's front matter can hold. The content schema enforces them at
 * build time, and /editor-schema.json hands them to the admin panel, so the panel warns
 * as you type instead of the build failing after a commit.
 */

/**
 * A game's `summary`, the line under its link in search results. About where Google
 * stops showing a description, so a longer one would be cut off mid-word there.
 */
export const summaryMax = 170;
