import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    /**
     * The OpenTelemetry packages pick their browser or Node build through the
     * `#platform` subpath import. Vitest runs tests in its SSR environment,
     * which applies the `node` condition, so without this the Node builds
     * load and nothing fails loudly: OTLP exporters use node:http and
     * BatchLogRecordProcessor loses the visibilitychange flush.
     */
    {
      name: 'browser-platform',
      enforce: 'pre',
      configEnvironment(_name, c) {
        c.resolve ??= {};
        c.resolve.conditions = ['browser', 'module', 'default'];
        c.resolve.externalConditions = ['browser'];
        c.resolve.noExternal = [/@opentelemetry/];
      },
    },
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    environmentOptions: {
      /* Several suites assert on page attributes derived from location, and
       * previously set this per file with an @jest-environment-options
       * docblock. Vitest takes it once, here. */
      jsdom: {
        url: 'http://something-something.com/some-page?search_params=yes&hello=hi#the-hash',
      },
    },
    setupFiles: ['./setup-vitest.ts'],
    include: ['test/**/*.test.ts'],
    /* The example apps carry their own toolchains and their own test runners. */
    exclude: ['**/node_modules/**', 'examples/**'],
  },
});
