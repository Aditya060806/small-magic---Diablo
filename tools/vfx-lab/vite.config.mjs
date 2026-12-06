// The Verdict's VFX lab: its own page, built apart from the game.
//   npx vite build --config tools/vfx-lab/vite.config.mjs        (to dist-vfx/)
//   npx vite --config tools/vfx-lab/vite.config.mjs              (to look at it live)
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const repo = fileURLToPath(new URL('../../', import.meta.url));

export default {
  root: here,
  base: './',
  publicDir: `${repo}public`,
  server: { fs: { allow: [repo] } },
  build: { target: 'es2022', outDir: `${repo}dist-vfx`, emptyOutDir: true, assetsInlineLimit: 0, modulePreload: { polyfill: false }, chunkSizeWarningLimit: 8000, copyPublicDir: true },
};
