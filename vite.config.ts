// biome-ignore-all lint: Preserve the existing file-level exception.
/// <reference types="vitest" />
import { createHash } from 'node:crypto';
import path, { resolve } from 'node:path';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import svgr from 'vite-plugin-svgr';
import { configDefaults } from 'vitest/config';

const testExclude = [...configDefaults.exclude, '**/__tmp-routes-*/**'];

export default defineConfig({
  server: {
    port: process.env.port ? parseInt(process.env.port, 10) : 3000,
  },
  // https://github.com/vitejs/vite/issues/1973#issuecomment-787571499
  // Using the define option over import.meta because the Node part our universal app cannot handle import.meta yet.
  // See also src/mijnamsterdam.d.ts
  define: {
    MA_OTAP_ENV: JSON.stringify(process.env.MA_OTAP_ENV || 'development'),
    MA_APP_MODE: JSON.stringify(process.env.MA_APP_MODE || 'production'),
    MA_APP_VERSION: JSON.stringify(
      process.env.MA_RELEASE_VERSION_TAG || 'notset'
    ),
    MA_BUILD_ID: JSON.stringify(process.env.MA_BUILD_ID || '-1'),
    MA_GIT_SHA: JSON.stringify(process.env.MA_GIT_SHA || '-1'),
  },
  optimizeDeps: {
    esbuildOptions: {
      tsconfig: 'tsconfig.build-fe.json',
    },
  },
  envPrefix: 'REACT_APP_',
  build: {
    outDir: 'build',
    sourcemap: true,
    target: 'es2015',
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        admin: resolve(__dirname, 'admin.html'),
      },
    },
  },

  test: {
    globals: true,
    environment: 'happy-dom', // NOTE: overridden with 'node' when testing bff application
    exclude: testExclude,
    environmentOptions: {
      happyDOM: {
        settings: {
          fetch: {
            disableSameOriginPolicy: true, // Allows cross-origin requests in tests
          },
        },
      },
    },
    setupFiles: './src/testing/setup.ts',
    css: false,
    projects: [
      {
        extends: true,
        test: {
          name: 'frontend',
          deps: {
            optimizer: { client: { enabled: true, include: ['date-fns'] } },
          },
          setupFiles: ['./src/testing/setup-dom.ts'],
          include: ['src/client/**/*.test.ts', 'src/client/**/*.test.tsx'],
          exclude: [...testExclude],
        },
      },
      {
        extends: true,
        test: {
          name: 'unit',
          environment: 'node',
          deps: {
            optimizer: { ssr: { enabled: true, include: ['date-fns'] } },
          },
          include: [
            'src/server/**/*.test.ts',
            'src/universal/**/*.test.ts',
            'src/scripts/**/*.test.ts',
            'src/mocks-server/**/*.test.ts',
          ],
          exclude: [...testExclude, 'src/server/**/*.integration.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          environment: 'node',
          include: ['src/server/**/*.integration.test.ts'],
          exclude: testExclude,
        },
      },
    ],
  },
  plugins: [
    react(),
    // svgr options: https://react-svgr.com/docs/options/
    svgr(),
    {
      name: 'rewrite-middleware',
      configureServer(serve) {
        serve.middlewares.use((req, res, next) => {
          if (req.url?.startsWith('/admin/')) {
            req.url = '/admin';
          }
          next();
        });
      },
    },
  ],
  css: {
    preprocessorOptions: {
      scss: {
        additionalData: '@use "/src/client/styles/_global.scss" as *;',
        silenceDeprecations: ['import', 'legacy-js-api'],
      },
    },
    modules: {
      scopeBehaviour: 'local',
      // Generate correct CSS name that matches the Create React App one. Some Styles depend on these generated class names.
      generateScopedName: function (name, filename) {
        let file = path.basename(filename);
        file = file.split('.')[0];
        const hashFunc = createHash('md5');
        hashFunc.update(filename);
        const hash = btoa(hashFunc.digest('hex')).substring(0, 5);
        return file + '_' + name + '__' + hash;
      },
    },
  },
});
