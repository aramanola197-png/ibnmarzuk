import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tsconfigPaths from "vite-tsconfig-paths"
import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import tailwindcss from "@tailwindcss/vite"
import { nitro } from "nitro/vite"

// Only enable the Nitro adapter when building for Vercel. The default
// Lovable build pipeline expects the standard tanstackStart output in `dist/`,
// and adding nitro globally redirects output to `.output/`, failing dist-check.
const isVercel = !!process.env.VERCEL

export default defineConfig({
  plugins: [
    tailwindcss(),
    tsconfigPaths(),
    tanstackStart(),
    ...(isVercel ? [nitro()] : []),
    react(),
  ],
  server: {
    port: 3000,
  },
})
