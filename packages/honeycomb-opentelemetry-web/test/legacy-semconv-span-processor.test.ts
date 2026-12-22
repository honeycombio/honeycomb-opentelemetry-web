import { Span, trace } from '@opentelemetry/api';
import { FetchInstrumentation } from '@opentelemetry/instrumentation-fetch';
import { XMLHttpRequestInstrumentation } from '@opentelemetry/instrumentation-xml-http-request';
import {
  LegacySemconvSpanProcessor,
  restoreLegacyStatusText,
} from '../src/legacy-semconv-span-processor';
import { setupTestExporter } from './test-helpers';

const exporter = setupTestExporter([new LegacySemconvSpanProcessor()]);

/* Attributes copied from spans that the 3.x instrumentations emitted in Chrome. */
const endSpan = (
  scope: string,
  name: string,
  attributes: Record<string, string | number>,
) => {
  trace.getTracer(scope).startSpan(name, { attributes }).end();
  return exporter.getFinishedSpans()[0];
};

describe('LegacySemconvSpanProcessor', () => {
  beforeEach(() => {
    exporter.reset();
    vi.restoreAllMocks();
  });

  test('it restores the fetch span name and HTTP 1.7.0 attributes', () => {
    vi.spyOn(performance, 'getEntriesByName').mockReturnValue([
      { encodedBodySize: 11, decodedBodySize: 40 } as PerformanceResourceTiming,
    ]);

    const span = endSpan('@opentelemetry/instrumentation-fetch', 'POST', {
      'http.request.method': 'POST',
      'url.full': 'https://api.example.com:8443/v1/things?q=1',
      'http.response.status_code': 500,
      'server.address': 'api.example.com',
      'server.port': 8443,
    });

    expect(span.name).toBe('HTTP POST');
    expect(span.attributes).toMatchObject({
      component: 'fetch',
      'http.method': 'POST',
      'http.url': 'https://api.example.com:8443/v1/things?q=1',
      'http.status_code': 500,
      'http.host': 'api.example.com:8443',
      'http.scheme': 'https',
      'http.user_agent': navigator.userAgent,
      'http.response_content_length': 11,
      'http.response_content_length_uncompressed': 40,
      'http.request.method': 'POST',
      'url.full': 'https://api.example.com:8443/v1/things?q=1',
    });
  });

  test('it keeps the XHR span name and adds no component', () => {
    const span = endSpan(
      '@opentelemetry/instrumentation-xml-http-request',
      'GET',
      {
        'http.request.method': 'GET',
        'url.full': 'http://localhost/api',
        'http.response.status_code': 200,
      },
    );

    expect(span.name).toBe('GET');
    expect(span.attributes['component']).toBeUndefined();
    expect(span.attributes).toMatchObject({
      'http.method': 'GET',
      'http.status_code': 200,
      'http.host': 'localhost',
    });
    expect(span.attributes['http.response_content_length']).toBeUndefined();
  });

  test('it picks the timing entry whose fetchStart matches the span', () => {
    vi.spyOn(performance, 'getEntriesByName').mockReturnValue([
      { fetchStart: 10, encodedBodySize: 1 } as PerformanceResourceTiming,
      { fetchStart: 20, encodedBodySize: 2 } as PerformanceResourceTiming,
    ]);
    const span = trace
      .getTracer('@opentelemetry/instrumentation-document-load')
      .startSpan('resourceFetch', {
        attributes: { 'url.full': 'http://localhost/app.js' },
      });
    span.addEvent('fetchStart', performance.timeOrigin + 20);
    span.end();

    expect(exporter.getFinishedSpans()[0].attributes).toMatchObject({
      'http.url': 'http://localhost/app.js',
      'http.response_content_length': 2,
    });
  });

  test('it restores http.user_agent on documentLoad', () => {
    const span = endSpan(
      '@opentelemetry/instrumentation-document-load',
      'documentLoad',
      { 'url.full': 'http://localhost/', 'user_agent.original': 'UA/1.0' },
    );

    expect(span.attributes).toMatchObject({
      'http.url': 'http://localhost/',
      'http.user_agent': 'UA/1.0',
    });
  });

  test('it leaves spans from other scopes alone', () => {
    const span = endSpan('my-app', 'GET', {
      'http.request.method': 'GET',
      'url.full': 'http://localhost/',
    });

    expect(span.name).toBe('GET');
    expect(span.attributes['http.url']).toBeUndefined();
  });
});

describe('restoreLegacyStatusText', () => {
  beforeEach(() => exporter.reset());

  const startSpan = () => trace.getTracer('test').startSpan('GET');

  test('it sets http.status_text from the fetch response and keeps the app hook', () => {
    const appHook = vi.fn((span: Span) => span.setAttribute('app.hook', true));
    const fetch = new FetchInstrumentation({
      enabled: false,
      applyCustomAttributesOnSpan: appHook,
    });
    restoreLegacyStatusText([fetch]);

    const span = startSpan();
    const response = new Response(null, { status: 503, statusText: 'Busy' });
    fetch.getConfig().applyCustomAttributesOnSpan?.(span, {}, response);
    span.end();

    expect(appHook).toHaveBeenCalledWith(span, {}, response);
    expect(exporter.getFinishedSpans()[0].attributes).toMatchObject({
      'app.hook': true,
      'http.status_text': 'Busy',
    });
  });

  test('it uses the error message when fetch fails', () => {
    const fetch = new FetchInstrumentation({ enabled: false });
    restoreLegacyStatusText([fetch]);

    const span = startSpan();
    fetch
      .getConfig()
      .applyCustomAttributesOnSpan?.(
        span,
        {},
        new TypeError('Failed to fetch'),
      );
    span.end();

    expect(exporter.getFinishedSpans()[0].attributes['http.status_text']).toBe(
      'Failed to fetch',
    );
  });

  test('it sets http.status_text from the XHR', () => {
    const xhr = new XMLHttpRequestInstrumentation({ enabled: false });
    restoreLegacyStatusText([[xhr]]);

    const span = startSpan();
    const request = { status: 404, statusText: 'Not Found' };
    xhr
      .getConfig()
      .applyCustomAttributesOnSpan?.(span, request as XMLHttpRequest);
    span.end();

    expect(exporter.getFinishedSpans()[0].attributes['http.status_text']).toBe(
      'Not Found',
    );
  });
});
