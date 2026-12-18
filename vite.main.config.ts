import { defineConfig } from 'vite';
import path from 'node:path';
import { builtinModules } from 'node:module';

export default defineConfig({
  // Only the renderer owns public static assets.
  publicDir: false,
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/main'),
    emptyOutDir: true,
    target: 'node22',
    ssr: true,
    lib: {
      entry: path.resolve(import.meta.dirname, 'src/main/index.ts'),
      formats: ['es'],
      fileName: () => 'index.js',
    },
    rollupOptions: {
      external: [
        'electron',
        ...builtinModules,
        ...builtinModules.map((m) => `node:${m}`),
      ],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
    },
  },
});
