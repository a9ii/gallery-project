import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig(({ mode }) => ({
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "react-core",
              test: /node_modules\/(react-dom|react|scheduler)\//,
            },
            {
              name: "animation",
              test: /node_modules\/(motion|framer-motion|motion-dom)\//,
            },
          ],
        },
      },
    },
  },
  plugins: [
    react(),
    tailwind(),
    {
      name: "initial-theme",
      transformIndexHtml(html) {
        const env = loadEnv(mode, ".");
        const value = env.VITE_DEFAULT_THEME;
        const bootstrap = JSON.stringify({
          VITE_API_BASE_URL: env.VITE_API_BASE_URL,
          VITE_ENABLE_FEATURED_ALBUM: env.VITE_ENABLE_FEATURED_ALBUM,
        }).replaceAll("<", "\\u003c");
        return html
          .replace("__PUBLIC__", () => bootstrap)
          .replace(
            "__THEME__",
            ["light", "system"].includes(value) ? value : "dark",
          );
      },
    },
  ],
}));
