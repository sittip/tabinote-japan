import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);

function readFileSafe(relPath, required = true) {
  const fullPath = path.join(__dirname, relPath);
  if (!fs.existsSync(fullPath)) {
    if (required) {
      throw new Error(`Missing required file: ${relPath}`);
    }
    console.warn(`[build] Optional module not found yet: ${relPath}`);
    return `/* Module missing: ${relPath} */`;
  }
  return fs.readFileSync(fullPath, 'utf8');
}

function escapeInlineScript(js) {
  return js.replace(/<\/script>/gi, '<\\/script>');
}

function validateJapanData() {
  const data = require('./src/data/japan-data.js');
  const stationMap = new Map(data.STATIONS.map((s) => [s.id, s]));
  const lineMap = data.RAIL_LINES;

  const errors = [];

  for (const place of data.PLACES) {
    if (!stationMap.has(place.nearestStationId)) {
      errors.push(`Place "${place.id}" references missing nearestStationId "${place.nearestStationId}"`);
    }
  }

  const adj = new Map();
  for (const s of data.STATIONS) adj.set(s.id, []);

  for (const edge of data.RAIL_EDGES) {
    if (!stationMap.has(edge.from)) errors.push(`Edge references missing station from="${edge.from}"`);
    if (!stationMap.has(edge.to)) errors.push(`Edge references missing station to="${edge.to}"`);
    if (!lineMap[edge.lineId]) errors.push(`Edge references missing lineId="${edge.lineId}"`);
    if (adj.has(edge.from) && adj.has(edge.to)) {
      adj.get(edge.from).push(edge.to);
      adj.get(edge.to).push(edge.from);
    }
  }

  // BFS connectivity check
  if (data.STATIONS.length > 0) {
    const visited = new Set();
    const queue = [data.STATIONS[0].id];
    visited.add(data.STATIONS[0].id);
    while (queue.length > 0) {
      const curr = queue.shift();
      for (const nxt of adj.get(curr) || []) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }
    const orphans = data.STATIONS.filter((s) => !visited.has(s.id)).map((s) => s.id);
    if (orphans.length > 0) {
      errors.push(`Orphan stations unreachable in RAIL_EDGES: ${orphans.join(', ')}`);
    }
  }

  for (const pr of data.POPULAR_ROUTES) {
    if (!stationMap.has(pr.fromId)) errors.push(`Popular route references missing fromId="${pr.fromId}"`);
    if (!stationMap.has(pr.toId)) errors.push(`Popular route references missing toId="${pr.toId}"`);
  }

  if (errors.length > 0) {
    throw new Error('Data integrity check failed:\n- ' + errors.join('\n- '));
  }

  console.log(
    `[build] Data verified: ${data.PLACES.length} places, ${data.STATIONS.length} stations (100% connected), ${Object.keys(data.RAIL_LINES).length} rail lines, ${data.RAIL_EDGES.length} edges.`
  );
}

const STANDALONE_THEME_CSS = `/* Standalone Browser Fallback Theme Tokens (ONLY in dist/index.html & dist/cf/) */
:root {
  --background: #fafafa;
  --content: #f4f4f5;
  --card: #ffffff;
  --sidebar: #f4f4f5;
  --border: #e4e4e7;
  --card-border: #ececee;
  --foreground: #18181b;
  --muted-foreground: #71717a;
  --placeholder: #a1a1aa;
  --code-foreground: #be123c;
  --primary: #be123c;
  --primary-foreground: #ffffff;
  --secondary: #f4f4f5;
  --secondary-foreground: #27272a;
  --accent: #f4f4f5;
  --link: #0284c7;
  --success: #16a34a;
  --warning: #d97706;
  --error: #dc2626;
  --chart-1: #e11d48;
  --chart-2: #0284c7;
  --chart-3: #7c3aed;
  --chart-4: #d97706;
  --chart-5: #059669;
  --chart-6: #71717a;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", "Hiragino Sans", "Noto Sans Thai", Roboto, sans-serif;
  font-size: 14px;
}

@media (prefers-color-scheme: dark) {
  :root {
    --background: #121214;
    --content: #18181b;
    --card: #1c1c1f;
    --sidebar: #161618;
    --border: #27272a;
    --card-border: #27272a;
    --foreground: #f4f4f5;
    --muted-foreground: #a1a1aa;
    --placeholder: #71717a;
    --code-foreground: #fb7185;
    --primary: #e11d48;
    --primary-foreground: #ffffff;
    --secondary: #27272a;
    --secondary-foreground: #f4f4f5;
    --accent: #27272a;
    --link: #38bdf8;
    --success: #22c55e;
    --warning: #f59e0b;
    --error: #ef4444;
  }
}
`;

