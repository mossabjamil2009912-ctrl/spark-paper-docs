// Standalone static build: no Lovable configuration or hosting required.
import { defineConfig, type Plugin } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { VitePWA } from "vite-plugin-pwa";

const PAGES = process.env["GITHUB_PAGES"] === "true";
const BASE = process.env["PAGES_BASE"] || "/";
const generateOfflineWorker = (): Plugin => {
  let api: { generateSW?: () => Promise<void> } | undefined;
  return {
    name: "actes:portable-offline",
    apply: "build",
    applyToEnvironment: (env) => env.name === "client",
    configResolved(config) {
      api = config.plugins.find((p) => p.name === "vite-plugin-pwa")?.api as typeof api;
    },
    closeBundle: {
      sequential: true,
      order: "post",
      async handler() { await api?.generateSW?.(); },
    },
  };
};

export default defineConfig({
  base: BASE,
  define: { "import.meta.env.VITE_STATIC_PAGES": JSON.stringify(PAGES ? "true" : "false") },
  resolve: { dedupe: ["react", "react-dom", "@tanstack/react-router"] },
  plugins: [
    tsConfigPaths(),
    tanstackStart({
      server: { entry: "server" },
      router: { basepath: BASE.replace(/\/$/, "") || "/" },
      ...(PAGES ? {
        pages: [{ path: "/" }],
        prerender: { enabled: true, crawlLinks: true, failOnError: true },
      } : {}),
    }),
    react(),
    tailwindcss(),
    generateOfflineWorker(),
    VitePWA({
      strategies: "generateSW",
      injectRegister: null,
      manifest: false,
      devOptions: { enabled: false },
      workbox: {
        globDirectory: "dist/client",
        swDest: "dist/client/sw.js",
        globPatterns: ["**/*.{html,js,css,woff,woff2,png,ico,svg,ttf,mjs,wasm,json}"],
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        navigateFallback: null,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        runtimeCaching: [{
          urlPattern: ({ request, url }) => request.mode === "navigate" && url.origin === self.location.origin,
          handler: "NetworkFirst",
          options: { cacheName: "pages", networkTimeoutSeconds: 4, expiration: { maxEntries: 30 } },
        }],
      },
    }),
  ],
});