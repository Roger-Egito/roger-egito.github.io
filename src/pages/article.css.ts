// The write-up's stylesheet for the admin panel's editor: the same article.css the site
// uses, with everything it leans on in front of it (the spacing and type tokens, the
// colors from theme.json, and the gamepad bullet). The editor wraps its content in
// .long-form and loads this one file, so a write-up looks there as it will on the site.
//
// The site's fonts aren't included. They're downloaded at build time and served with
// hashed names, so the editor falls back to the stacks in tokens.css.
import type { APIRoute } from 'astro';
import tokens from '../styles/tokens.css?raw';
import article from '../styles/article.css?raw';
import { colorVariables } from '../config/theme';
import { gamepadMarker } from '../lib/gamepad-marker';

export const GET: APIRoute = () =>
  new Response(
    [
      '/* Built from src/styles/tokens.css, src/config/theme.json and src/styles/article.css. */',
      tokens,
      colorVariables,
      `:root {\n  --gamepadMarker: ${gamepadMarker};\n}`,
      article,
    ].join('\n\n'),
    { headers: { 'Content-Type': 'text/css; charset=utf-8' } },
  );
