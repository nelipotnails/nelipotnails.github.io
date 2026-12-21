import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Each build gets its own id. It is baked into the app and written to version.json,
// so a running copy of the website can tell when a newer version has been published.
const BUILD_ID = process.env.GITHUB_RUN_NUMBER ? 'r' + process.env.GITHUB_RUN_NUMBER : 'b' + Date.now();

const versionFile = () => ({
  name: 'version-file',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD_ID }) }); },
});

// base './' lets the same build run on GitHub Pages, any web host and inside the Android app.
export default defineConfig({
  base: './',
  plugins: [react(), versionFile()],
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
  server: { host: true },
});
