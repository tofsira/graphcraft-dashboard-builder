import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// https://vite.dev/config/
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
  build: {
    // three heavy libraries in their own files: a change to the app no longer re-downloads them
    rolldownOptions: {
      output: {
        advancedChunks: {
          groups: [
            { name: "charts", test: /node_modules[\\/]recharts/ },
            { name: "react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: "grid", test: /node_modules[\\/](react-grid-layout|react-resizable|react-draggable)[\\/]/ },
          ],
        },
      },
    },
  },
})
