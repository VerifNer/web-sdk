import { defineConfig } from 'vite';

// One file, no dependencies, two flavours: an ES module for bundlers and an
// IIFE that puts `VerifNer` on window for a plain <script> tag.
export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    sourcemap: true,
    target: 'es2019',
    lib: { entry: 'src/index.ts', name: 'VerifNer', formats: ['es', 'iife'], fileName: (f) => (f === 'es' ? 'verifner.js' : 'verifner.iife.js') },
  },
});
