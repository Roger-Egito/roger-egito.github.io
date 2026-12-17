// The game page's stylesheet for the admin panel's preview: the same article.css the site
// uses for the write-up, with everything it leans on in front of it (the spacing and type
// tokens, the colors from theme.json, the gamepad bullet, and the reset and base type in
// base.css), then the rest of a game's
// page (headings.css and game-page.css: the title, the media tabs, the facts and the store
// links). The panel wraps the write-up in .long-form and the page in .game-page, and loads
// this one file, so a game looks there as it will on the site.
//
// The site's fonts aren't included. They're downloaded at build time and served with
// hashed names, so the editor falls back to the stacks in tokens.css.
import type { APIRoute } from 'astro';
import tokens from '../styles/tokens.css?raw';
import base from '../styles/base.css?raw';
import article from '../styles/article.css?raw';
import headings from '../styles/headings.css?raw';
import gamePage from '../styles/game-page.css?raw';
import { colorVariables } from '../config/theme';
import { gamepadMarker } from '../lib/gamepad-marker';

export const GET: APIRoute = () =>
  new Response(
    [
      '/* Built from src/styles/tokens.css, src/config/theme.json, and base.css, article.css, headings.css and game-page.css in src/styles. */',
      tokens,
      colorVariables,
      `:root {\n  --gamepadMarker: ${gamepadMarker};\n}`,
      base,
      article,
      headings,
      gamePage,
    ].join('\n\n'),
    { headers: { 'Content-Type': 'text/css; charset=utf-8' } },
  );
