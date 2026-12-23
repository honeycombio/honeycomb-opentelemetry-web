import { logs, trace } from '@opentelemetry/api';
import {
  InMemoryLogRecordExporter,
  SimpleLogRecordProcessor,
} from '@opentelemetry/sdk-logs';
import { HoneycombWebSDK } from '../src/honeycomb-otel-sdk';
import { recordException } from '../src/record-exception';
import { HoneycombOptions } from '../src/types';

describe('errors', () => {
  let sdk: HoneycombWebSDK | undefined;
  let exporter: InMemoryLogRecordExporter;

  const startSdk = (options: HoneycombOptions = {}) => {
    exporter = new InMemoryLogRecordExporter();
    sdk = new HoneycombWebSDK({
      apiKey: 'my-api-key',
      skipOptionsValidation: true,
      disableDefaultTraceExporter: true,
      disableDefaultLogExporter: true,
      // Keeps the asserted attributes to the exception's own and session.id.
      disableBrowserAttributes: true,
      webVitalsInstrumentationConfig: { enabled: false },
      navigationInstrumentationConfig: { enabled: false },
      logRecordProcessors: [new SimpleLogRecordProcessor({ exporter })],
      ...options,
    });
    sdk.start();
  };

  const dispatchError = (error: Error) => {
    /* Throwing inside a timer surfaces as a Node uncaught exception under
     * Vitest instead of reaching jsdom's window 'error' event. */
    window.dispatchEvent(
      new ErrorEvent('error', { error, message: error.message }),
    );
  };

  afterEach(async () => {
    await sdk?.shutdown();
    sdk = undefined;
    logs.disable();
    trace.disable();
  });

  test('an uncaught error emits an exception log event by default', () => {
    startSdk();
    const error = new TypeError('Something happened');

    dispatchError(error);

    const [record] = exporter.getFinishedLogRecords();
    expect(record.eventName).toBe('exception');
    expect(record.attributes).toEqual({
      'exception.type': 'TypeError',
      'exception.message': 'Something happened',
      'exception.stacktrace': error.stack,
      'session.id': expect.stringMatching(/^[0-9a-f]{32}$/),
    });
  });

  test('applyCustomAttributes adds attributes to the exception event', () => {
    startSdk({
      globalErrorsInstrumentationConfig: {
        applyCustomAttributes: () => ({ 'app.release': '1.2.3' }),
      },
    });

    dispatchError(new Error('Something happened'));

    const [record] = exporter.getFinishedLogRecords();
    expect(record.attributes['app.release']).toBe('1.2.3');
  });

  test('`enabled: false` stops exception events', () => {
    startSdk({ globalErrorsInstrumentationConfig: { enabled: false } });
    // With no instrumentation listening, jsdom reports an unhandled error event as uncaught.
    const handle = (event: Event) => event.preventDefault();
    window.addEventListener('error', handle);

    dispatchError(new Error('Something happened'));

    window.removeEventListener('error', handle);
    expect(exporter.getFinishedLogRecords()).toHaveLength(0);
  });

  test('recordException emits the same event, with extra attributes and the active span', () => {
    startSdk({ globalErrorsInstrumentationConfig: { enabled: false } });
    const error = new RangeError('Out of range');

    let traceId = '';
    trace.getTracer('test').startActiveSpan('parent', (span) => {
      traceId = span.spanContext().traceId;
      recordException(error, { 'app.screen': 'checkout' });
      span.end();
    });

    const [record] = exporter.getFinishedLogRecords();
    expect(record.eventName).toBe('exception');
    expect(record.severityNumber).toBe(17);
    expect(record.attributes).toEqual({
      'exception.type': 'RangeError',
      'exception.message': 'Out of range',
      'exception.stacktrace': error.stack,
      'session.id': expect.stringMatching(/^[0-9a-f]{32}$/),
      'app.screen': 'checkout',
    });
    expect(record.spanContext?.traceId).toBe(traceId);
  });
});
