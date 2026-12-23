import { WebVitalsInstrumentation } from '@opentelemetry/browser-instrumentation/experimental/web-vitals';

import { HoneycombWebSDK } from '../src/honeycomb-otel-sdk';
import { HoneycombOptions } from '../src/types';

const baseOptions: HoneycombOptions = {
  apiKey: 'my-api-key',
  serviceName: 'default-instrumentations-test',
  skipOptionsValidation: true,
  globalErrorsInstrumentationConfig: { enabled: false },
};

const registered = (options?: HoneycombOptions) =>
  (
    new HoneycombWebSDK({ ...baseOptions, ...options }) as unknown as {
      _instrumentations: unknown[];
    }
  )._instrumentations;

const configOf = (instrumentation: unknown) =>
  (instrumentation as { _config: Record<string, unknown> })._config;

describe('web vitals', () => {
  test('is registered by default', () => {
    const instrumentations = registered();

    expect(instrumentations).toHaveLength(1);
    expect(instrumentations[0]).toBeInstanceOf(WebVitalsInstrumentation);
  });

  test('receives the upstream options', () => {
    const [webVitals] = registered({
      webVitalsInstrumentationConfig: {
        includeAttribution: true,
        reportSoftNavs: true,
      },
    });

    expect(configOf(webVitals)).toMatchObject({
      includeAttribution: true,
      reportSoftNavs: true,
    });
  });

  test('`enabled: false` leaves it out', () => {
    expect(
      registered({ webVitalsInstrumentationConfig: { enabled: false } }),
    ).toEqual([]);
  });
});
