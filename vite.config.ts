import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          motion: ['framer-motion'],
          gsap: ['gsap'],
          three: ['three'],
          supabase: ['@supabase/supabase-js'],
        },
      },
    },
  },
  preview: {
    allowedHosts: ['myday-zrrp.onrender.com'],
  },
});
