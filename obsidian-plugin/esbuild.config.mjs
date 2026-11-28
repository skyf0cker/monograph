import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const prod = process.argv[2] === 'production';
const distDir = path.join(__dirname, 'dist');

function syncDistAssets() {
  fs.mkdirSync(distDir, { recursive: true });
  for (const filename of ['manifest.json', 'styles.css']) {
    const src = path.join(__dirname, filename);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(distDir, filename));
    }
  }
  const builtMain = path.join(distDir, 'main.js');
  if (fs.existsSync(builtMain)) {
    fs.copyFileSync(builtMain, path.join(__dirname, 'main.js'));
  }
}

const syncPlugin = {
  name: 'sync-obsidian-release-assets',
  setup(build) {
    build.onEnd((result) => {
      if (result.errors.length === 0) {
        syncDistAssets();
      }
    });
  },
};

const context = await esbuild.context({
  entryPoints: [path.join(__dirname, 'src/main.ts')],
  bundle: true,
  external: [
    'obsidian',
    'electron',
    '@codemirror/autocomplete',
    '@codemirror/collab',
    '@codemirror/commands',
    '@codemirror/language',
    '@codemirror/lint',
    '@codemirror/search',
    '@codemirror/state',
    '@codemirror/view',
    '@lezer/common',
    '@lezer/highlight',
    '@lezer/lr',
  ],
  format: 'cjs',
  target: 'es2020',
  platform: 'browser',
  logLevel: 'info',
  sourcemap: prod ? false : 'inline',
  treeShaking: true,
  outfile: path.join(distDir, 'main.js'),
  plugins: [syncPlugin],
});

if (prod) {
  await context.rebuild();
  await context.dispose();
} else {
  await context.watch();
}
