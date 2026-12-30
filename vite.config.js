import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/habit-flow/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'HabitFlow — Local Tracker',
        short_name: 'HabitFlow',
        theme_color: '#09090b',
        background_color: '#09090b',
        display: 'standalone',
        icons: []
      }
    })
  ],
  server: {
    host: true // Lets you open it on your phone over Wi-Fi
  }
})