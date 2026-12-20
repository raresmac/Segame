import { defineConfig } from '@rsbuild/core';
import { pluginReact } from '@rsbuild/plugin-react';

export default defineConfig({
  plugins: [pluginReact()],
  source: {
    entry: {
      index: './src/renderer/src/main.tsx',
    },
  },
  html: {
    template: './src/renderer/src/index.html',
  },
  server: {
    port: 3000,
    open: false,
  },
  output: {
    distPath: {
      root: '../../dist/renderer',
    },
    cleanDistPath: true,
  },
  tools: {
    rspack: {
      module: {
        parser: {
          javascript: {
            // @tanstack/react-router dynamically accesses React["use"] (React 19 API)
            exportsPresence: false,
          },
        },
      },
    },
  },
});
