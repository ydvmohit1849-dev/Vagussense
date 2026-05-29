import { defineConfig } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { TanStackRouterVite } from '@tanstack/router-plugin/vite'
import tsConfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [
    TanStackRouterVite({ enableRouteGeneration: false }),
    tanstackStart({
      prerender: {
        enabled: true,
        crawlLinks: true,
        failOnError: true,
      },
    }),
    react(),
    tailwindcss(),
    tsConfigPaths(),
  ],
  server: {
    host: 'localhost',
    port: 4173,
  },
  build: {
    rollupOptions: {
      onwarn(warning, warn) {
        if (warning.message.includes('Module level directives cause errors when bundled')) return;
        warn(warning);
      }
    }
  }
})
