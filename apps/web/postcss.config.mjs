/**
 * Tailwind's PostCSS plugin.
 *
 * The build runs on webpack (`next build --webpack`), which compiles CSS
 * through PostCSS; without this file the stylesheet is emitted as the raw
 * Tailwind source with no utility classes generated.
 */
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
