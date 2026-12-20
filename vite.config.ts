import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { buildSiteUrl, renderShareTags } from "./src/lib/share-meta";
import { PINNED_BACKEND, SITE_SETTINGS } from "./src/lib/site-settings";

// Fills the share tags in index.html with this copy's own address, or leaves them out.
function shareTags(mode: string): Plugin {
  return {
    name: "site-share-tags",
    transformIndexHtml(html) {
      const env = loadEnv(mode, process.cwd(), "VITE_");
      return renderShareTags(html, buildSiteUrl({
        configuredUrl: SITE_SETTINGS.publicUrl,
        envUrl: env.VITE_PUBLIC_APP_URL,
        envBackendId: env.VITE_SUPABASE_PROJECT_ID,
        pinnedBackend: PINNED_BACKEND,
      }));
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [react(), shareTags(mode), mode === "development" && componentTagger()].filter(Boolean),
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/node_modules/@supabase/")) return "supabase";
          if (/\/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom)\//.test(id)) return "react";
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
