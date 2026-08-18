import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // Tells Vite to resolve this import directly to the source file
      '@deephorizon/shared': path.resolve(__dirname,  '../../packages/shared/src/index.ts'),  //'../../packages/shared/src/constants.ts'),
      '@assets': path.resolve(__dirname, './src/assets'),
    },
  },
});
