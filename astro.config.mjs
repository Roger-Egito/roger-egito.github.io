// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import mdx from '@astrojs/mdx';

export default defineConfig({
  // `site` is what makes the sitemap and the canonical/og URLs absolute.
  site: 'https://roger-egito.github.io',

  integrations: [sitemap(), mdx()],

  // Fetches a game page when someone hovers its card, so opening it in a new tab (or
  // browsing without JavaScript) is instant. Only fires on intent, so it isn't
  // downloading all nine pages up front.
  prefetch: { defaultStrategy: 'hover' },
  // Writes /games/hotel-77/index.html so the URL can be /games/hotel-77/.
  // GitHub Pages can't rewrite URLs, so the folders have to be real.
  build: { format: 'directory' },

  // The font files are in the repo, so a build never depends on Google being up, and
  // they're served from our own domain, so there's no request to Google on page load
  // and no flash of unstyled text. They're Google Fonts' Latin files, unchanged.
  fonts: [
    {
      provider: fontProviders.local(),
      name: 'Montserrat',
      cssVariable: '--font-heading',
      options: {
        variants: [
          { weight: 700, style: 'normal', src: ['./src/assets/fonts/Montserrat-Bold.woff2'] },
          { weight: 700, style: 'italic', src: ['./src/assets/fonts/Montserrat-BoldItalic.woff2'] },
        ],
      },
    },
    {
      provider: fontProviders.local(),
      name: 'Lato',
      cssVariable: '--font-body',
      options: {
        variants: [
          { weight: 400, style: 'normal', src: ['./src/assets/fonts/Lato-Regular.woff2'] },
          { weight: 400, style: 'italic', src: ['./src/assets/fonts/Lato-Italic.woff2'] },
          { weight: 700, style: 'normal', src: ['./src/assets/fonts/Lato-Bold.woff2'] },
          { weight: 700, style: 'italic', src: ['./src/assets/fonts/Lato-BoldItalic.woff2'] },
        ],
      },
    },
  ],

  vite: {
    build: {
      rollupOptions: {
        output: {
          // Otherwise the CSS bundle gets named after whatever component happened to
          // import it first (Footer.<hash>.css), which is just confusing. Images keep
          // their own names so they stay recognizable in devtools.
          assetFileNames: (asset) =>
            (asset.names?.[0] ?? '').endsWith('.css')
              ? 'assets/styles.[hash][extname]'
              : 'assets/[name].[hash][extname]',
        },
      },
    },
  },
});