function buildHtml({ standalone, stylesCss, scripts }) {
  const title = 'TabiNote Japan — แอพวางแผนและเดินทางเที่ยวญี่ปุ่น';
  const extraStyle = standalone ? `<style>\n${STANDALONE_THEME_CSS}\n</style>\n` : '';
  const bodyClass = 'bg-[var(--background)] text-[var(--foreground)] antialiased m-0 p-0';

  const scriptBlocks = scripts
    .map(({ label, code }) => `  <!-- ${label} -->\n  <script>\n${escapeInlineScript(code)}\n  </script>`)
    .join('\n');

  return `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <script src="https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js"></script>
  ${extraStyle}<style>
${stylesCss}
  </style>
</head>
<body class="${bodyClass}">
  <div id="tabi-app-root"></div>
${scriptBlocks}
</body>
</html>
`;
}

function cfAssetHash(buffer, ext) {
  const base64 = buffer.toString('base64');
  return crypto.createHash('sha256').update(base64 + ext).digest('hex').slice(0, 32);
}

function shortHash(content) {
  return crypto.createHash('sha256').update(content).digest('hex').slice(0, 8);
}

function compileTailwindCss() {
  const tailwindBin = path.join(__dirname, 'node_modules', '.bin', 'tailwindcss');
  const configPath = path.join(__dirname, 'tailwind.config.cjs');
  const inputPath = path.join(__dirname, 'src', 'tailwind-input.css');

  if (!fs.existsSync(tailwindBin) || !fs.existsSync(configPath) || !fs.existsSync(inputPath)) {
    throw new Error(
      'Missing Tailwind build tooling (run `npm install` to install tailwindcss@3.4.17 and esbuild).'
    );
  }

  return execFileSync(
    tailwindBin,
    ['-c', configPath, '-i', inputPath, '--minify'],
    { cwd: __dirname, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }
  );
}

