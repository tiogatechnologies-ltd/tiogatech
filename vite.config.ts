import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

const buildVersion = process.env.VITE_APP_VERSION || process.env.LOVABLE_DEPLOYMENT_ID || `${Date.now()}`;

const appendBuildVersionToHtmlAssets = () => ({
  name: "tioga-versioned-html-assets",
  generateBundle(_: unknown, bundle: Record<string, any>) {
    for (const asset of Object.values(bundle)) {
      if (asset.type !== "asset" || asset.fileName !== "index.html" || typeof asset.source !== "string") continue;
      asset.source = asset.source
        .replace(/(<script\b[^>]*\bsrc=")([^"?#]+\.(?:js))("[^>]*>)/g, `$1$2?v=${buildVersion}$3`)
        .replace(/(<link\b[^>]*\bhref=")([^"?#]+\.(?:css))("[^>]*>)/g, `$1$2?v=${buildVersion}$3`)
        .replace(/<head>/, `<head>\n    <meta name="tioga-build-id" content="${buildVersion}" />`);
    }
  },
});

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    // Tioga's own dev port. 8080 is used by another local project (siliconedgec),
    // which made this site silently start on a random port. strictPort makes it
    // stop with a clear error instead of moving if 8090 is ever busy.
    port: 8090,
    strictPort: true,
    hmr: {
      overlay: false,
    },
  },
  define: {
    __APP_VERSION__: JSON.stringify(buildVersion),
  },
  plugins: [react(), mode === "development" && componentTagger(), appendBuildVersionToHtmlAssets()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    target: "es2020",
    cssCodeSplit: true,
    sourcemap: false,
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("minisimProducts.json")) return "minisim-catalog";
          if (id.includes("node_modules/lucide-react")) return "lucide-vendor";
          if (id.includes("node_modules/jspdf") || id.includes("node_modules/jspdf-autotable")) return "pdf-vendor";
          if (id.includes("node_modules/react/") || id.includes("node_modules/react-dom/") || id.includes("node_modules/react-router-dom/")) return "react-vendor";
          if (id.includes("node_modules/@radix-ui/")) return "ui-vendor";
          if (id.includes("node_modules/framer-motion/")) return "motion-vendor";
          if (id.includes("node_modules/@supabase/")) return "supabase-vendor";
          if (id.includes("node_modules/@tanstack/react-query/")) return "query-vendor";
        },
      },
    },
  },
}));
