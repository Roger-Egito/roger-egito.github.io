/**
 * The bullet in a game's write-up, as a CSS image for --gamepadMarker (article.css).
 *
 * A list marker can't be an inline <svg>, so the gamepad goes in as a shape CSS paints
 * through: the same glyph Icon.astro would draw, straight from the icon package, so it
 * can't drift from the ones on the page. Painted as a mask rather than an image, which
 * is what lets it take the text's own color.
 *
 * GameDetails.astro sets it on the site, and /article.css hands it to the admin panel.
 */
import { faGamepad } from '@fortawesome/free-solid-svg-icons';

const [width, height, , , path] = faGamepad.icon;

export const gamepadMarker = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><path d="${path}"/></svg>`,
)}")`;
