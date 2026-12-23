import { logs, trace } from '@opentelemetry/api';
import {
  InMemoryLogRecordExporter,
  SimpleLogRecordProcessor,
} from '@opentelemetry/sdk-logs';
import {
  InMemorySpanExporter,
  SimpleSpanProcessor,
} from '@opentelemetry/sdk-trace';
import { HoneycombWebSDK } from '../src/honeycomb-otel-sdk';

const STORAGE_KEY = 'opentelemetry-session';

describe('sessions', () => {
  let sdk: HoneycombWebSDK | undefined;
  let spans: InMemorySpanExporter;
  let records: InMemoryLogRecordExporter;

  const startSdk = (options = {}) => {
    spans = new InMemorySpanExporter();
    records = new InMemoryLogRecordExporter();
    sdk = new HoneycombWebSDK({
      skipOptionsValidation: true,
      disableDefaultTraceExporter: true,
      disableDefaultLogExporter: true,
      webVitalsInstrumentationConfig: { enabled: false },
      globalErrorsInstrumentationConfig: { enabled: false },
      navigationInstrumentationConfig: { enabled: false },
      longAnimationFrameInstrumentationConfig: { enabled: false },
      elementTimingInstrumentationConfig: { enabled: false },
      spanProcessors: [new SimpleSpanProcessor({ exporter: spans })],
      logRecordProcessors: [
        new SimpleLogRecordProcessor({ exporter: records }),
      ],
      ...options,
    });
    sdk.start();
  };

  /* Simulates the next page load: a new SDK reading the same localStorage. */
  const reload = async (options = {}) => {
    await sdk?.shutdown();
    trace.disable();
    logs.disable();
    startSdk(options);
  };

  const sessionIdOfSpan = () => {
    trace.getTracer('session-test').startSpan('span').end();
    const finished = spans.getFinishedSpans();
    return finished[finished.length - 1].attributes['session.id'];
  };

  const sessionIdOfLog = () => {
    logs.getLogger('session-test').emit({ body: 'log' });
    const finished = records.getFinishedLogRecords();
    return finished[finished.length - 1].attributes['session.id'];
  };

  const storedSessionId = (): string | undefined =>
    (
      JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as {
        id: string;
      } | null
    )?.id;

  const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

  beforeEach(() => localStorage.clear());

  afterEach(async () => {
    await sdk?.shutdown();
    sdk = undefined;
    trace.disable();
    logs.disable();
  });

  test('telemetry recorded right after start() and after the session is restored shares one stored session', async () => {
    startSdk();
    const first = sessionIdOfSpan();
    await tick();

    expect(first).toMatch(/^[0-9a-f]{32}$/);
    expect(sessionIdOfSpan()).toBe(first);
    expect(sessionIdOfLog()).toBe(first);
    expect(storedSessionId()).toBe(first);
  });

  test('the next page load continues the stored session', async () => {
    startSdk();
    const first = sessionIdOfSpan();

    await reload();

    expect(sessionIdOfLog()).toBe(first);
    await tick();
    expect(sessionIdOfSpan()).toBe(first);
  });

  test('a stored session older than 4 hours is replaced on the next page load', async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        id: 'a'.repeat(32),
        startTimestamp: Date.now() - 4 * 60 * 60 * 1000,
      }),
    );

    startSdk();
    const current = sessionIdOfSpan();
    await tick();

    expect(current).not.toBe('a'.repeat(32));
    expect(sessionIdOfSpan()).toBe(current);
    expect(storedSessionId()).toBe(current);
  });

  test('a sessionProvider option supplies session.id for spans and logs', () => {
    startSdk({ sessionProvider: { getSessionId: () => 'my-session' } });

    expect(sessionIdOfSpan()).toBe('my-session');
    expect(sessionIdOfLog()).toBe('my-session');
    expect(storedSessionId()).toBeUndefined();
  });
});
