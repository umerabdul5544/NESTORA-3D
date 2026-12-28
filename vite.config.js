import { defineConfig, loadEnv } from 'vite';
import { seo } from './seo.js';
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [seo(loadEnv(mode, import.meta.dirname, 'VITE_'))],
  build: { target: 'es2022', chunkSizeWarningLimit: 600, rollupOptions: { input: { main: 'index.html', notFound: '404.html' }, output: { manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined) } } },
}));
