/**
 * Every color on the site, in one place.
 *
 * The colors themselves live in theme.json, with a label and a line on where each one
 * shows up, so the admin panel can list them and edit only the values. To change one by
 * hand, edit its "value" there. Nothing else needs touching, and the color updates
 * everywhere it's used. Any CSS color works: "#151515", "white", "rgb(0 0 0 / 0.5)".
 *
 * Don't rename the keys (`bg`, `txt`, …). Those are how the rest of the site asks for
 * each color, so renaming one stops it being found, and the type check below catches
 * any use of a name that isn't there.
 */
import theme from './theme.json';

export type ColorName = keyof typeof theme.colors;

// Every color sits under one of the groups the admin panel shows. A group name with no
// entry in "groups" would leave that color out of the panel, so it stops the build.
for (const [name, color] of Object.entries(theme.colors)) {
  if (!(color.group in theme.groups)) {
    throw new Error(`theme.json: color "${name}" is in group "${color.group}", which isn't in "groups".`);
  }
}

/** Each color's value by name: `colors.bg` is '#151515'. */
export const colors = Object.fromEntries(
  Object.entries(theme.colors).map(([name, color]) => [name, color.value]),
) as Record<ColorName, string>;

/** `backdropDeep` -> `backdrop-deep`, so CSS gets the dashed names it expects. */
const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/**
 * The colors as CSS custom properties. Head.astro drops this into every page, which is
 * what makes `var(--color-bg)` work in the stylesheets, so theme.json is the only place
 * a color is written down.
 */
export const colorVariables = `:root {\n${Object.entries(colors)
  .map(([name, value]) => `  --color-${kebab(name)}: ${value};`)
  .join('\n')}\n}`;
