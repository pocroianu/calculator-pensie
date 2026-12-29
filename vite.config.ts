/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

// https://vitejs.dev/config/
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { playwright } from '@vitest/browser-playwright';
const dirname = typeof __dirname !== 'undefined' ? __dirname : path.dirname(fileURLToPath(import.meta.url));

const cspMetaPlugin = {
  name: 'inject-csp-meta',
  apply: 'build' as const,
  transformIndexHtml() {
    return [
      {
        tag: 'meta',
        attrs: {
          'http-equiv': 'Content-Security-Policy',
          content:
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self';",
        },
        injectTo: 'head' as const,
      },
    ];
  },
};

// More info at: https://storybook.js.org/docs/next/writing-tests/integrations/vitest-addon
export default defineConfig({
  plugins: [cspMetaPlugin],
  esbuild: { jsx: 'automatic', jsxImportSource: 'preact' },
  base: '/calculator-pensie/',
  optimizeDeps: {
    exclude: ['lucide-preact']
  },
  build: {
    rollupOptions: {
      output: {
        // Manual chunk splitting for better caching and reduced initial bundle size
        manualChunks: {
          // Vendor chunks - heavy libraries
          'translations': ['ro', 'en', 'fr', 'es', 'de'].map(locale => './src/i18n/locales/' + locale + '.json'),
          'vendor-ui': ['@pocroianu/blood-ui/preact', 'lucide-preact'],
          'vendor-preact': ['preact', 'preact/compat'],
          'vendor-i18n': ['i18next'],
          'vendor-charts': ['chart.js'],
          // Component chunks for lazy-loaded components
          'chunk-vpr-admin': ['./src/components/VPRAdmin.tsx'],
          'chunk-charts': ['./src/components/PensionCharts.tsx'],
          'chunk-guided-tour': ['./src/components/GuidedTour.tsx'],
          'chunk-import-export': ['./src/components/ImportExportPanel.tsx'],
          'chunk-keyboard-shortcuts': ['./src/components/KeyboardShortcutsHelp.tsx']
        }
      }
    },
    // Generate source maps for better debugging
    sourcemap: false,
    // Increase chunk size warning limit for vendor chunks
    chunkSizeWarningLimit: 500
  },
  test: {
    projects: [{
      extends: true,
      plugins: [
      // The plugin will run tests for the stories defined in your Storybook config
      // See options at: https://storybook.js.org/docs/next/writing-tests/integrations/vitest-addon#storybooktest
      storybookTest({
        configDir: path.join(dirname, '.storybook')
      })],
      test: {
        name: 'storybook',
        browser: {
          enabled: true,
          headless: true,
          provider: playwright({}),
          instances: [{
            browser: 'chromium'
          }]
        },
        setupFiles: ['.storybook/vitest.setup.ts']
      }
    }]
  }
});
