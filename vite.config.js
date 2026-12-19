import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

function collectRelativeAssets(dirPath, rootDir, out = []) {
  if (!fs.existsSync(dirPath)) return out;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      collectRelativeAssets(fullPath, rootDir, out);
    } else if (entry.isFile()) {
      const rel = path.relative(rootDir, fullPath).replace(/\\/g, '/');
      if (/\.(js|css|svg|png|webp|woff2?|json)$/i.test(rel)) {
        out.push(rel);
      }
    }
  }
  return out;
}

function tribeOtaManifestPlugin() {
  return {
    name: 'tribe-ota-manifest',
    apply: 'build',
    writeBundle(outputOptions) {
      const outDir = outputOptions?.dir
        ? path.resolve(outputOptions.dir)
        : path.resolve(process.cwd(), 'dist');
      const assetsDir = path.join(outDir, 'assets');
      const assets = collectRelativeAssets(assetsDir, outDir).sort();
      let entryScript = assets.find((a) => /^assets\/index-[A-Za-z0-9_-]+\.js$/.test(a)) || '';
      let entryCss = assets.find((a) => /^assets\/index-[A-Za-z0-9_-]+\.css$/.test(a)) || '';
      const indexHtmlPath = path.join(outDir, 'index.html');
      let html = '';
      if (fs.existsSync(indexHtmlPath)) {
        html = fs.readFileSync(indexHtmlPath, 'utf8');
        const jsMatch = html.match(/(assets\/index-[A-Za-z0-9_-]+\.js)/);
        const cssMatch = html.match(/(assets\/index-[A-Za-z0-9_-]+\.css)/);
        if (jsMatch?.[1]) entryScript = jsMatch[1];
        if (cssMatch?.[1]) entryCss = cssMatch[1];
      }
      const buildId = crypto
        .createHash('sha1')
        .update([entryScript, entryCss, ...assets].join('\n'))
        .digest('hex')
        .slice(0, 12);

      let webVersion = '1.6.0';
      const appVersionPath = path.join(outDir, 'app-version.json');
      if (fs.existsSync(appVersionPath)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(appVersionPath, 'utf8'));
          if (parsed?.webVersion || parsed?.versionName) {
            webVersion = String(parsed.webVersion || parsed.versionName);
          }
        } catch {
          // Keep default webVersion
        }
      }

      if (html) {
        const metaTag = `<meta name="tribe-build-id" content="${buildId}" />`;
        const updatedHtml = html.includes('name="tribe-build-id"')
          ? html.replace(/<meta\s+name="tribe-build-id"\s+content="[^"]*"\s*\/?>/i, metaTag)
          : html.replace('</head>', `    ${metaTag}\n  </head>`);
        fs.writeFileSync(indexHtmlPath, updatedHtml, 'utf8');
      }

      const manifest = {
        buildId,
        webVersion,
        builtAt: new Date().toISOString(),
        entryScript,
        entryCss,
        assets,
        assetCount: assets.length
      };
      fs.writeFileSync(
        path.join(outDir, 'ota-manifest.json'),
        JSON.stringify(manifest, null, 2),
        'utf8'
      );
    }
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tribeOtaManifestPlugin()],
  build: {
    chunkSizeWarningLimit: 550,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-motion': ['framer-motion'],
          'vendor-icons': ['lucide-react']
        }
      }
    }
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5050',
        changeOrigin: true
      }
    }
  }
});
