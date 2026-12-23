import { ConsoleInstrumentation } from '@opentelemetry/browser-instrumentation/experimental/console';
import { ElementTimingInstrumentation } from '@opentelemetry/browser-instrumentation/experimental/element-timing';
import { ErrorsInstrumentation } from '@opentelemetry/browser-instrumentation/experimental/errors';
import { LongAnimationFrameInstrumentation } from '@opentelemetry/browser-instrumentation/experimental/long-animation-frame';
import { NavigationInstrumentation } from '@opentelemetry/browser-instrumentation/experimental/navigation';
import { WebVitalsInstrumentation } from '@opentelemetry/browser-instrumentation/experimental/web-vitals';

import { HoneycombWebSDK } from '../src/honeycomb-otel-sdk';
import { HoneycombOptions } from '../src/types';

const baseOptions: HoneycombOptions = {
  apiKey: 'my-api-key',
  serviceName: 'default-instrumentations-test',
  skipOptionsValidation: true,
};

const registered = (options?: HoneycombOptions) =>
  (
    new HoneycombWebSDK({ ...baseOptions, ...options }) as unknown as {
      _instrumentations: unknown[];
    }
  )._instrumentations;

const configOf = (instrumentation: unknown) =>
  (instrumentation as { _config: Record<string, unknown> })._config;

test('the SDK registers its default instrumentations, in order', () => {
  const types = registered().map((i) => (i as object).constructor);

  expect(types).toEqual([
    WebVitalsInstrumentation,
    ErrorsInstrumentation,
    NavigationInstrumentation,
    LongAnimationFrameInstrumentation,
    ElementTimingInstrumentation,
  ]);
});

describe.each([
  {
    name: 'web vitals',
    option: 'webVitalsInstrumentationConfig',
    type: WebVitalsInstrumentation,
    config: { includeAttribution: true, reportSoftNavs: true },
  },
  {
    name: 'navigation',
    option: 'navigationInstrumentationConfig',
    type: NavigationInstrumentation,
    config: { useNavigationApiIfAvailable: false },
  },
  {
    name: 'long animation frame',
    option: 'longAnimationFrameInstrumentationConfig',
    type: LongAnimationFrameInstrumentation,
    config: { sanitizeUrl: (url: string) => url.split('?')[0] },
  },
] as const)('$name', ({ option, type, config }) => {
  test('receives the upstream options', () => {
    const instrumentation = registered({ [option]: config }).find(
      (i) => i instanceof type,
    );

    expect(configOf(instrumentation)).toMatchObject(config);
  });

  test('`enabled: false` leaves it out', () => {
    const instrumentations = registered({ [option]: { enabled: false } });

    expect(instrumentations.some((i) => i instanceof type)).toBe(false);
    expect(instrumentations).toHaveLength(4);
  });
});

test('element timing: `enabled: false` leaves it out', () => {
  const instrumentations = registered({
    elementTimingInstrumentationConfig: { enabled: false },
  });

  expect(
    instrumentations.some((i) => i instanceof ElementTimingInstrumentation),
  ).toBe(false);
  expect(instrumentations).toHaveLength(4);
});

describe('console', () => {
  test('is off by default, even with options', () => {
    const instrumentations = registered({
      consoleInstrumentationConfig: { logMethods: ['error'] },
    });

    expect(
      instrumentations.some((i) => i instanceof ConsoleInstrumentation),
    ).toBe(false);
  });

  test('`enabled: true` adds it with the upstream options', () => {
    const instrumentation = registered({
      consoleInstrumentationConfig: {
        enabled: true,
        logMethods: ['warn', 'error'],
      },
    }).find((i) => i instanceof ConsoleInstrumentation);

    expect(configOf(instrumentation)).toMatchObject({
      logMethods: ['warn', 'error'],
    });
  });
});
