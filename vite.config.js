import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // sve što počinje sa /geoserver prosledi GeoServer-u na 8080
      "/geoserver": {
        target: "http://localhost:8080",
        changeOrigin: true,
      },
    },
  },
});
