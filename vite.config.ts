import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { pages } from './vite-pages.ts';

export default defineConfig({
  plugins: [react(), pages()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          // Libraries change rarely, so they get files of their own: after an update of the website a
          // returning visitor keeps them and only downloads what changed. Small shared files are put
          // together, so a phone does not have to ask for dozens of them.
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler|zustand)[\\/]/, priority: 4 },
            { name: 'motion', test: /node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/, priority: 3 },
            { name: 'icons', test: /node_modules[\\/]lucide-react[\\/]/, minShareCount: 2, priority: 2 },
            { name: 'app', tags: ['$initial'], priority: 1 },
          ],
        },
      },
    },
  },
  test: {
    // Tests run on the preview's sample data, whatever .env says.
    env: { VITE_API_URL: '' },
    environment: 'node',
  },
} as Parameters<typeof defineConfig>[0]);
