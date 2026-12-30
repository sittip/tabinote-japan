import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function tabinoteBuildAssetsPlugin() {
  return {
    name: 'tabinote-build-assets',
    config() {
      if (process.env.TABINOTE_ASSETS_BUILT === '1') return;
      process.env.TABINOTE_ASSETS_BUILT = '1';
      execFileSync(process.execPath, [path.join(__dirname, 'build.mjs')], {
        cwd: __dirname,
        stdio: 'inherit',
      });
    },
  };
}

export default defineConfig({
  publicDir: 'dist/cf',
  build: {
    outDir: 'dist/vite-client',
    emptyOutDir: true,
  },
  plugins: [tabinoteBuildAssetsPlugin(), cloudflare()],
});
