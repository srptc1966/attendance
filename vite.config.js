import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,          // or host: '0.0.0.0'
    port: 3001,
    watch: {
      ignored: ['**/data/**']
    }
  },
})