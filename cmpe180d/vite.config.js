import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';

export default defineConfig({
  base: '/cmpe180d/',
  plugins: [react()],
  build: {
    outDir: '../dist/cmpe180d',
    emptyOutDir: true,
  },
});