function buildCloudflareAssets({ stylesCss, scripts }) {
  const esbuild = require('esbuild');
  const cfDir = path.join(__dirname, 'dist', 'cf');
  const cfAssetsDir = path.join(cfDir, 'assets');

  fs.rmSync(cfDir, { recursive: true, force: true });
  fs.mkdirSync(cfAssetsDir, { recursive: true });

  // 1. Pre-compile Tailwind CSS v3.4.17 + theme tokens + app custom CSS (minified)
  const tailwindCss = compileTailwindCss();
  const customCssMinified = esbuild.transformSync(
    `${STANDALONE_THEME_CSS}\n${stylesCss}`,
    { loader: 'css', minify: true, charset: 'utf8' }
  ).code;
  const combinedCss = `${tailwindCss}\n${customCssMinified}`;
  const cssFileName = `styles.${shortHash(combinedCss)}.css`;
  fs.writeFileSync(path.join(cfAssetsDir, cssFileName), combinedCss, 'utf8');

  // 2. Minify each JS module cleanly with content hashes for immutable edge caching
  const scriptTags = [];
  const emittedFiles = [
    {
      urlPath: `/assets/${cssFileName}`,
      diskPath: path.join(cfAssetsDir, cssFileName),
      contentType: 'text/css; charset=utf-8',
      ext: 'css',
    },
  ];

  for (const { label, code } of scripts) {
    const baseName = path.basename(label, '.js');
    const minifiedJs = esbuild.transformSync(code, {
      loader: 'js',
      minify: true,
      charset: 'utf8',
      target: ['es2019'],
    }).code;
    const jsFileName = `${baseName}.${shortHash(minifiedJs)}.js`;
    const diskPath = path.join(cfAssetsDir, jsFileName);
    fs.writeFileSync(diskPath, minifiedJs, 'utf8');
    scriptTags.push(`  <script src="/assets/${jsFileName}"></script>`);
    emittedFiles.push({
      urlPath: `/assets/${jsFileName}`,
      diskPath,
      contentType: 'application/javascript; charset=utf-8',
      ext: 'js',
    });
  }

  // 3. Build SEO-optimized dist/cf/index.html (zero external CDN dependencies)
  const title = 'TabiNote Japan — แอพวางแผนและเดินทางเที่ยวญี่ปุ่น';
  const description =
    'TabiNote Japan (ทาบิโน้ต เจแปน) แอพวางแผนและเดินทางเที่ยวญี่ปุ่นภาษาไทย ครบทั้งแผนทริปรายวัน แผนที่และนำทาง ค้นหาเส้นทางรถไฟ JR/Shinkansen/Subway และบันทึกค่าใช้จ่ายเงินเยน-บาท';
  const toriiFaviconSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#be123c"/><path d="M5 10c6-2 16-2 22 0M7 14h18M11 10.5V26M21 10.5V26M16 10.5V14" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>';
  const faviconHref = `data:image/svg+xml,${encodeURIComponent(toriiFaviconSvg)}`;
  const bodyClass = 'bg-[var(--background)] text-[var(--foreground)] antialiased m-0 p-0';

  const cfIndexHtml = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>${title}</title>
  <meta name="description" content="${description}" />
  <meta name="theme-color" content="#be123c" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="th_TH" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${description}" />
  <link rel="icon" type="image/svg+xml" href="${faviconHref}" />
  <link rel="stylesheet" href="/assets/${cssFileName}" />
</head>
<body class="${bodyClass}">
  <div id="tabi-app-root"></div>
${scriptTags.join('\n')}
</body>
</html>
`;

  const indexDiskPath = path.join(cfDir, 'index.html');
  fs.writeFileSync(indexDiskPath, cfIndexHtml, 'utf8');
  emittedFiles.unshift({
    urlPath: '/index.html',
    diskPath: indexDiskPath,
    contentType: 'text/html; charset=utf-8',
    ext: 'html',
  });

  // 4. Write Cloudflare Workers Static Assets upload manifest (outside dist/cf/)
  const manifest = {};
  const filesMeta = [];
  let totalBytes = 0;

  for (const item of emittedFiles) {
    const buf = fs.readFileSync(item.diskPath);
    const hash = cfAssetHash(buf, item.ext);
    totalBytes += buf.length;
    manifest[item.urlPath] = { hash, size: buf.length };
    filesMeta.push({
      urlPath: item.urlPath,
      relPath: path.relative(__dirname, item.diskPath),
      hash,
      size: buf.length,
      contentType: item.contentType,
    });
  }

  fs.writeFileSync(
    path.join(__dirname, 'dist', 'cf-manifest.json'),
    JSON.stringify({ manifest, files: filesMeta, totalBytes }, null, 2),
    'utf8'
  );

  console.log(
    `[build] Built dist/cf/ (${filesMeta.length} assets, ${(totalBytes / 1024).toFixed(1)} KB total; compiled CSS ${(Buffer.byteLength(combinedCss) / 1024).toFixed(1)} KB)`
  );
}

function main() {
  validateJapanData();

  const stylesCss = readFileSafe('src/styles.css', true);
  const scripts = [
    { label: 'src/data/japan-data.js', code: readFileSafe('src/data/japan-data.js', true) },
    { label: 'src/store.js', code: readFileSafe('src/store.js', true) },
    { label: 'src/modules/itinerary.js', code: readFileSafe('src/modules/itinerary.js', false) },
    { label: 'src/modules/navigation.js', code: readFileSafe('src/modules/navigation.js', false) },
    { label: 'src/modules/trains.js', code: readFileSafe('src/modules/trains.js', false) },
    { label: 'src/modules/expenses.js', code: readFileSafe('src/modules/expenses.js', false) },
    { label: 'src/app.js', code: readFileSafe('src/app.js', true) }
  ];

  const distDir = path.join(__dirname, 'dist');
  fs.mkdirSync(distDir, { recursive: true });

  const artifactHtml = buildHtml({ standalone: false, stylesCss, scripts });
  const standaloneHtml = buildHtml({ standalone: true, stylesCss, scripts });

  // Double-check generative_ui compliance on artifact.html: ensure no :root block exists
  if (/^\s*:root\s*\{/m.test(artifactHtml)) {
    throw new Error('Compliance violation: dist/artifact.html must NOT declare :root color fallbacks!');
  }

  fs.writeFileSync(path.join(distDir, 'artifact.html'), artifactHtml, 'utf8');
  fs.writeFileSync(path.join(distDir, 'index.html'), standaloneHtml, 'utf8');

  console.log(`[build] Built dist/artifact.html (${(artifactHtml.length / 1024).toFixed(1)} KB)`);
  console.log(`[build] Built dist/index.html (${(standaloneHtml.length / 1024).toFixed(1)} KB)`);

  buildCloudflareAssets({ stylesCss, scripts });
}

main();
