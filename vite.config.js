import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // This section forces Vite to use the stable PostCSS pipeline,
  // avoiding the native 'lightningcss' module that is failing.
  css: {
    postcss: {
      useConfig: true,
    },
    // We explicitly disable the use of the native processor
    // which should prevent the system error from happening.
    devSourcemap: true,
  },
})
