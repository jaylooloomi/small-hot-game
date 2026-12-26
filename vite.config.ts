import { resolve } from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      input: {
        livingPixels: resolve(__dirname, 'games/living-pixels/index.html'),
        portal: resolve(__dirname, 'index.html'),
        pawtyCrasher: resolve(__dirname, 'games/pawty-crasher/index.html'),
        snackSneak: resolve(__dirname, 'games/snack-sneak/index.html'),
        mrtDash: resolve(__dirname, 'games/mrt-dash/index.html'),
        bubbleRush: resolve(__dirname, 'games/bubble-rush/index.html'),
        catBank: resolve(__dirname, 'games/cat-bank/index.html'),
        ringSort: resolve(__dirname, 'games/ring-sort/index.html'),
        marbleLoop: resolve(__dirname, 'games/marble-loop/index.html'),
      },
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/')) return 'three';
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: false,
  },
});
