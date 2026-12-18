import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { existsSync, lstatSync, readdirSync } from 'node:fs';

const publicDir = path.resolve(import.meta.dirname, 'public');
const maxPublicAssetBytes = 5 * 1024 * 1024;
const allowedAssetExtensions = new Set(['.svg', '.png', '.jpg', '.jpeg', '.webp', '.ico', '.woff', '.woff2']);

function verifyPublicAssets(directory: string): void {
  if (!existsSync(directory)) {
    throw new Error(`Public asset directory missing: ${directory}`);
  }

  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) {
      throw new Error(`Unexpected hidden file or directory in public assets: ${path.relative(publicDir, path.join(directory, entry.name))}`);
    }

    const file = path.join(directory, entry.name);
    const stat = lstatSync(file);

    if (stat.isSymbolicLink()) {
      throw new Error(`Symbolic link forbidden in public assets: ${path.relative(publicDir, file)}`);
    }

    if (stat.isDirectory()) {
      verifyPublicAssets(file);
    } else if (
      !stat.isFile() ||
      !allowedAssetExtensions.has(path.extname(entry.name).toLowerCase()) ||
      stat.size > maxPublicAssetBytes
    ) {
      throw new Error(
        `Unexpected public asset: ${path.relative(publicDir, file)}. Only regular image/font files up to 5 MiB are permitted.`
      );
    }
  }
}

export default defineConfig({
  root: path.resolve(import.meta.dirname, 'src/renderer'),
  base: './',
  publicDir,
  plugins: [
    {
      name: 'knot-public-asset-guard',
      apply: 'build',
      buildStart() {
        verifyPublicAssets(publicDir);
      },
    },
    {
      name: 'knot-prod-csp-hardener',
      apply: 'build',
      transformIndexHtml(html) {
        // Production bundles load from local file:// and never require localhost HMR connections.
        return html.replace(
          /connect-src\s+[^;"]+/i,
          "connect-src 'self'"
        );
      },
    },
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
    },
  },
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/renderer'),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/react-dom/') || id.includes('/node_modules/react/')) {
            return 'vendor-react';
          }
          if (id.includes('/node_modules/react-markdown/') || id.includes('/node_modules/remark-gfm/') || id.includes('/node_modules/unified/') || id.includes('/node_modules/mdast') || id.includes('/node_modules/micromark')) {
            return 'vendor-markdown';
          }
          if (id.includes('/node_modules/lucide-react/')) {
            return 'vendor-icons';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
});
