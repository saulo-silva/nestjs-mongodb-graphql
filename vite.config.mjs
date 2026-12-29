import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'client',
  plugins: [svelte()],
  build: { outDir: '../public', emptyOutDir: true },
  // npm run dev:web: recarga instantânea, com a API no Nest (porta 3000).
  server: {
    proxy: {
      '/auth': 'http://127.0.0.1:3000',
      '/graphql': 'http://127.0.0.1:3000',
    },
  },
});
