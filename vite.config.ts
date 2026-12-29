import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: '/uk-road-risk-planner/',
  plugins: [react(), tailwindcss()],
});
